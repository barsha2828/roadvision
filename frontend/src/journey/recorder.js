import { GPS, QUEUE, RECORDING } from './config.js';
import { interpolateAt, judgeFix } from './gps.js';
import { haversine } from './geo.js';
import { createSampler } from './sampler.js';
import { createUploadQueue } from './queue.js';

const MAX_FIXES_KEPT = 40; // enough to interpolate any frame; older ones are already saved or uploaded
const SAVE_STATE_MS = 4000;

/**
 * The journey recorder: ties GPS, sampler, camera capture, local storage and the upload queue together.
 * Everything browser-specific is injected through `env`, so the whole flow runs in unit tests with fakes:
 *   env.now()                 ms clock
 *   env.api                   { start, points, end }  (transport.js journeyApi)
 *   env.frameTransport        { send }
 *   env.store                 local persistence (store.js)
 *   env.grab()                -> { ok, blob } | { ok:false, reason }   (capture.js on a <video>)
 *   env.newId()               uuid
 *   env.sleep(ms)
 *
 * Capture never waits for uploads. State is published through `subscribe`.
 */
export function createRecorder(env) {
  const { store, api, now } = env;
  const sampler = createSampler();
  const listeners = new Set();
  const fixes = [];
  const pendingFrames = []; // captured, waiting for a GPS fix after them so they can be tagged by interpolation
  const reports = new Set(); // report ids seen in upload results: the damage count only ever comes from these
  let anchor = null; // last fix counted towards distance
  let lastFix = null;
  let pointBuffer = [];
  let lastFlushAt = 0;
  let lastSavedAt = 0;
  let hiddenAt = null;
  let started = false;
  let startError = null;
  let ticking = null;

  const s = {
    status: 'idle', // idle | recording | finishing | queued | done
    journeyId: null,
    startedAt: 0,
    endedAt: 0,
    seq: 0,
    ackedSeq: -1,
    distanceM: 0,
    pausedMs: 0,
    gaps: [], // { from, to } page-hidden or reload gaps, shown to the person
    lastGap: null,
    framesTaken: 0,
    discarded: { dark: 0, bright: 0, blurry: 0, other: 0 },
    gps: 'searching', // searching | good | poor | lost
    online: true,
    analysed: 0,
    outcomes: {},
    error: null,
    uploadTotal: 0,
    summary: null,
    queue: { pending: 0, inflight: 0, uploaded: 0, evicted: 0, dropped: 0, retrying: false },
  };

  const publish = () => listeners.forEach((fn) => fn(snapshot()));
  const snapshot = () => ({ ...s, damageCount: reports.size, discardedTotal: Object.values(s.discarded).reduce((a, b) => a + b, 0), speed: sampler.speed });

  const queue = createUploadQueue({
    store,
    transport: env.frameTransport,
    config: env.queueConfig ?? QUEUE,
    sleep: env.sleep,
    onChange: (q) => {
      s.queue = q;
      publish();
    },
    onResult: (r) => {
      s.analysed += 1;
      s.outcomes[r.outcome] = (s.outcomes[r.outcome] ?? 0) + 1;
      if (r.report_id && (r.outcome === 'saved' || r.outcome === 'merged')) reports.add(r.report_id);
      publish();
    },
    onFatal: (error) => {
      s.error = { kind: 'journey-rejected', status: error.status };
      publish();
    },
  });

  async function persist(force = false) {
    const t = now();
    if (!force && t - lastSavedAt < SAVE_STATE_MS) return;
    lastSavedAt = t;
    const { status, journeyId, startedAt, endedAt, seq, ackedSeq, distanceM, pausedMs, gaps, framesTaken, discarded } = s;
    await store.saveState({ status, journeyId, startedAt, endedAt, seq, ackedSeq, distanceM, pausedMs, gaps, framesTaken, discarded, aliveAt: t, damageIds: [...reports] });
  }

  async function ensureStarted() {
    if (started) return true;
    try {
      await api.start(s.journeyId, s.startedAt);
      started = true;
      startError = null;
      queue.resume();
      return true;
    } catch (error) {
      startError = error;
      if (error.status && !error.retryable) {
        s.error = { kind: 'cannot-start', status: error.status, message: error.message };
        publish();
      }
      return false;
    }
  }

  // ---- GPS ----------------------------------------------------------------------------------------------------------

  function onFix(position) {
    const c = position.coords;
    const fix = { t: position.timestamp, lat: c.latitude, lng: c.longitude, accuracy: c.accuracy, speed: Number.isFinite(c.speed) ? c.speed : null, heading: Number.isFinite(c.heading) ? c.heading : null };
    if (s.status !== 'recording') return;
    const verdict = judgeFix(lastFix, fix);
    if (!verdict.ok) {
      s.gps = verdict.reason === 'inaccurate' ? 'poor' : s.gps;
      publish();
      return;
    }
    lastFix = fix;
    fixes.push(fix);
    if (fixes.length > MAX_FIXES_KEPT) fixes.shift();
    s.gps = fix.accuracy != null && fix.accuracy > GPS.poorFrameAccuracyM ? 'poor' : 'good';
    if (!anchor) anchor = fix;
    else {
      const step = haversine(anchor.lat, anchor.lng, fix.lat, fix.lng);
      if (step >= 3) {
        s.distanceM += step;
        anchor = fix;
      }
    }
    sampler.update(fix);
    const point = { seq: s.seq, t: fix.t, lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy, speed: fix.speed, heading: fix.heading };
    s.seq += 1;
    pointBuffer.push(point);
    store.putPoints(s.journeyId, [point]).catch(() => {});
    resolveTags();
    publish();
  }

  async function flushPoints(force = false) {
    const t = now();
    if (!started && !(await ensureStarted())) return;
    if (!force && pointBuffer.length < QUEUE.pointBatch && t - lastFlushAt < QUEUE.pointFlushMs) return;
    lastFlushAt = t;
    const pending = await store.pointsAfter(s.journeyId, s.ackedSeq);
    for (let i = 0; i < pending.length; i += 200) {
      const batch = pending.slice(i, i + 200);
      try {
        await api.points(s.journeyId, batch);
        s.ackedSeq = batch[batch.length - 1].seq;
        pointBuffer = pointBuffer.filter((p) => p.seq > s.ackedSeq);
      } catch (error) {
        if (error.status === 409 || error.status === 404) s.error = { kind: 'journey-rejected', status: error.status };
        return; // network trouble: the points stay in the local store and go with the next flush
      }
    }
  }

  // ---- frames -------------------------------------------------------------------------------------------------------

  async function capture(t) {
    sampler.captured(t);
    const result = await env.grab();
    if (!result.ok) {
      const key = result.reason in s.discarded ? result.reason : 'other';
      s.discarded[key] += 1;
      publish();
      return;
    }
    s.framesTaken += 1;
    pendingFrames.push({ id: env.newId(), capturedAt: t, blob: result.blob });
    resolveTags();
    publish();
  }

  /** Tag each captured frame once a fix after it exists (so it can be interpolated), or after tagWaitMs. */
  function resolveTags() {
    const t = now();
    while (pendingFrames.length) {
      const frame = pendingFrames[0];
      const covered = lastFix && lastFix.t >= frame.capturedAt;
      if (!covered && t - frame.capturedAt < GPS.tagWaitMs) break;
      pendingFrames.shift();
      const at = interpolateAt(fixes, frame.capturedAt);
      queue
        .enqueue({
          id: frame.id,
          journeyId: s.journeyId,
          capturedAt: frame.capturedAt,
          bytes: frame.blob.size,
          blob: frame.blob,
          tag: at ? { lat: at.lat, lng: at.lng, accuracy: at.accuracy, speed: at.speed, heading: at.heading } : null,
          poorGps: !at || (at.accuracy ?? 0) > GPS.poorFrameAccuracyM,
        })
        .catch(() => {
          s.error = { kind: 'storage-full' };
          publish();
        });
    }
  }

  async function tick() {
    if (s.status !== 'recording') return;
    const t = now();
    if (hiddenAt != null) return;
    if (lastFix && t - lastFix.t > 15000 && s.gps !== 'lost') {
      s.gps = 'lost';
      publish();
    }
    const decision = sampler.decide(t);
    if (decision) await capture(t);
    resolveTags();
    await flushPoints();
    await persist();
  }

  // ---- visibility, connectivity, wake lock ----------------------------------------------------------------------------

  function onVisibility(hidden) {
    if (s.status !== 'recording') return;
    if (hidden) {
      hiddenAt = now();
      persist(true);
    } else if (hiddenAt != null) {
      const gap = { from: hiddenAt, to: now() };
      hiddenAt = null;
      s.gaps.push(gap);
      s.pausedMs += gap.to - gap.from;
      s.lastGap = gap;
      anchor = null; // do not count the straight line across the gap as distance driven
      env.reacquire?.();
      publish();
      persist(true);
    }
  }

  function setOnline(online) {
    s.online = online;
    if (online) {
      if (started) queue.resume();
      if (s.status === 'queued') finalize();
    }
    publish();
  }

  // ---- lifecycle ----------------------------------------------------------------------------------------------------

  async function start() {
    s.journeyId = env.newId();
    s.startedAt = now();
    s.status = 'recording';
    await store.saveState({ status: 'recording', journeyId: s.journeyId, startedAt: s.startedAt, seq: 0, ackedSeq: -1, distanceM: 0, pausedMs: 0, gaps: [], framesTaken: 0, discarded: s.discarded, aliveAt: now(), damageIds: [] });
    await queue.restore(s.journeyId);
    queue.pause(); // nothing uploads until the server knows about the journey
    publish();
    ensureStarted();
    return s.journeyId;
  }

  /** Continue a journey found in local storage after a reload or crash. */
  async function resume(saved) {
    Object.assign(s, {
      status: 'recording',
      journeyId: saved.journeyId,
      startedAt: saved.startedAt,
      seq: saved.seq,
      ackedSeq: saved.ackedSeq,
      distanceM: saved.distanceM,
      pausedMs: saved.pausedMs,
      gaps: saved.gaps ?? [],
      framesTaken: saved.framesTaken ?? 0,
      discarded: saved.discarded ?? s.discarded,
    });
    (saved.damageIds ?? []).forEach((id) => reports.add(id));
    // State is saved every few seconds but every fix is stored at once, so continue after the highest stored sequence number:
    // reusing one would make the server drop the new point as a duplicate.
    const stored = await store.pointsAfter(saved.journeyId, -1);
    if (stored.length) s.seq = Math.max(s.seq, stored[stored.length - 1].seq + 1);
    const gap = { from: saved.aliveAt, to: now() };
    if (gap.to - gap.from > 2000) {
      s.gaps.push(gap);
      s.pausedMs += gap.to - gap.from;
      s.lastGap = gap;
    }
    await queue.restore(s.journeyId);
    queue.pause();
    publish();
    await ensureStarted();
    return s.journeyId;
  }

  async function finalize() {
    if (s.status === 'done') return s.summary;
    s.status = 'finishing';
    s.uploadTotal = Math.max(s.uploadTotal, s.queue.pending + s.queue.inflight);
    publish();
    await persist(true);
    if (!(await ensureStarted())) return fail();
    queue.resume();
    await flushPoints(true);
    const idle = await Promise.race([queue.idle().then(() => true), env.sleep(env.uploadPatienceMs ?? 120000).then(() => false)]);
    const q = queue.stats();
    if (!idle || q.pending > 0 || q.paused || s.ackedSeq < s.seq - 1) return fail();
    try {
      s.summary = await api.end(s.journeyId, { endedAt: s.endedAt, pausedMs: s.pausedMs, discarded: snapshot().discardedTotal });
    } catch (error) {
      if (error.retryable || !error.status) return fail();
      s.error = { kind: 'end-failed', status: error.status, message: error.message };
      return fail();
    }
    s.status = 'done';
    await store.clearJourney(s.journeyId);
    publish();
    return s.summary;
  }

  function fail() {
    // Frames and points are still on the phone: keep the journey queued and try again when the connection returns.
    s.status = 'queued';
    persist(true);
    publish();
    return null;
  }

  async function end() {
    if (s.status !== 'recording') return finalize();
    if (hiddenAt != null) onVisibility(false);
    clearInterval(ticking);
    s.endedAt = now();
    resolveTags();
    // A frame still waiting for its tag is tagged with what we have: ending must not lose it.
    for (const frame of pendingFrames.splice(0)) {
      const at = interpolateAt(fixes, frame.capturedAt);
      await queue.enqueue({ id: frame.id, journeyId: s.journeyId, capturedAt: frame.capturedAt, bytes: frame.blob.size, blob: frame.blob, tag: at ? { lat: at.lat, lng: at.lng, accuracy: at.accuracy, speed: at.speed, heading: at.heading } : null, poorGps: !at });
    }
    return finalize();
  }

  /** A journey that was ended but not finished uploading (offline at the end, or the app was closed). */
  async function continueQueued(saved) {
    Object.assign(s, { status: 'queued', journeyId: saved.journeyId, startedAt: saved.startedAt, endedAt: saved.endedAt || saved.aliveAt, seq: saved.seq, ackedSeq: saved.ackedSeq, distanceM: saved.distanceM, pausedMs: saved.pausedMs, gaps: saved.gaps ?? [], framesTaken: saved.framesTaken ?? 0, discarded: saved.discarded ?? s.discarded });
    (saved.damageIds ?? []).forEach((id) => reports.add(id));
    await queue.restore(s.journeyId);
    return finalize();
  }

  function begin(intervalMs = RECORDING.tickMs) {
    ticking = setInterval(() => void tick(), intervalMs);
  }

  function dispose() {
    clearInterval(ticking);
    listeners.clear();
  }

  return {
    start,
    resume,
    end,
    continueQueued,
    begin,
    dispose,
    tick,
    onFix,
    onVisibility,
    setOnline,
    subscribe(fn) {
      listeners.add(fn);
      fn(snapshot());
      return () => listeners.delete(fn);
    },
    snapshot,
    queue,
    get startError() {
      return startError;
    },
  };
}

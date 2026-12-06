import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRecorder } from '../src/journey/recorder.js';
import { createMemoryStore } from '../src/journey/store.js';
import { blobOf, T0 } from './helpers.js';

const M = 111195;
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function rig({ results = (f) => f.map((x) => ({ frame_id: x.meta.id, outcome: 'no_damage' })), apiFail = false, grab } = {}) {
  let clock = T0;
  let n = 0;
  const calls = { start: 0, points: [], end: [], frames: [] };
  const store = createMemoryStore();
  const env = {
    now: () => clock,
    store,
    sleep: (ms) => wait(Math.min(ms, 1)),
    newId: () => `id-${++n}`,
    grab: grab ?? (async () => ({ ok: true, blob: blobOf(50) })),
    uploadPatienceMs: 200,
    api: {
      start: async () => {
        calls.start += 1;
        if (apiFail) throw Object.assign(new Error('offline'), { retryable: true });
      },
      points: async (id, pts) => {
        if (apiFail) throw Object.assign(new Error('offline'), { retryable: true });
        calls.points.push(...pts);
      },
      end: async (id, body) => {
        if (apiFail) throw Object.assign(new Error('offline'), { retryable: true });
        calls.end.push(body);
        return { journey_id: id, distance_m: 1 };
      },
    },
    frameTransport: {
      send: async (id, frames) => {
        if (apiFail) throw Object.assign(new Error('offline'), { retryable: true });
        calls.frames.push(...frames);
        return { results: results(frames) };
      },
    },
  };
  const rec = createRecorder(env);
  const fixAt = (sec, metres, extra = {}) => ({ timestamp: T0 + sec * 1000, coords: { latitude: 12.9716 + metres / M, longitude: 77.5946, accuracy: 5, speed: 10, heading: 0, ...extra } });
  /** Drive north at 10 m/s, one fix a second and a tick every half second. */
  async function drive(fromSec, seconds, startMetres = 0) {
    for (let i = 0; i <= seconds * 2; i += 1) {
      const sec = fromSec + i / 2;
      clock = T0 + sec * 1000;
      if (Number.isInteger(sec)) rec.onFix(fixAt(sec, startMetres + (sec - fromSec) * 10));
      await rec.tick();
    }
  }
  return { rec, env, store, calls, drive, fixAt, setClock: (v) => (clock = v), clock: () => clock };
}

test('a journey: frames are tagged with interpolated positions, uploaded, and the end call closes it', async () => {
  const r = rig();
  await r.rec.start();
  await r.drive(0, 30);
  const summary = await r.rec.end();
  assert.ok(summary, 'journey ended');
  const snap = r.rec.snapshot();
  assert.equal(snap.status, 'done');
  assert.ok(snap.framesTaken >= 14, `${snap.framesTaken} frames`);
  assert.equal(r.calls.frames.length, snap.framesTaken);
  assert.ok(r.calls.frames.every((f) => f.meta.tag && f.meta.tag.lat > 12.9716 - 1e-6));
  // spacing between tagged positions is the sampling distance, within one fix of it
  const metres = r.calls.frames.map((f) => (f.meta.tag.lat - 12.9716) * M).sort((a, b) => a - b);
  const gaps = metres.slice(1).map((m, i) => m - metres[i]);
  assert.ok(gaps.every((g) => g >= 14 && g <= 26), gaps.join());
  assert.ok(Math.abs(snap.distanceM - 300) < 5, `${snap.distanceM}`);
  assert.equal(r.calls.end.length, 1);
  assert.equal(r.calls.points.length, snap.seq);
  assert.equal(await r.store.loadState(), null, 'local data cleared after success');
});

test('damage count comes only from real results', async () => {
  let k = 0;
  const r = rig({ results: (frames) => frames.map((f) => ({ frame_id: f.meta.id, outcome: ++k === 2 ? 'saved' : 'candidate', report_id: k === 2 ? 'rep-1' : undefined })) });
  await r.rec.start();
  await r.drive(0, 10);
  assert.equal(r.rec.snapshot().damageCount, 0 + (r.rec.snapshot().analysed >= 2 ? 1 : 0));
  await r.rec.end();
  assert.equal(r.rec.snapshot().damageCount, 1);
});

test('frames failing the quality gate are counted, never queued', async () => {
  let i = 0;
  const r = rig({ grab: async () => (++i % 2 ? { ok: false, reason: 'blurry' } : { ok: true, blob: blobOf(10) }) });
  await r.rec.start();
  await r.drive(0, 20);
  await r.rec.end();
  const snap = r.rec.snapshot();
  assert.ok(snap.discarded.blurry > 3);
  assert.equal(r.calls.frames.length, snap.framesTaken);
  assert.equal(r.calls.end[0].discarded, snap.discardedTotal);
});

test('hidden page: no frames while hidden, the gap is recorded and not counted as distance', async () => {
  const r = rig();
  await r.rec.start();
  await r.drive(0, 6);
  const before = r.rec.snapshot().framesTaken;
  r.rec.onVisibility(true);
  r.setClock(T0 + 6000 + 130000); // 2 min 10 s later
  await r.rec.tick();
  assert.equal(r.rec.snapshot().framesTaken, before);
  r.rec.onVisibility(false);
  const snap = r.rec.snapshot();
  assert.equal(snap.gaps.length, 1);
  assert.equal(Math.round(snap.lastGap.to / 1000 - snap.lastGap.from / 1000), 130);
  assert.equal(snap.pausedMs, 130000);
  r.rec.onFix(r.fixAt(137, 5000)); // far away after the gap
  assert.ok(snap.distanceM < 100 && r.rec.snapshot().distanceM < 100, 'the jump across the gap is not driven distance');
});

test('offline at the end: the journey stays queued and finishes when the connection returns', async () => {
  const r = rig({ apiFail: true });
  await r.rec.start();
  await r.drive(0, 10);
  const result = await r.rec.end();
  assert.equal(result, null);
  assert.equal(r.rec.snapshot().status, 'queued');
  assert.ok((await r.store.frameMetas('id-1')).length > 0, 'frames kept on the phone');
  assert.equal((await r.store.loadState()).status, 'queued');
});

test('reload mid-journey: state, frames and points survive; resume continues the sequence and records the gap', async () => {
  const r = rig({ apiFail: true });
  await r.rec.start();
  await r.drive(0, 12);
  const saved = await r.store.loadState();
  r.rec.queue.pause();
  assert.ok(saved && saved.status === 'recording');
  // "reload": a new recorder on the same store, with the server reachable again
  const r2 = rig();
  const env2 = { ...r2.env, store: r.store };
  const rec2 = createRecorder(env2);
  r2.setClock(T0 + 100000);
  await rec2.resume({ ...saved, aliveAt: T0 + 12000 });
  const snap = rec2.snapshot();
  assert.equal(snap.seq, saved.seq);
  assert.ok(snap.pausedMs >= 88000, 'gap while the page was closed');
  assert.equal(snap.status, 'recording');
  await rec2.end();
  assert.equal(rec2.snapshot().status, 'done');
  assert.ok(r2.calls.frames.length > 0, 'frames taken before the reload were uploaded');
  assert.equal(new Set(r2.calls.points.map((p) => p.seq)).size, r2.calls.points.length);
});

test('GPS outliers never enter the track or the distance', async () => {
  const r = rig();
  await r.rec.start();
  r.rec.onFix(r.fixAt(0, 0));
  r.rec.onFix(r.fixAt(1, 10));
  r.rec.onFix(r.fixAt(2, 9000)); // teleport
  r.rec.onFix(r.fixAt(3, 30, { accuracy: 400 })); // junk accuracy
  r.rec.onFix(r.fixAt(4, 40));
  const snap = r.rec.snapshot();
  assert.equal(snap.seq, 3);
  assert.ok(Math.abs(snap.distanceM - 40) < 1);
});

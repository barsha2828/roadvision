import { QUEUE } from './config.js';

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Upload queue for captured frames. Capture never waits for it.
 *
 * - Frames are persisted (via `store`) before upload, so a reload or crash loses nothing already queued.
 * - It is capped by count and bytes; when full the OLDEST waiting frame is dropped, so the latest road is what is kept.
 * - Failures that are the network's or the server's fault (offline, 5xx, 429, busy 503) are retried with exponential
 *   backoff and jitter; anything the server rejects for good (4xx) drops that batch instead of retrying forever.
 * - `transport.send(journeyId, frames)` resolves to { results: [{ frame_id, outcome, report_id?, repeat? }] } or throws an
 *   error with `retryable` (boolean), `status` and optionally `retryAfterMs`.
 */
export function createUploadQueue({ store, transport, config = QUEUE, sleep = defaultSleep, random = Math.random, onChange = () => {}, onResult = () => {}, onFatal = () => {} }) {
  const waiting = new Map(); // id -> meta, insertion order = oldest first
  const inflight = new Set();
  let journeyId = null;
  let bytes = 0;
  let workers = 0;
  let paused = false;
  let failures = 0;
  let waiters = [];
  const stats = { uploaded: 0, dropped: 0, evicted: 0, retries: 0, lastError: null };

  const snapshot = () => ({ pending: waiting.size, inflight: inflight.size, bytes, paused, ...stats, retrying: failures > 0 });
  const changed = () => onChange(snapshot());

  function settleIfIdle() {
    if (waiting.size === 0 && workers === 0) {
      const done = waiters;
      waiters = [];
      done.forEach((resolve) => resolve());
    }
  }

  async function restore(id) {
    journeyId = id;
    waiting.clear();
    bytes = 0;
    for (const meta of await store.frameMetas(id)) {
      waiting.set(meta.id, meta);
      bytes += meta.bytes;
    }
    changed();
    kick();
  }

  async function enqueue(frame) {
    const meta = { id: frame.id, journeyId: frame.journeyId, capturedAt: frame.capturedAt, bytes: frame.bytes, tag: frame.tag, poorGps: Boolean(frame.poorGps) };
    await store.putFrame(meta, frame.blob);
    waiting.set(meta.id, meta);
    bytes += meta.bytes;
    await evict();
    changed();
    kick();
  }

  async function evict() {
    while (waiting.size > config.maxFrames || bytes > config.maxBytes) {
      const oldest = [...waiting.keys()].find((id) => !inflight.has(id));
      if (!oldest) return;
      bytes -= waiting.get(oldest).bytes;
      waiting.delete(oldest);
      await store.deleteFrame(oldest);
      stats.evicted += 1;
    }
  }

  function takeBatch() {
    const batch = [];
    for (const [id] of waiting) {
      if (inflight.has(id)) continue;
      batch.push(id);
      if (batch.length >= config.batchFrames) break;
    }
    batch.forEach((id) => inflight.add(id));
    return batch;
  }

  async function finish(ids) {
    for (const id of ids) {
      const meta = waiting.get(id);
      if (meta) bytes -= meta.bytes;
      waiting.delete(id);
      inflight.delete(id);
      await store.deleteFrame(id);
    }
  }

  async function worker() {
    try {
      while (!paused) {
        const ids = takeBatch();
        if (!ids.length) break;
        changed();
        try {
          const loaded = await Promise.all(ids.map(async (id) => ({ meta: waiting.get(id), blob: await store.getFrame(id) })));
          const frames = loaded.filter((f) => f.meta && f.blob);
          if (frames.length !== ids.length) await finish(ids.filter((id) => !frames.some((f) => f.meta.id === id))); // blob lost: nothing to send
          if (!frames.length) continue;
          const response = await transport.send(journeyId, frames);
          const byId = new Map((response.results || []).map((r) => [r.frame_id, r]));
          const sent = frames.map((f) => f.meta.id);
          failures = 0;
          for (const id of sent) {
            const result = byId.get(id);
            if (result) {
              stats.uploaded += 1;
              onResult({ ...result, frameId: id });
            } else stats.dropped += 1;
          }
          await finish(sent);
        } catch (error) {
          stats.lastError = { status: error.status ?? null, message: error.message };
          if (error.retryable) {
            ids.forEach((id) => inflight.delete(id));
            failures += 1;
            stats.retries += 1;
            changed();
            const delay = Math.min(config.backoffMaxMs, config.backoffStartMs * config.backoffFactor ** (failures - 1));
            await sleep(Math.max(error.retryAfterMs ?? 0, delay * (0.75 + random() * 0.5)));
          } else {
            stats.dropped += ids.length;
            await finish(ids);
            if (error.status === 401 || error.status === 404 || error.status === 409) {
              paused = true;
              onFatal(error);
            }
          }
        }
        changed();
      }
    } finally {
      workers -= 1;
      changed();
      settleIfIdle();
    }
  }

  function kick() {
    while (workers < config.concurrency && !paused && [...waiting.keys()].some((id) => !inflight.has(id))) {
      workers += 1;
      worker();
    }
  }

  return {
    restore,
    enqueue,
    pause() {
      paused = true;
      changed();
    },
    resume() {
      paused = false;
      changed();
      kick();
    },
    /** Resolves when nothing is waiting. Does not resolve while paused with frames left: callers apply their own timeout. */
    idle() {
      return waiting.size === 0 && workers === 0 ? Promise.resolve() : new Promise((resolve) => waiters.push(resolve));
    },
    stats: snapshot,
  };
}

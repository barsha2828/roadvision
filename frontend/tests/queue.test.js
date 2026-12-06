import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createUploadQueue } from '../src/journey/queue.js';
import { createMemoryStore } from '../src/journey/store.js';
import { blobOf } from './helpers.js';

const config = { maxFrames: 5, maxBytes: 1000, batchFrames: 2, concurrency: 2, backoffStartMs: 1000, backoffMaxMs: 8000, backoffFactor: 2 };
const frame = (n, bytes = 100) => ({ id: `f${n}`, journeyId: 'j', capturedAt: n, bytes, blob: blobOf(bytes), tag: { lat: 1, lng: 2 }, poorGps: false });
const ok = (frames) => ({ results: frames.map((f) => ({ frame_id: f.meta.id, outcome: 'no_damage' })) });
const httpError = (status, retryable, extra = {}) => Object.assign(new Error(`HTTP ${status}`), { status, retryable, ...extra });

function setup(sendImpl, overrides = {}) {
  const store = createMemoryStore();
  const sent = [];
  const results = [];
  const sleeps = [];
  const fatals = [];
  const queue = createUploadQueue({
    store,
    config: { ...config, ...overrides },
    transport: { send: async (journey, frames) => (sent.push(frames.map((f) => f.meta.id)), sendImpl(frames, sent.length)) },
    sleep: async (ms) => void sleeps.push(ms),
    random: () => 0.5,
    onResult: (r) => results.push(r),
    onFatal: (e) => fatals.push(e),
  });
  return { store, queue, sent, results, sleeps, fatals };
}

test('uploads in batches, oldest first, and empties the store', async () => {
  const { queue, store, sent, results } = setup(ok);
  await queue.restore('j');
  for (let n = 1; n <= 5; n += 1) await queue.enqueue(frame(n));
  await queue.idle();
  assert.equal(results.length, 5);
  assert.deepEqual(sent.flat().sort(), ['f1', 'f2', 'f3', 'f4', 'f5']);
  assert.ok(sent.every((b) => b.length <= 2));
  assert.equal((await store.frameMetas('j')).length, 0);
  assert.equal(queue.stats().uploaded, 5);
});

test('retries network and server errors with exponential backoff, then succeeds without loss or duplicates', async () => {
  let calls = 0;
  const { queue, results, sleeps } = setup((frames) => {
    calls += 1;
    if (calls <= 3) throw httpError(calls === 1 ? null : 503, true);
    return ok(frames);
  }, { concurrency: 1 });
  await queue.restore('j');
  await queue.enqueue(frame(1));
  await queue.idle();
  assert.equal(results.length, 1);
  assert.deepEqual(sleeps, [1000, 2000, 4000]);
  assert.equal(queue.stats().retries, 3);
});

test('backoff is capped and honours Retry-After', async () => {
  let calls = 0;
  const { queue, sleeps } = setup((frames) => {
    calls += 1;
    if (calls <= 6) throw httpError(503, true, calls === 1 ? { retryAfterMs: 5000 } : {});
    return ok(frames);
  }, { concurrency: 1 });
  await queue.restore('j');
  await queue.enqueue(frame(1));
  await queue.idle();
  assert.equal(sleeps[0], 5000);
  assert.equal(Math.max(...sleeps), 8000);
});

test('when full, the oldest waiting frames are dropped (by count and by bytes)', async () => {
  const { queue, store } = setup(() => new Promise(() => {}), { concurrency: 1 }); // upload never finishes
  await queue.restore('j');
  for (let n = 1; n <= 9; n += 1) await queue.enqueue(frame(n));
  const kept = (await store.frameMetas('j')).map((m) => m.id);
  assert.ok(kept.length <= 5 + 2, kept.join()); // the in-flight batch is never evicted
  assert.ok(kept.includes('f9') && !kept.includes('f3'));
  assert.ok(queue.stats().evicted >= 2);
  const big = setup(() => new Promise(() => {}), { concurrency: 1 });
  await big.queue.restore('j');
  for (let n = 1; n <= 8; n += 1) await big.queue.enqueue(frame(n, 300));
  assert.ok(big.queue.stats().bytes <= 1000 + 600, `${big.queue.stats().bytes}`);
});

test('a permanent rejection drops the batch instead of retrying forever', async () => {
  const { queue, store, sleeps } = setup(() => {
    throw httpError(422, false);
  });
  await queue.restore('j');
  await queue.enqueue(frame(1));
  await queue.idle();
  assert.equal(sleeps.length, 0);
  assert.equal(queue.stats().dropped, 1);
  assert.equal((await store.frameMetas('j')).length, 0);
});

test('a missing or ended journey pauses the queue and reports a fatal error', async () => {
  for (const status of [404, 409, 401]) {
    const { queue, fatals } = setup(() => {
      throw httpError(status, false);
    });
    await queue.restore('j');
    await queue.enqueue(frame(1));
    await queue.enqueue(frame(2));
    await queue.idle();
    assert.equal(fatals[0].status, status);
    assert.equal(queue.stats().paused, true);
  }
});

test('pause stops uploads (offline) and resume continues', async () => {
  const { queue, sent } = setup(ok);
  await queue.restore('j');
  queue.pause();
  await queue.enqueue(frame(1));
  await queue.enqueue(frame(2));
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(sent.length, 0);
  assert.equal(queue.stats().pending, 2);
  queue.resume();
  await queue.idle();
  assert.equal(queue.stats().pending, 0);
});

test('frames saved before a reload are uploaded after restore()', async () => {
  const first = setup(ok);
  await first.queue.restore('j');
  first.queue.pause();
  await first.queue.enqueue(frame(1));
  await first.queue.enqueue(frame(2));
  const second = createUploadQueue({ store: first.store, config, transport: { send: async (j, frames) => ok(frames) }, sleep: async () => {} });
  await second.restore('j');
  await second.idle();
  assert.equal(second.stats().uploaded, 2);
});

test('never exceeds the configured concurrency', async () => {
  let active = 0;
  let peak = 0;
  const { queue } = setup(async (frames) => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 5));
    active -= 1;
    return ok(frames);
  });
  await queue.restore('j');
  for (let n = 1; n <= 5; n += 1) await queue.enqueue(frame(n));
  await queue.idle();
  assert.equal(peak, 2);
});

test('server results reach the caller, including repeats from retried uploads', async () => {
  const { queue, results } = setup((frames) => ({ results: frames.map((f) => ({ frame_id: f.meta.id, outcome: 'saved', report_id: 'r1', repeat: true })) }));
  await queue.restore('j');
  await queue.enqueue(frame(1));
  await queue.idle();
  assert.deepEqual({ outcome: results[0].outcome, repeat: results[0].repeat, id: results[0].frameId }, { outcome: 'saved', repeat: true, id: 'f1' });
});

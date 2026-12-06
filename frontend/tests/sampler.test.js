import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSampler } from '../src/journey/sampler.js';
import { fix, T0 } from './helpers.js';

const MS = (s) => T0 + s * 1000;

/** Drive at `speed` m/s for `seconds`, ticking the sampler twice a second, and return the captures. */
function drive(sampler, { speed, from = 0, seconds, startMetres = 0 }) {
  const frames = [];
  let metres = startMetres;
  for (let t = from; t <= from + seconds; t += 0.5) {
    if (Number.isInteger(t)) {
      metres = startMetres + (t - from) * speed;
      sampler.update(fix(t, metres, { speed }));
    }
    const decision = sampler.decide(MS(t));
    if (decision) {
      frames.push({ t, metres: startMetres + (t - from) * speed, reason: decision.reason });
      sampler.captured(MS(t));
    }
  }
  return frames;
}

test('takes a frame about every 15 m of travel, first at the start', () => {
  const frames = drive(createSampler(), { speed: 10, seconds: 30 }); // 36 km/h
  assert.equal(frames[0].reason, 'start');
  const gaps = frames.slice(1).map((f, i) => f.metres - frames[i].metres);
  assert.ok(gaps.every((g) => g >= 15 && g <= 25), `gaps ${gaps}`);
  assert.ok(frames.length >= 14 && frames.length <= 21, `${frames.length} frames`);
});

test('never faster than the minimum gap, and capped per minute on fast roads', () => {
  const frames = drive(createSampler(), { speed: 40, seconds: 90 }); // 144 km/h: a frame wanted every fix
  assert.ok(frames.every((f, i) => i === 0 || f.t - frames[i - 1].t >= 1));
  assert.ok(frames.filter((f) => f.t < 60).length <= 60);
  const small = createSampler({ ...cfg(), maxPerMinute: 10 });
  assert.ok(drive(small, { speed: 40, seconds: 59 }).length <= 10);
});

function cfg() {
  return { distanceM: 15, minGapMs: 1000, maxPerMinute: 60, stoppedBelow: 3 / 3.6, stopConfirmMs: 3000, movingAbove: 5 / 3.6, minStepM: 2 };
}

test('stationary: no distance frames, exactly one frame when the stop begins', () => {
  const s = createSampler();
  const moving = drive(s, { speed: 10, seconds: 10 });
  const stopped = drive(s, { speed: 0, from: 10, seconds: 60, startMetres: 100 });
  assert.equal(stopped.length, 1);
  assert.equal(stopped[0].reason, 'stop');
  assert.ok(stopped[0].t >= 13, 'after the stop was confirmed (3 s of slow speed)');
  assert.ok(moving.length > 3);
});

test('a short slow patch is not a stop', () => {
  const s = createSampler();
  drive(s, { speed: 10, seconds: 5 });
  const slow = drive(s, { speed: 0.4, from: 5, seconds: 2, startMetres: 50 });
  assert.equal(slow.filter((f) => f.reason === 'stop').length, 0);
});

test('moving again after a stop resumes distance sampling', () => {
  const s = createSampler();
  drive(s, { speed: 0, seconds: 5 });
  const after = drive(s, { speed: 10, from: 5, seconds: 20, startMetres: 0 });
  assert.ok(after.length >= 6);
});

test('GPS jitter while parked does not count as travel', () => {
  const s = createSampler();
  for (let t = 0; t < 40; t += 1) s.update(fix(t, (t % 2) * 1.2, { speed: 0.2, accuracy: 8 }));
  assert.equal(s.distanceSince, 0);
  assert.equal(s.state, 'stopped');
});

test('speed falls back to the distance between fixes when the device gives none', () => {
  const s = createSampler();
  s.update(fix(0, 0));
  s.update(fix(1, 12));
  assert.ok(Math.abs(s.speed - 12) < 0.1);
});

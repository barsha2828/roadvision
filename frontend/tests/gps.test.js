import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanTrack, interpolateAt, judgeFix, simplifyTrack, trackDistance } from '../src/journey/gps.js';
import { fix, T0 } from './helpers.js';

test('judgeFix rejects poor accuracy, teleports, repeats and garbage', () => {
  const a = fix(0, 0);
  assert.equal(judgeFix(a, fix(1, 10)).ok, true);
  assert.equal(judgeFix(a, fix(1, 10, { accuracy: 80 })).reason, 'inaccurate');
  assert.equal(judgeFix(a, fix(1, 5000)).reason, 'jump');
  assert.equal(judgeFix(a, fix(0, 1)).reason, 'out-of-order');
  assert.equal(judgeFix(a, { ...fix(2), lat: NaN }).reason, 'invalid');
  assert.equal(judgeFix(null, fix(0)).ok, true);
});

test('cleanTrack keeps the plausible fixes only', () => {
  const kept = cleanTrack([fix(0, 0), fix(1, 10), fix(2, 9000), fix(3, 30), fix(4, 40, { accuracy: 300 }), fix(5, 50)]);
  assert.deepEqual(kept.map((f) => Math.round((f.lat - 12.9716) * 111195)), [0, 10, 30, 50]);
});

test('interpolates the position at the frame time between two fixes', () => {
  const fixes = [fix(0, 0, { speed: 10, accuracy: 5 }), fix(2, 20, { speed: 14, accuracy: 9 })];
  const at = interpolateAt(fixes, T0 + 500);
  assert.equal(at.quality, 'interpolated');
  assert.ok(Math.abs((at.lat - 12.9716) * 111195 - 5) < 0.01);
  assert.equal(at.accuracy, 9); // the worse end
  assert.ok(Math.abs(at.speed - 11) < 1e-9);
});

test('interpolation edge cases: exact fix, before the first, after the last, long holes', () => {
  const fixes = [fix(10, 0), fix(11, 10)];
  assert.equal(interpolateAt(fixes, T0 + 11000).quality, 'exact');
  assert.equal(interpolateAt(fixes, T0 + 8000).quality, 'nearest');
  assert.equal(interpolateAt(fixes, T0 + 20000), null); // 9 s after the last fix: no honest position
  assert.equal(interpolateAt([], T0), null);
  const hole = [fix(0, 0), fix(60, 600)];
  assert.equal(interpolateAt(hole, T0 + 30000), null, 'the middle of a one-minute gap is not invented');
  assert.equal(interpolateAt(hole, T0 + 2000).quality, 'nearest');
});

test('heading interpolation takes the short way round north', () => {
  const at = interpolateAt([fix(0, 0, { heading: 350 }), fix(2, 20, { heading: 10 })], T0 + 1000);
  assert.ok(at.heading < 1 || at.heading > 359, `${at.heading}`);
});

test('trackDistance sums real travel and ignores parked jitter', () => {
  const drive = Array.from({ length: 11 }, (_, i) => fix(i, i * 10));
  assert.ok(Math.abs(trackDistance(drive) - 100) < 0.5);
  const parked = Array.from({ length: 60 }, (_, i) => fix(i, (i % 2) * 1.5));
  assert.ok(trackDistance(parked) < 3);
});

test('simplifyTrack: straight lines collapse, corners and real detours stay', () => {
  const line = Array.from({ length: 200 }, (_, i) => fix(i, i * 5));
  assert.equal(simplifyTrack(line).length, 2);
  const corner = [...Array.from({ length: 50 }, (_, i) => ({ ...fix(i, i * 5) })), ...Array.from({ length: 50 }, (_, i) => ({ ...fix(50 + i, 250), lng: 77.5946 + (i * 5) / 108400 }))];
  const simple = simplifyTrack(corner);
  assert.ok(simple.length >= 3 && simple.length <= 5, `${simple.length}`);
  assert.equal(simple[0], corner[0]);
  assert.equal(simple[simple.length - 1], corner[corner.length - 1]);
});

test('simplifyTrack handles very long tracks without recursion limits', () => {
  const wiggly = Array.from({ length: 200000 }, (_, i) => ({ ...fix(i, i), lng: 77.5946 + Math.sin(i / 50) * 0.0004 }));
  const simple = simplifyTrack(wiggly, 4);
  assert.ok(simple.length > 50 && simple.length < 20000);
});

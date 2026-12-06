import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDistance, formatDuration, formatGap } from '../src/journey/format.js';

test('duration', () => {
  assert.equal(formatDuration(45000), '45 s');
  assert.equal(formatDuration(130000), '2 min 10 s');
  assert.equal(formatDuration(3720000), '1 h 2 min');
  assert.equal(formatDuration(3725000, { short: true }), '1:02:05');
  assert.equal(formatDuration(65000, { short: true }), '1:05');
});
test('gap wording matches the on-screen message', () => {
  assert.equal(formatGap(130000), '2 min 10 s');
  assert.equal(formatGap(120000), '2 min');
  assert.equal(formatGap(400), '1 s');
});
test('distance', () => {
  assert.equal(formatDistance(420), '420 m');
  assert.equal(formatDistance(4231), '4.23 km');
  assert.equal(formatDistance(23100), '23.1 km');
});

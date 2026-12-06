import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cumulative, positionAlong, routeStrip, tickSteps } from '../src/journey/route.js';
import { fix } from './helpers.js';

const line = Array.from({ length: 11 }, (_, i) => fix(i, i * 100)); // 1 km north

test('cumulative distance', () => {
  assert.ok(Math.abs(cumulative(line)[10] - 1000) < 1);
});

test('positionAlong snaps to the nearest part of the route', () => {
  const where = positionAlong(line, { lat: fix(0, 430).lat, lng: 77.5946 + 0.0002 });
  assert.ok(Math.abs(where.distance - 430) < 2);
  assert.ok(where.offRoute > 15 && where.offRoute < 30);
});

test('routeStrip puts each finding at its true distance and leaves out strays', () => {
  const strip = routeStrip(line, [
    { id: 'b', ...fix(0, 800) },
    { id: 'a', ...fix(0, 250) },
    { id: 'far', lat: 13.5, lng: 77.5946 },
  ]);
  assert.ok(Math.abs(strip.length - 1000) < 1);
  assert.deepEqual(strip.markers.map((m) => m.id), ['a', 'b']);
  assert.ok(Math.abs(strip.markers[0].distance - 250) < 2 && Math.abs(strip.markers[1].fraction - 0.8) < 0.01);
  assert.equal(strip.skipped, 1);
});

test('route strip for a journey with no track or one point is empty, not broken', () => {
  assert.deepEqual(routeStrip([], [{ id: 'x', lat: 1, lng: 1 }]).markers, []);
  assert.equal(routeStrip([fix(0)], []).length, 0);
});

test('tick spacing stays readable', () => {
  assert.equal(tickSteps(900).step, 100);
  assert.equal(tickSteps(4200).step, 500);
  assert.equal(tickSteps(37000).step, 5000);
  assert.ok(tickSteps(37000).at.length <= 10);
});

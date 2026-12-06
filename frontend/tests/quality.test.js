import assert from 'node:assert/strict';
import { test } from 'node:test';
import { judgeFrame, measureFrame } from '../src/journey/quality.js';
import { image, noise } from './helpers.js';

const box3 = (img) => {
  const { data, width, height } = img;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      let n = 0;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          const xx = Math.min(width - 1, Math.max(0, x + dx));
          const yy = Math.min(height - 1, Math.max(0, y + dy));
          sum += data[(yy * width + xx) * 4];
          n += 1;
        }
      }
      const i = (y * width + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = sum / n;
      out[i + 3] = 255;
    }
  }
  return { data: out, width, height };
};

// Road-like texture: mid-grey with some fine detail.
const textured = image(96, 54, (x, y) => 100 + (noise(x, y) % 60));

test('a detailed, evenly lit frame passes', () => {
  assert.deepEqual(judgeFrame(measureFrame(textured)), { ok: true });
});

test('a blurred copy of the same frame is rejected as blurry', () => {
  const sharp = measureFrame(textured);
  const soft = measureFrame(box3(box3(textured)));
  assert.ok(soft.sharpness < sharp.sharpness / 10);
  assert.equal(judgeFrame(soft).reason, 'blurry');
});

test('dark and washed-out frames are rejected', () => {
  assert.equal(judgeFrame(measureFrame(image(96, 54, (x, y) => noise(x, y) % 20))).reason, 'dark');
  assert.equal(judgeFrame(measureFrame(image(96, 54, (x, y) => 245 + (noise(x, y) % 10)))).reason, 'bright');
});

test('a flat grey frame (lens covered) is rejected', () => {
  assert.equal(judgeFrame(measureFrame(image(96, 54, () => 120))).reason, 'blurry');
});

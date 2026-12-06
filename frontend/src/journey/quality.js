import { FRAME } from './config.js';

/**
 * Cheap quality measures on a small RGBA copy of a frame ({ data, width, height }): average brightness and the variance
 * of the Laplacian (how much fine detail there is; blur removes it). Pure, so it is unit-tested with synthetic pixels.
 */
export function measureFrame({ data, width, height }) {
  const grey = new Float32Array(width * height);
  let sum = 0;
  for (let i = 0, p = 0; i < grey.length; i += 1, p += 4) {
    const value = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    grey[i] = value;
    sum += value;
  }
  const mean = sum / grey.length;

  let count = 0;
  let total = 0;
  let totalSquares = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const laplacian = 4 * grey[i] - grey[i - 1] - grey[i + 1] - grey[i - width] - grey[i + width];
      total += laplacian;
      totalSquares += laplacian * laplacian;
      count += 1;
    }
  }
  const variance = count ? totalSquares / count - (total / count) ** 2 : 0;
  return { mean, sharpness: variance };
}

/** { ok: true } or { ok: false, reason: 'dark' | 'bright' | 'blurry' }. */
export function judgeFrame(metrics, config = FRAME) {
  if (metrics.mean < config.darkMean) return { ok: false, reason: 'dark' };
  if (metrics.mean > config.brightMean) return { ok: false, reason: 'bright' };
  if (metrics.sharpness < config.blurVariance) return { ok: false, reason: 'blurry' };
  return { ok: true };
}

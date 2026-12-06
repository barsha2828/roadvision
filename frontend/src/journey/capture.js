import { FRAME } from './config.js';
import { judgeFrame, measureFrame } from './quality.js';

/**
 * Grabs one still from a playing <video>: a small grey copy for the quality gate, then (only if it passes) a JPEG at the
 * model's working size. Browser-only; the decisions themselves live in quality.js.
 * Returns { ok: true, blob, width, height } or { ok: false, reason }.
 */
export async function grabFrame(video, config = FRAME) {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h || video.readyState < 2) return { ok: false, reason: 'not-ready' };

  const gw = config.gateWidth;
  const gh = Math.max(2, Math.round((gw * h) / w));
  const small = new OffscreenCanvasOrElement(gw, gh);
  small.ctx.drawImage(video, 0, 0, gw, gh);
  const verdict = judgeFrame(measureFrame(small.ctx.getImageData(0, 0, gw, gh)), config);
  if (!verdict.ok) return { ok: false, reason: verdict.reason };

  const scale = Math.min(1, config.maxLongEdge / Math.max(w, h));
  const width = Math.round(w * scale);
  const height = Math.round(h * scale);
  const big = new OffscreenCanvasOrElement(width, height);
  big.ctx.drawImage(video, 0, 0, width, height);
  const blob = await big.toBlob('image/jpeg', config.jpegQuality);
  big.release();
  small.release();
  return blob ? { ok: true, blob, width, height } : { ok: false, reason: 'encode' };
}

class OffscreenCanvasOrElement {
  constructor(width, height) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
  }

  toBlob(type, quality) {
    return new Promise((resolve) => this.canvas.toBlob(resolve, type, quality));
  }

  release() {
    this.canvas.width = this.canvas.height = 0; // frees the pixel buffer promptly on phones
  }
}

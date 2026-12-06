// Synthetic data for the unit tests. Nothing here ships with the app.
export const T0 = Date.UTC(2026, 0, 5, 9, 0, 0);
const M_PER_DEG = 111195;

/** A fix `metres` north of the origin at `seconds` after T0. */
export const fix = (seconds, metres = 0, extra = {}) => ({ t: T0 + seconds * 1000, lat: 12.9716 + metres / M_PER_DEG, lng: 77.5946, accuracy: 5, speed: null, heading: null, ...extra });

export function image(width, height, pixel) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const v = pixel(x, y);
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  return { data, width, height };
}

/** Deterministic noise in 0..255 (a hash), so tests never flake. */
export const noise = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 256;

export const blobOf = (size) => ({ size, type: 'image/jpeg' });

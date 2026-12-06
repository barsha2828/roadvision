import { haversine, project } from './geo.js';

/** Cumulative distance (m) along a list of {lat, lng} points. */
export function cumulative(points) {
  const out = [0];
  for (let i = 1; i < points.length; i += 1) out.push(out[i - 1] + haversine(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng));
  return out;
}

/** Where along the route (metres from the start) is the point nearest to `target`? Also how far off the route it is. */
export function positionAlong(points, target, along = cumulative(points)) {
  if (points.length === 0) return null;
  if (points.length === 1) return { distance: 0, offRoute: haversine(points[0].lat, points[0].lng, target.lat, target.lng) };
  let best = { distance: 0, offRoute: Infinity };
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const [bx, by] = project(b.lat, b.lng, a.lat, a.lng);
    const [px, py] = project(target.lat, target.lng, a.lat, a.lng);
    const length2 = bx * bx + by * by;
    const f = length2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / length2));
    const off = Math.hypot(px - bx * f, py - by * f);
    if (off < best.offRoute) best = { distance: along[i - 1] + (along[i] - along[i - 1]) * f, offRoute: off };
  }
  return best;
}

/**
 * The journey as a straight road "to scale": its length, a kilometre-marker tick list and one marker per finding at its
 * true distance from the start. Findings further than `maxOffRoute` metres from the track are left off rather than guessed.
 */
export function routeStrip(points, findings, { maxOffRoute = 120 } = {}) {
  if (points.length < 2) return { length: 0, ticks: { step: 0, at: [] }, markers: [], skipped: findings.length };
  const along = cumulative(points);
  const length = along[along.length - 1];
  const markers = [];
  let skipped = 0;
  for (const finding of findings) {
    const where = positionAlong(points, finding, along);
    if (!where || where.offRoute > maxOffRoute) skipped += 1;
    else markers.push({ ...finding, distance: where.distance, fraction: length ? where.distance / length : 0 });
  }
  markers.sort((a, b) => a.distance - b.distance);
  return { length, ticks: tickSteps(length), markers, skipped };
}

/** Marker distances: 100 m steps for short trips, then 500 m, 1 km, 5 km, 10 km, so there are never more than about ten. */
export function tickSteps(length) {
  const options = [100, 250, 500, 1000, 2000, 5000, 10000, 25000];
  const step = options.find((value) => length / value <= 10) ?? 50000;
  const ticks = [];
  for (let d = step; d < length - step * 0.2; d += step) ticks.push(d);
  return { step, at: ticks };
}

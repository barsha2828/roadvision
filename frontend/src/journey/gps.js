import { GPS } from './config.js';
import { haversine, lerpHeading, project } from './geo.js';

/**
 * Decide whether a new fix belongs in the track. `previous` is the last accepted fix.
 * Returns { ok: true } or { ok: false, reason }.
 */
export function judgeFix(previous, fix, config = GPS) {
  if (!Number.isFinite(fix.lat) || !Number.isFinite(fix.lng) || !Number.isFinite(fix.t)) return { ok: false, reason: 'invalid' };
  if (fix.accuracy != null && fix.accuracy > config.maxAccuracyM) return { ok: false, reason: 'inaccurate' };
  if (previous) {
    const seconds = (fix.t - previous.t) / 1000;
    if (seconds <= 0) return { ok: false, reason: 'out-of-order' };
    if (haversine(previous.lat, previous.lng, fix.lat, fix.lng) / seconds > config.maxPlausibleSpeed) return { ok: false, reason: 'jump' };
  }
  return { ok: true };
}

/** The accepted fixes of a track, in order. */
export function cleanTrack(fixes, config = GPS) {
  const kept = [];
  for (const fix of fixes) if (judgeFix(kept[kept.length - 1], fix, config).ok) kept.push(fix);
  return kept;
}

/**
 * Position at time `t`, interpolated between the fixes either side. A frame is photographed at one instant and GPS
 * fixes arrive about once a second, so "the latest fix" would put it up to a second (15+ m at speed) behind.
 * Returns null when the nearest fixes are further away than `maxInterpolationGapMs`.
 */
export function interpolateAt(fixes, t, config = GPS) {
  if (!fixes.length) return null;
  let after = fixes.findIndex((fix) => fix.t >= t);
  if (after === 0) {
    const first = fixes[0];
    return first.t - t <= config.maxInterpolationGapMs ? { ...pick(first), quality: 'nearest' } : null;
  }
  if (after === -1) {
    const last = fixes[fixes.length - 1];
    return t - last.t <= config.maxInterpolationGapMs ? { ...pick(last), quality: 'nearest' } : null;
  }
  const a = fixes[after - 1];
  const b = fixes[after];
  if (b.t === t) return { ...pick(b), quality: 'exact' };
  if (b.t - a.t > config.maxInterpolationGapMs * 2) {
    // A long hole in the track: do not invent a position in the middle of it.
    const nearest = t - a.t <= b.t - t ? a : b;
    return Math.abs(nearest.t - t) <= config.maxInterpolationGapMs ? { ...pick(nearest), quality: 'nearest' } : null;
  }
  const f = (t - a.t) / (b.t - a.t);
  return {
    lat: a.lat + (b.lat - a.lat) * f,
    lng: a.lng + (b.lng - a.lng) * f,
    // The worse of the two: the interpolated point is only as good as its poorer end.
    accuracy: a.accuracy == null || b.accuracy == null ? (a.accuracy ?? b.accuracy ?? null) : Math.max(a.accuracy, b.accuracy),
    speed: a.speed == null || b.speed == null ? (a.speed ?? b.speed ?? null) : a.speed + (b.speed - a.speed) * f,
    heading: lerpHeading(a.heading, b.heading, f),
    quality: 'interpolated',
  };
}

const pick = (fix) => ({ lat: fix.lat, lng: fix.lng, accuracy: fix.accuracy ?? null, speed: fix.speed ?? null, heading: fix.heading ?? null });

export function trackDistance(fixes, minStepM = 3) {
  let total = 0;
  let anchor = null;
  for (const fix of cleanTrack(fixes)) {
    if (!anchor) {
      anchor = fix;
      continue;
    }
    const step = haversine(anchor.lat, anchor.lng, fix.lat, fix.lng);
    if (step >= minStepM) {
      total += step;
      anchor = fix;
    }
  }
  return total;
}

/** Douglas-Peucker, iterative so very long tracks cannot overflow the stack. Keeps first and last points. */
export function simplifyTrack(points, toleranceM = GPS.simplifyToleranceM) {
  if (points.length < 3) return points.slice();
  const origin = points[0];
  const xy = points.map((p) => project(p.lat, p.lng, origin.lat, origin.lng));
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    let worst = -1;
    let worstDistance = toleranceM;
    const [ax, ay] = xy[from];
    const [bx, by] = xy[to];
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy);
    for (let i = from + 1; i < to; i += 1) {
      const [px, py] = xy[i];
      const distance = length === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / length;
      if (distance > worstDistance) {
        worst = i;
        worstDistance = distance;
      }
    }
    if (worst !== -1) {
      keep[worst] = 1;
      stack.push([from, worst], [worst, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

import { cleanTrack, simplifyTrack } from '../journey/gps.js';
import { GPS } from '../journey/config.js';

/** Server track rows [t_ms, lat, lng, accuracy, speed, heading] -> clean, display-ready route data. */
export function prepareTrack(rows = []) {
  const fixes = rows.map(([t, lat, lng, accuracy, speed, heading]) => ({ t, lat, lng, accuracy, speed, heading }));
  const clean = cleanTrack(fixes, GPS); // drops poor-accuracy fixes and impossible jumps; the stored data is untouched
  const drawn = simplifyTrack(clean, GPS.simplifyToleranceM);
  return { clean, drawn, latlngs: drawn.map((p) => [p.lat, p.lng]) };
}

/** The point on the cleaned track at `fraction` (0..1) of the journey's time, for the scrubber. */
export function pointAtFraction(clean, fraction) {
  if (!clean.length) return null;
  const t0 = clean[0].t;
  const t1 = clean[clean.length - 1].t;
  const t = t0 + (t1 - t0) * fraction;
  let lo = 0;
  let hi = clean.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (clean[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  return { ...clean[lo], index: lo };
}

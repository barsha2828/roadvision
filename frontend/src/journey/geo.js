const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;

export function haversine(lat1, lng1, lat2, lng2) {
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Circular interpolation of a compass heading (degrees). */
export function lerpHeading(a, b, f) {
  if (a == null) return b ?? null;
  if (b == null) return a;
  const diff = ((b - a + 540) % 360) - 180;
  return (a + diff * f + 360) % 360;
}

/** Local metres east/north of an origin, good to well under a metre over a few kilometres. */
export function project(lat, lng, originLat, originLng) {
  return [rad(lng - originLng) * R * Math.cos(rad(originLat)), rad(lat - originLat) * R];
}

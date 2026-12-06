import { project } from '../../journey/geo.js';

/** A journey's shape drawn as a small road (asphalt casing, white dashed centre line). Purely illustrative of real data. */
export default function JourneyMini({ points, width = 120, height = 64 }) {
  if (!points || points.length < 2) return <span className="mini-empty" aria-hidden="true" />;
  const [lat0, lng0] = points[0];
  const xy = points.map(([lat, lng]) => project(lat, lng, lat0, lng0));
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => -p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(1, Math.max(...xs) - minX);
  const spanY = Math.max(1, Math.max(...ys) - minY);
  const pad = 8;
  const k = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY);
  const ox = (width - spanX * k) / 2;
  const oy = (height - spanY * k) / 2;
  const d = xy.map((_, i) => `${i ? 'L' : 'M'}${(ox + (xs[i] - minX) * k).toFixed(1)} ${(oy + (ys[i] - minY) * k).toFixed(1)}`).join('');
  return (
    <svg className="mini-route" viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true" focusable="false">
      <path d={d} className="mini-casing" />
      <path d={d} className="mini-dash" />
    </svg>
  );
}

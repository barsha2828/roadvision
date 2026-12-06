import { formatDistance } from '../../journey/format.js';
import { routeStrip } from '../../journey/route.js';
import { getDamageMeta } from '../../constants/damageTypes';
import RoadObject from '../road/RoadObject';

/** The journey as a horizontal road drawn to scale: cones at each real damage position, km plates at real distances. */
export default function RouteStrip({ points, findings, onSelect, selectedId }) {
  const strip = routeStrip(points, findings);
  if (strip.length < 20) return null;
  const pct = (m) => `${(m / strip.length) * 100}%`;
  const unit = strip.ticks.step >= 1000 ? 'km' : 'm';
  return (
    <figure className="strip">
      <div className="strip-scroll">
        <div className="strip-road" role="img" aria-label={`Route of ${formatDistance(strip.length)} with ${strip.markers.length} damage points`}>
          <span className="strip-line" />
          <span className="strip-plate is-start">
            <RoadObject name="km-plate" size="md" text="0" />
          </span>
          {strip.ticks.at.map((d) => (
            <span key={d} className="strip-plate" style={{ left: pct(d) }}>
              <RoadObject name="km-plate" size="sm" text={unit === 'km' ? String(d / 1000) : String(d)} />
            </span>
          ))}
          <span className="strip-plate is-end">
            <RoadObject name="km-plate" size="md" text={unit === 'km' ? (strip.length / 1000).toFixed(1) : String(Math.round(strip.length))} />
          </span>
          {strip.markers.map((m, i) => {
            const meta = getDamageMeta(m.class_code);
            return (
              <button
                key={m.id ?? i}
                type="button"
                className={`strip-cone ${selectedId === m.id ? 'is-selected' : ''}`}
                style={{ left: pct(m.distance) }}
                onClick={() => onSelect?.(m)}
                aria-label={`${meta.name} at ${formatDistance(m.distance)} from the start`}
                title={`${meta.name} · ${formatDistance(m.distance)}`}
              >
                <RoadObject name="cone" size="lg" />
              </button>
            );
          })}
        </div>
      </div>
      <figcaption className="muted small">
        Drawn to scale ({unit === 'km' ? 'markers every ' + strip.ticks.step / 1000 + ' km' : 'markers every ' + strip.ticks.step + ' m'}).
        {strip.skipped > 0 && ` ${strip.skipped} finding${strip.skipped > 1 ? 's' : ''} too far from the recorded track to place.`}
      </figcaption>
    </figure>
  );
}

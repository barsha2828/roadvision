import { formatDistance, formatDuration, formatGap } from '../../journey/format.js';
import { plural } from '../../lib/format';

const when = (iso) => new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Real numbers from the server about one journey. Nothing here is estimated on the phone. */
export default function JourneyFacts({ journey }) {
  const discarded = journey.frames_discarded_client;
  return (
    <>
      <p className="muted">{when(journey.started_at)}</p>
      <dl className="facts">
        <div>
          <dt>Distance</dt>
          <dd>{formatDistance(journey.distance_m)}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{formatDuration(journey.duration_s * 1000)}</dd>
        </div>
        <div>
          <dt>Frames analysed</dt>
          <dd>{journey.frames_analysed}</dd>
        </div>
        <div>
          <dt>Damage found</dt>
          <dd>{journey.findings}</dd>
        </div>
      </dl>
      <ul className="facts-notes muted small">
        {discarded > 0 && <li>{plural(discarded, 'frame')} dropped on the phone for being too dark or blurred.</li>}
        {journey.paused_s > 0 && <li>Recording was paused for {formatGap(journey.paused_s * 1000)} in total (screen off or page hidden).</li>}
        {journey.damage_unlocated + journey.damage_poor_gps > 0 && (
          <li>
            {plural(journey.damage_unlocated + journey.damage_poor_gps, 'damaged frame')} had no usable GPS position, so no report was saved for{' '}
            {journey.damage_unlocated + journey.damage_poor_gps === 1 ? 'it' : 'them'}.
          </li>
        )}
      </ul>
    </>
  );
}

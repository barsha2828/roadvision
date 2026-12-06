import { getDamageMeta } from '../constants/damageTypes';
import { toPercent } from '../lib/format';
import { DamageMark } from './ui/Damage';

/** Read-only list of a saved report's detections; hovering or focusing highlights the box. */
export default function DetectionList({ detections = [], highlightedId, onHighlight }) {
  if (!detections.length) return <p className="muted">No damage was recorded on this photo.</p>;
  return (
    <ul className="finding-list">
      {detections.map((detection, index) => {
        const meta = getDamageMeta(detection.class_code);
        const rejected = detection.verification_status === 'rejected';
        return (
          <li
            key={detection.id}
            className={`finding ${rejected ? 'is-rejected' : ''} ${highlightedId === detection.id ? 'is-highlighted' : ''}`}
            tabIndex={onHighlight ? 0 : undefined}
            onMouseEnter={() => onHighlight?.(detection.id)}
            onMouseLeave={() => onHighlight?.(null)}
            onFocus={() => onHighlight?.(detection.id)}
            onBlur={() => onHighlight?.(null)}
          >
            <DamageMark code={detection.class_code} size={24} />
            <span className="finding-name">
              <b>
                {index + 1}. {detection.class_name || meta.name}
              </b>
              <span className="muted small">
                {detection.class_code}
                {detection.verification_status && ` • ${rejected ? 'Rejected' : 'Confirmed'}`}
              </span>
            </span>
            <span className="finding-score">
              {toPercent(detection.confidence)}%<span className="sr-only"> confidence</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

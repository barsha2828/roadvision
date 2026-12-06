import { getDamageShape } from '../../constants/damageShapes';
import { getDamageMeta } from '../../constants/damageTypes';
import { toPercent } from '../../lib/format';

export function DamageMark({ code, size = 20, onPhoto = false }) {
  const shape = getDamageShape(code);
  const meta = getDamageMeta(code);
  return (
    <svg className="damage-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d={shape.outline} fill={onPhoto ? meta.boxColor : meta.color} />
      <path
        d={shape.glyph}
        fill={shape.solid ? (onPhoto ? 'var(--photo-ink)' : 'var(--on-dmg)') : 'none'}
        stroke={shape.solid ? 'none' : onPhoto ? 'var(--photo-ink)' : 'var(--on-dmg)'}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DamageTag({ detection, short = false }) {
  const meta = getDamageMeta(detection.class_code);
  const rejected = detection.verification_status === 'rejected';
  return (
    <span className={`damage-tag ${rejected ? 'is-rejected' : ''}`}>
      <DamageMark code={detection.class_code} size={16} />
      <span className="damage-tag-name">{short ? meta.shortName : detection.class_name || meta.name}</span>
      <span className="damage-tag-score">{toPercent(detection.confidence)}%</span>
      {rejected && <span className="sr-only">(rejected)</span>}
    </span>
  );
}

/** Compact list of the damage in a report; extra items collapse into "+n". */
export function DamageSummary({ detections = [], limit = 3 }) {
  if (!detections.length) return <span className="muted small">No damage recorded</span>;
  const ordered = [...detections].sort(
    (a, b) => Number(a.verification_status === 'rejected') - Number(b.verification_status === 'rejected')
  );
  const extra = ordered.length - limit;
  return (
    <span className="damage-summary">
      {ordered.slice(0, limit).map((detection) => (
        <DamageTag key={detection.id} detection={detection} short />
      ))}
      {extra > 0 && <span className="damage-tag">+{extra} more</span>}
    </span>
  );
}

import RoadObject from '../road/RoadObject';
import { Camera, CircleCheck, CircleDashed, CircleDot, CircleX, Route } from 'lucide-react';
import { toPercent } from '../../lib/format';
import { getStatusMeta, isAutoReport, peakConfidence, reportSource } from '../../lib/reports';

const ICONS = { ok: CircleCheck, warn: CircleDot, info: CircleDashed, bad: CircleX };

export function StatusIndicator({ status }) {
  const meta = getStatusMeta(status);
  const Icon = ICONS[meta.tone];
  return (
    <span className={`status tone-${meta.tone}`}>
      <Icon size={16} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

/**
 * What a report is, truthfully: automatic reports show where they came from and how sure the model was;
 * older reports show the review outcome a person gave them.
 */
export function ReportBadge({ report }) {
  if (!isAutoReport(report)) return <StatusIndicator status={report.status} />;
  const journey = reportSource(report) === 'journey';
  const Icon = journey ? Route : Camera;
  return (
    <span className="status tone-info">
      <RoadObject name="cone" size="xs" />
      <Icon size={16} aria-hidden="true" />
      {journey ? 'Journey' : 'Photo'} • {toPercent(peakConfidence(report))}%<span className="sr-only"> model confidence, not reviewed by a person</span>
    </span>
  );
}

export function DuplicateFlag() {
  return (
    <span className="status tone-warn">
      <RoadObject name="sign-warning" size="xs" />
      Possible duplicate
    </span>
  );
}

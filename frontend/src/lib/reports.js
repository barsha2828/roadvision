import { DAMAGE_CLASS_LIST, getDamageMeta } from '../constants/damageTypes';

export const REPORT_STATUSES = [
  { value: 'verified', label: 'Verified', tone: 'ok' },
  { value: 'partially_rejected', label: 'Partially verified', tone: 'warn' },
  { value: 'pending', label: 'Pending', tone: 'info' },
  { value: 'rejected', label: 'Rejected', tone: 'bad' },
  // Nobody reviews these: they are saved when the model is confident enough. The word "verified" would be untrue.
  { value: 'auto_detected', label: 'Auto-detected', tone: 'info' },
];

/** Where a report came from. Reports saved before journeys existed were reviewed by a person, hence "legacy". */
export const REPORT_SOURCES = [
  { value: 'journey', label: 'From journeys', short: 'Journey' },
  { value: 'photo', label: 'From photos', short: 'Photo' },
  { value: 'legacy', label: 'Reviewed earlier', short: 'Reviewed' },
];

export const reportSource = (report) => report.source || 'legacy';
export const getSourceLabel = (value) => REPORT_SOURCES.find((item) => item.value === value)?.label || value;
export const isAutoReport = (report) => reportSource(report) !== 'legacy';

export const CONFIDENCE_FLOORS = [50, 60, 70, 80, 90];

export function getStatusMeta(status) {
  return (
    REPORT_STATUSES.find((item) => item.value === status) || {
      value: status,
      label: status || 'Status unknown',
      tone: 'info',
    }
  );
}

export function reportTitle(report) {
  if (report.address_label) return report.address_label;
  if (reportSource(report) === 'journey') {
    const code = primaryDamageCode(report);
    return code ? `${getDamageMeta(code).name} found on a journey` : 'Found on a journey';
  }
  return 'Pinned road location';
}

export const keptDetections = (report) =>
  (report.detections || []).filter((d) => d.verification_status !== 'rejected');

export const primaryDamageCode = (report) =>
  (keptDetections(report)[0] || report.detections?.[0])?.class_code;

export function peakConfidence(report) {
  const scores = (report.detections || []).map((d) => d.confidence || 0);
  return scores.length ? Math.max(...scores) : 0;
}

export function countByClass(reports) {
  const counts = Object.fromEntries(DAMAGE_CLASS_LIST.map((item) => [item.code, 0]));
  reports.forEach((report) => {
    keptDetections(report).forEach((d) => {
      if (counts[d.class_code] !== undefined) counts[d.class_code] += 1;
    });
  });
  return counts;
}

export function summarizeReports(reports, now = Date.now()) {
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const byStatus = new Map();
  let duplicates = 0;
  let lastWeek = 0;
  reports.forEach((report) => {
    byStatus.set(report.status, (byStatus.get(report.status) || 0) + 1);
    if (report.is_potential_duplicate) duplicates += 1;
    const created = new Date(report.created_at).getTime();
    if (created >= weekAgo && created <= now) lastWeek += 1;
  });
  return {
    total: reports.length,
    lastWeek,
    duplicates,
    byClass: countByClass(reports),
    statuses: REPORT_STATUSES.map((item) => ({ ...item, count: byStatus.get(item.value) || 0 })).filter(
      (item) => item.count > 0
    ),
  };
}

export const newestFirst = (a, b) => new Date(b.created_at) - new Date(a.created_at);

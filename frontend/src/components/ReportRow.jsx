import { ChevronRight } from 'lucide-react';
import { formatDate } from '../lib/format';
import { reportTitle } from '../lib/reports';
import { DamageSummary } from './ui/Damage';
import ReportImage from './ui/ReportImage';
import { DuplicateFlag, ReportBadge } from './ui/Status';

/** One report as a tappable row. Used on Home, in the history list and beside the map. */
export default function ReportRow({ report, onSelect, selected }) {
  return (
    <button type="button" className="report-row" aria-current={selected ? 'true' : undefined} onClick={() => onSelect(report)} data-report-id={report.id}>
      <ReportImage src={report.image_url} className="report-row-thumb" />
      <span className="report-row-body">
        <span className="report-row-title">{reportTitle(report)}</span>
        <DamageSummary detections={report.detections} limit={2} />
        <span className="report-row-meta">
          <ReportBadge report={report} />
          <span className="muted small">{formatDate(report.created_at)}</span>
          {report.is_potential_duplicate && <DuplicateFlag />}
        </span>
      </span>
      <ChevronRight className="report-row-chevron" size={20} aria-hidden="true" />
    </button>
  );
}

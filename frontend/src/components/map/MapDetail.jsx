import { useEffect, useRef, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import DetectionList from '../DetectionList';
import DetectionOverlay from '../DetectionOverlay';
import ReportFacts from '../ReportFacts';
import ReportRow from '../ReportRow';
import Button from '../ui/Button';
import { DuplicateFlag, ReportBadge } from '../ui/Status';
import { plural } from '../../lib/format';
import { reportTitle } from '../../lib/reports';

/** Non-modal panel: beside the map on wide screens, below it (as a sheet) on phones. */
export function Panel({ id, title, onClose, children, footer }) {
  const headingRef = useRef(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    bodyRef.current.scrollTop = 0;
    headingRef.current.focus({ preventScroll: true });
  }, [id]);

  return (
    <aside
      className="map-detail"
      aria-labelledby="map-detail-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <header className="map-detail-head">
        <h2 id="map-detail-title" ref={headingRef} tabIndex={-1} className="break">
          {title}
        </h2>
        <Button variant="quiet" icon={X} onClick={onClose} aria-label="Close details" />
      </header>
      <div className="map-detail-body" ref={bodyRef}>
        {children}
      </div>
      {footer && <footer className="map-detail-foot">{footer}</footer>}
    </aside>
  );
}

export function ReportPanel({ report, onClose, onInspect }) {
  const [highlightedId, setHighlightedId] = useState(null);
  return (
    <Panel
      id={report.id}
      title={reportTitle(report)}
      onClose={onClose}
      footer={
        <Button variant="primary" block icon={Maximize2} onClick={() => onInspect(report)}>
          Inspect photo
        </Button>
      }
    >
      <div className="map-detail-status">
        <ReportBadge report={report} />
        {report.is_potential_duplicate && <DuplicateFlag />}
      </div>
      <DetectionOverlay
        size="compact"
        imageSrc={report.image_url}
        imageSize={{ width: report.image_width, height: report.image_height }}
        detections={report.detections || []}
        highlightedId={highlightedId}
        onHoverDetection={setHighlightedId}
      />
      <DetectionList detections={report.detections} highlightedId={highlightedId} onHighlight={setHighlightedId} />
      <ReportFacts report={report} />
    </Panel>
  );
}

export function GroupPanel({ reports, onClose, onSelect }) {
  return (
    <Panel id={reports.map((r) => r.id).join()} title={`${plural(reports.length, 'report')} at this spot`} onClose={onClose}>
      <ul>
        {reports.map((report) => (
          <li key={report.id}>
            <ReportRow report={report} onSelect={() => onSelect(report.id)} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

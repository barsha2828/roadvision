import { useEffect, useState } from 'react';
import { MapPin, Trash2 } from 'lucide-react';
import DetectionOverlay from './DetectionOverlay';
import DetectionList from './DetectionList';
import ReportFacts from './ReportFacts';
import Button from './ui/Button';
import Dialog, { ConfirmDialog } from './ui/Dialog';
import { Alert } from './ui/Feedback';
import { Switch } from './ui/Field';
import { DuplicateFlag, ReportBadge } from './ui/Status';
import { reportTitle } from '../lib/reports';
import { describeError } from '../lib/errors';

/**
 * Full view of one report. `onDelete` (optional) must return a promise. `onLocate` (optional)
 * replaces the default link when the map is already on screen.
 */
export default function ReportDetailModal({ report, onClose, onDelete, onLocate }) {
  if (!report) return null;
  return <ReportDialog key={report.id} {...{ report, onClose, onDelete, onLocate }} />;
}

function ReportDialog({ report, onClose, onDelete, onLocate }) {
  const [showRejected, setShowRejected] = useState(true);
  const [highlightedId, setHighlightedId] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const detections = report.detections || [];
  const hasRejected = detections.some((d) => d.verification_status === 'rejected');

  useEffect(() => setDeleteError(null), [report]);

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(report.id);
    } catch (error) {
      setDeleting(false);
      setConfirming(false);
      setDeleteError(
        error.status === 403
          ? { title: "This report wasn't deleted", message: 'Deleting reports is turned off on this server.' }
          : describeError(error, "This report wasn't deleted")
      );
    }
  }

  const locate = onLocate ? (
    <Button variant="primary" icon={MapPin} onClick={() => onLocate(report)}>
      Show on map
    </Button>
  ) : (
    <Button variant="primary" icon={MapPin} to={`/map?report=${encodeURIComponent(report.id)}`}>
      Locate on map
    </Button>
  );

  return (
    <>
      <Dialog
        variant="wide"
        title={reportTitle(report)}
        subtitle={
          <>
            <ReportBadge report={report} />
            {report.is_potential_duplicate && <DuplicateFlag />}
          </>
        }
        locked={deleting}
        onClose={deleting ? () => {} : onClose}
        footer={
          <div className="dialog-actions">
            {onDelete && (
              <Button variant="danger" icon={Trash2} className="push-left" onClick={() => setConfirming(true)}>
                Delete
              </Button>
            )}
            {locate}
          </div>
        }
      >
        {deleteError && (
          <div className="detail-error">
            <Alert tone="bad" title={deleteError.title}>
              {deleteError.message}
            </Alert>
          </div>
        )}
        <div className="detail-grid">
          <div className="detail-photo">
            <DetectionOverlay
              imageSrc={report.image_url}
              imageSize={{ width: report.image_width, height: report.image_height }}
              detections={detections}
              highlightedId={highlightedId}
              showRejected={showRejected}
              onHoverDetection={setHighlightedId}
            />
            {hasRejected && <Switch label="Show rejected boxes" checked={showRejected} onChange={setShowRejected} />}
          </div>
          <div className="detail-info">
            <section>
              <h3>Damage</h3>
              <DetectionList detections={detections} highlightedId={highlightedId} onHighlight={setHighlightedId} />
            </section>
            <ReportFacts report={report} />
          </div>
        </div>
      </Dialog>

      {confirming && (
        <ConfirmDialog
          title="Delete this report?"
          confirmLabel="Delete report"
          cancelLabel="Keep it"
          tone="danger-solid"
          busy={deleting}
          onConfirm={handleDelete}
          onCancel={() => setConfirming(false)}
        >
          <p>
            <b className="break">{reportTitle(report)}</b> will be removed from the map and history. This can't be undone.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

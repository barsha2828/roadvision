import { useState } from 'react';
import { ArrowRight, Camera, Check, MapPin, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../ui/Button';
import { ConfirmDialog } from '../ui/Dialog';
import { Alert } from '../ui/Feedback';
import { DuplicateFlag, ReportBadge } from '../ui/Status';
import { describeError } from '../../lib/errors';
import { formatCoords } from '../../lib/format';
import { deleteReport } from '../../services/api';
import StepHeading from './StepHeading';

export default function DoneStep({ headingRef, report, mock, onRestart }) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [error, setError] = useState(null);

  async function remove() {
    setDeleting(true);
    setError(null);
    try {
      await deleteReport(report.id);
      setDeleted(true);
    } catch (failure) {
      setError(describeError(failure, "This report wasn't deleted"));
    } finally {
      setDeleting(false);
      setAsking(false);
    }
  }

  return (
    <section className="done">
      <span className="done-mark" aria-hidden="true">
        <Check size={36} strokeWidth={3} />
      </span>
      <StepHeading ref={headingRef} title={deleted ? 'Report deleted' : 'Report saved'}>
        {deleted
          ? 'It has been removed from the map and from history.'
          : mock
            ? 'Sample mode: it is stored in this browser only.'
            : 'It is now on the hazard map. Nobody reviews it first, so if it looks wrong you can delete it.'}
      </StepHeading>

      {!deleted && (
        <dl className="receipt">
          <div>
            <dt>Report ID</dt>
            <dd className="break">{report.id}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{formatCoords(report.latitude, report.longitude)}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>
              <ReportBadge report={report} />
            </dd>
          </div>
        </dl>
      )}

      {!deleted && report.is_potential_duplicate && (
        <Alert tone="warn" title={<DuplicateFlag />}>
          It looks close to report <b className="break">{report.duplicate_of_id || 'nearby'}</b> and has been flagged for review.
        </Alert>
      )}

      {error && (
        <Alert tone="bad" title={error.title}>
          {error.message}
        </Alert>
      )}

      <div className="done-actions">
        {!deleted && (
          <Button variant="primary" size="lg" icon={MapPin} to={`/map?report=${encodeURIComponent(report.id)}`}>
            View on map
          </Button>
        )}
        <Button size="lg" variant={deleted ? 'primary' : 'secondary'} icon={Camera} onClick={onRestart}>
          Report another
        </Button>
        {!deleted && (
          <Button variant="quiet" icon={Trash2} onClick={() => setAsking(true)}>
            Delete this report
          </Button>
        )}
        <Link to="/reports" className="text-link">
          See all reports <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>

      {asking && (
        <ConfirmDialog title="Delete this report?" confirmLabel="Delete report" cancelLabel="Keep it" tone="danger-solid" busy={deleting} onConfirm={remove} onCancel={() => setAsking(false)}>
          <p>It will be removed from the map and history. This can't be undone.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}

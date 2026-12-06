import { useState } from 'react';
import Button from '../ui/Button';
import Dialog from '../ui/Dialog';
import { Alert } from '../ui/Feedback';
import { describeError } from '../../lib/errors';
import { journeyApi } from '../../journey/transport.js';
import { plural } from '../../lib/format';

/** Deleting a journey always removes its route. The person chooses whether the damage reports it found stay. */
export default function DeleteJourneyDialog({ journey, onClose, onDeleted }) {
  const [alsoReports, setAlsoReports] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const n = journey.findings;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await journeyApi.remove(journey.id, alsoReports);
      onDeleted(journey.id);
    } catch (failure) {
      setError(describeError(failure, "This journey wasn't deleted"));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Delete this journey?"
      onClose={busy ? () => {} : onClose}
      footer={
        <div className="dialog-actions">
          <Button onClick={onClose} disabled={busy} autoFocus>
            Keep journey
          </Button>
          <Button variant="danger-solid" onClick={confirm} loading={busy}>
            Delete journey
          </Button>
        </div>
      }
    >
      <p>Its route and recorded track are deleted for good. This can’t be undone.</p>
      {n > 0 ? (
        <fieldset className="choice">
          <legend>
            It found {plural(n, 'damage report')}. What should happen to {n === 1 ? 'it' : 'them'}?
          </legend>
          <label>
            <input type="radio" name="reports" checked={!alsoReports} onChange={() => setAlsoReports(false)} />
            <span>
              <b>Keep the reports</b> on the hazard map (recommended). They stay, without a link to this route.
            </span>
          </label>
          <label>
            <input type="radio" name="reports" checked={alsoReports} onChange={() => setAlsoReports(true)} />
            <span>
              <b>Delete the reports too</b>, and their photos.
            </span>
          </label>
        </fieldset>
      ) : (
        <p className="muted">It has no damage reports, so nothing else is affected.</p>
      )}
      {error && (
        <Alert tone="bad" title={error.title}>
          {error.message}
        </Alert>
      )}
    </Dialog>
  );
}

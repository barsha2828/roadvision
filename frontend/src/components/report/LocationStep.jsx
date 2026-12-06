import { ArrowLeft, LocateFixed, Save } from 'lucide-react';
import LocationPickerMap from '../LocationPickerMap';
import Button from '../ui/Button';
import { DamageTag } from '../ui/Damage';
import { Alert } from '../ui/Feedback';
import { TextField } from '../ui/Field';
import { describeError } from '../../lib/errors';
import { shortId } from '../../lib/format';
import ActionBar from './ActionBar';
import StepHeading from './StepHeading';

function pinMessage(location, gps) {
  if (gps.state === 'locating') return { tone: 'info', title: 'Finding your location…', text: 'Allow location access if your browser asks.' };
  if (gps.state === 'error') return { tone: 'bad', title: gps.title, text: gps.message };
  switch (location.source) {
    case 'gps':
      return { tone: 'ok', title: `Pinned from your GPS (about ±${location.accuracy} m)`, text: 'Tap the map if the pin needs nudging.' };
    case 'map':
      return { tone: 'ok', title: 'Pin placed on the map', text: 'Tap again to move it.' };
    case 'typed':
      return { tone: 'ok', title: 'Pin set from your coordinates', text: 'Check it sits on the right road.' };
    case 'photo':
      return { tone: 'ok', title: "Pinned from the photo's location data", text: 'Tap the map if the pin needs nudging.' };
    case 'sample':
      return { tone: 'info', title: 'Pin set by the sample photo', text: 'Tap the map to move it.' };
    default:
      return { tone: 'warn', title: "The pin isn't on your road yet", text: "It's at the starting point. Use your location or tap the map." };
  }
}

export default function LocationStep({ headingRef, photo, location, coords, onCoordInput, onPin, gps, onLocate, address, onAddress, notes, onNotes, duplicate, savedDetections, submitting, submitError, onSubmit, onBack, onRestart }) {
  const pin = pinMessage(location, gps);
  const failure = submitError && describeError(submitError, "Your report wasn't saved");
  const needsAnalysis = submitError?.status === 404;
  const invalid = Boolean(coords.latError || coords.lngError);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <StepHeading ref={headingRef} title="Where is it?">
        An accurate pin helps the damage get found again.
      </StepHeading>

      <div className="location">
        <div className="location-map">
          <div role="status" aria-live="polite">
            <Alert tone={pin.tone} title={pin.title}>
              {pin.text}
            </Alert>
          </div>
          <Button size="lg" block icon={LocateFixed} onClick={onLocate} loading={gps.state === 'locating'}>
            {gps.state === 'locating' ? 'Locating…' : gps.state === 'error' ? 'Try my location again' : 'Use my location'}
          </Button>
          <LocationPickerMap latitude={location.latitude} longitude={location.longitude} onSelectLocation={onPin} />
          <div className="coords">
            <TextField label="Latitude" type="number" step="any" inputMode="decimal" required value={coords.lat} error={coords.latError} onChange={(e) => onCoordInput('lat', e.target.value)} />
            <TextField label="Longitude" type="number" step="any" inputMode="decimal" required value={coords.lng} error={coords.lngError} onChange={(e) => onCoordInput('lng', e.target.value)} />
          </div>
        </div>

        <div className="location-details">
          {duplicate && (
            <Alert tone="warn" title="This may already be reported">
              Report <b title={duplicate.report.id}>{shortId(duplicate.report.id)}</b> ({duplicate.report.address_label}) is {duplicate.distanceMeters > 0 ? `about ${duplicate.distanceMeters} m away` : 'at the same spot'}. Save yours if it is a separate problem.
            </Alert>
          )}
          <TextField label="Street or landmark" optional maxLength={500} autoComplete="off" placeholder="e.g. MG Road, near Metro pillar 42" value={address} onChange={(e) => onAddress(e.target.value)} />
          <TextField label="Notes" optional multiline rows={3} maxLength={4000} placeholder="Which lane, standing water, traffic risk…" value={notes} onChange={(e) => onNotes(e.target.value)} />

          <div className="sending">
            <img src={photo.url} alt="Your photo" />
            <div>
              <h3>This will be saved</h3>
              {savedDetections.length ? (
                <ul className="sending-list">
                  {savedDetections.map((d) => (
                    <li key={d.id}>
                      <DamageTag detection={d} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">The photo, with no damage above the save level.</p>
              )}
            </div>
          </div>

          {failure && (
            <Alert
              tone="bad"
              title={failure.title}
              actions={needsAnalysis && <Button onClick={onRestart}>Check the photo again</Button>}
            >
              {failure.message} Nothing you entered has been lost.
            </Alert>
          )}
        </div>
      </div>

      <ActionBar>
        <Button icon={ArrowLeft} onClick={onBack} disabled={submitting}>
          Back
        </Button>
        <Button variant="primary" size="lg" type="submit" icon={Save} loading={submitting} disabled={invalid}>
          {submitting ? 'Saving…' : submitError ? 'Try saving again' : 'Save report'}
        </Button>
      </ActionBar>
    </form>
  );
}

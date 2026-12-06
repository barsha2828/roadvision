import { ArrowRight, ImagePlus, MapPin, SearchX, ShieldQuestion } from 'lucide-react';
import DetectionOverlay from '../DetectionOverlay';
import Button from '../ui/Button';
import { DamageMark } from '../ui/Damage';
import { Alert } from '../ui/Feedback';
import { getDamageMeta } from '../../constants/damageTypes';
import { confidencePhrase, plural, toPercent } from '../../lib/format';
import ActionBar from './ActionBar';
import StepHeading from './StepHeading';

const PHASE_TEXT = {
  locating: ['Finding where this is…', 'Using the photo’s location, or your phone’s if the photo was just taken.'],
  saving: ['Saving your report…', 'It will appear on the hazard map.'],
};

/**
 * What the model found, shown plainly. Nobody has to confirm anything: when the model is confident enough the report is
 * saved on its own, and the person can delete it later from History.
 */
export default function ResultStep({ headingRef, photo, result, detections, threshold, phase, highlightedId, onHighlight, onNext, onNewPhoto }) {
  const timing = result?.processing_time_ms ? `Checked in ${result.processing_time_ms} ms${result.is_mock ? ' (sample response)' : ''}` : null;
  const counted = detections.filter((d) => !d.muted);
  const best = Math.max(0, ...detections.map((d) => d.confidence || 0));

  if (detections.length === 0) {
    return (
      <section className="report-narrow">
        <div className="nothing">
          <SearchX size={32} aria-hidden="true" />
          <StepHeading ref={headingRef} title="No damage found in this photo">
            Nothing was saved. A closer shot in good light often helps.
          </StepHeading>
        </div>
        <DetectionOverlay imageSrc={photo.url} imageSize={photo} />
        {timing && <p className="muted small">{timing}</p>}
        <ActionBar>
          <Button variant="primary" size="lg" icon={ImagePlus} onClick={onNewPhoto}>
            Try another photo
          </Button>
        </ActionBar>
      </section>
    );
  }

  if (counted.length === 0) {
    return (
      <section className="report-narrow">
        <div className="nothing">
          <ShieldQuestion size={32} aria-hidden="true" />
          <StepHeading ref={headingRef} title="Not sure enough to save a report">
            The model sees something, but is only about {toPercent(best)}% sure. Reports are saved at {threshold ? `${toPercent(threshold)}%` : 'a higher level'} or more. Nothing was saved.
          </StepHeading>
        </div>
        <DetectionOverlay imageSrc={photo.url} imageSize={photo} detections={detections} />
        {timing && <p className="muted small">{timing}</p>}
        <ActionBar>
          <Button variant="primary" size="lg" icon={ImagePlus} onClick={onNewPhoto}>
            Try a clearer photo
          </Button>
        </ActionBar>
      </section>
    );
  }

  const [phaseTitle, phaseText] = PHASE_TEXT[phase] || [];

  return (
    <section>
      <StepHeading ref={headingRef} title={`${plural(counted.length, 'damage area')} found`}>
        {phase === 'needs-location' ? 'One thing left: tell us where it is, then it is saved.' : 'This is saved automatically. You can delete it later from Report history.'}
      </StepHeading>

      <div className="review">
        <div className="review-photo">
          <DetectionOverlay imageSrc={photo.url} imageSize={photo} detections={detections} highlightedId={highlightedId} onHoverDetection={onHighlight} />
          {timing && <p className="muted small">{timing}</p>}
        </div>

        <div className="review-list">
          {phaseTitle && (
            <div role="status" aria-live="polite">
              <Alert tone="info" title={phaseTitle}>
                {phaseText}
              </Alert>
            </div>
          )}
          <ul>
            {detections.map((detection, index) => {
              const meta = getDamageMeta(detection.class_code);
              const percent = toPercent(detection.confidence);
              return (
                <li
                  key={detection.id}
                  className={`result-item ${detection.muted ? 'is-muted' : ''} ${highlightedId === detection.id ? 'is-highlighted' : ''}`}
                  onMouseEnter={() => onHighlight(detection.id)}
                  onMouseLeave={() => onHighlight(null)}
                >
                  <div className="verdict-head">
                    <DamageMark code={detection.class_code} size={32} />
                    <div className="verdict-name">
                      <b>
                        {index + 1}. {detection.class_name || meta.name}
                      </b>
                      <span className="muted">{meta.description}</span>
                    </div>
                  </div>
                  <div className="confidence">
                    <b>{percent}%</b>
                    <span className="confidence-bar" aria-hidden="true">
                      <span style={{ width: `${percent}%` }} />
                    </span>
                    <span className="muted">
                      {confidencePhrase(detection.confidence)}
                      {detection.muted && ' • below the save level, not included'}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="muted">The percentage is how sure the model is, not how serious the damage is.</p>
        </div>
      </div>

      {phase === 'needs-location' && (
        <ActionBar>
          <Button onClick={onNewPhoto}>Different photo</Button>
          <Button variant="primary" size="lg" icon={MapPin} iconAfter={ArrowRight} onClick={onNext}>
            Set the location
          </Button>
        </ActionBar>
      )}
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCw, ScanSearch, Trash2 } from 'lucide-react';
import DetectionOverlay from '../DetectionOverlay';
import Button from '../ui/Button';
import { Alert } from '../ui/Feedback';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { describeError } from '../../lib/errors';
import { formatFileSize } from '../../lib/format';
import { PHOTO_ACCEPT, PHOTO_REQUIREMENTS } from '../../lib/photo';
import ActionBar from './ActionBar';
import StepHeading from './StepHeading';

function useElapsedSeconds(running) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    const started = Date.now();
    setSeconds(0);
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}

export default function PhotoStep({ headingRef, photo, reading, photoError, detecting, detectError, samples, sampleId, onFile, onSample, onRemove, onAnalyze, onCancel }) {
  const fileRef = useRef(null);
  const cameraRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  // `capture` only opens the camera on touch devices; elsewhere it is an ordinary file picker.
  const hasCamera = useMediaQuery('(pointer: coarse)');
  const seconds = useElapsedSeconds(detecting);

  const openFiles = () => fileRef.current?.click();
  const openCamera = () => cameraRef.current?.click();

  function takeFile(event, camera = false) {
    const file = event.target.files?.[0];
    event.target.value = ''; // so choosing the same file again still fires
    onFile(file, { camera });
  }

  const dropHandlers = {
    onDragOver: (e) => {
      e.preventDefault();
      if (!detecting) setDragging(true);
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
    },
    onDrop: (e) => {
      e.preventDefault();
      setDragging(false);
      onFile(e.dataTransfer.files?.[0]);
    },
  };

  const failure = detectError && describeError(detectError, "The photo couldn't be checked");

  return (
    <section className="report-narrow">
      <input ref={fileRef} type="file" accept={PHOTO_ACCEPT} hidden onChange={takeFile} data-testid="file-input" />
      <input ref={cameraRef} type="file" accept={PHOTO_ACCEPT} capture="environment" hidden onChange={(e) => takeFile(e, true)} data-testid="camera-input" />

      <StepHeading ref={headingRef} title={photo ? 'Is the damage clear?' : 'Add a photo of the damage'}>
        {photo ? 'If it is blurry or too far away, replace it before checking.' : 'Get close enough that the crack or pothole fills much of the picture.'}
      </StepHeading>

      {photoError && (
        <Alert tone="bad" title={photoError.title}>
          {photoError.message}
        </Alert>
      )}

      {!photo ? (
        <div className={`dropzone ${dragging ? 'is-dragging' : ''}`} {...dropHandlers} aria-busy={reading || undefined}>
          <span className="dropzone-icon" aria-hidden="true">
            <ImagePlus size={28} />
          </span>
          {!hasCamera && <p className="dropzone-title">Drag a photo here</p>}
          <div className="dropzone-actions">
            {hasCamera && (
              <Button variant="primary" size="lg" icon={Camera} onClick={openCamera} disabled={reading}>
                Take a photo
              </Button>
            )}
            <Button variant={hasCamera ? 'secondary' : 'primary'} size="lg" icon={ImagePlus} onClick={openFiles} loading={reading}>
              {hasCamera ? 'Choose from device' : 'Choose a photo'}
            </Button>
          </div>
          <p className="muted">{PHOTO_REQUIREMENTS}</p>
        </div>
      ) : (
        <div className={`preview ${dragging ? 'is-dragging' : ''}`} {...dropHandlers}>
          <DetectionOverlay imageSrc={photo.url} imageSize={photo}>
            {detecting && (
              <div className="scanning">
                <span className="scanning-road" aria-hidden="true" />
              </div>
            )}
          </DetectionOverlay>

          <div className="preview-meta">
            <p>
              <b className="break">{photo.label || photo.name}</b>
              <span className="muted small">{photo.label ? 'Sample photo' : [photo.width && `${photo.width} × ${photo.height}`, formatFileSize(photo.size)].filter(Boolean).join(' • ')}</span>
            </p>
            <div className="preview-actions">
              {hasCamera && (
                <Button icon={Camera} onClick={openCamera} disabled={detecting}>
                  Retake
                </Button>
              )}
              <Button icon={RotateCw} onClick={openFiles} disabled={detecting} loading={reading}>
                Replace
              </Button>
              <Button variant="quiet" icon={Trash2} onClick={onRemove} disabled={detecting}>
                Remove
              </Button>
            </div>
          </div>
        </div>
      )}

      <div role="status" aria-live="polite">
        {detecting && (
          <Alert
            tone="info"
            announce={false}
            title={
              <>
                Checking your photo…<span aria-hidden="true"> {seconds}s</span>
              </>
            }
          >
            {seconds >= 10 ? 'This is taking longer than usual. A slow connection can do that.' : 'Looking for cracks and potholes.'}
          </Alert>
        )}
      </div>

      {failure && !detecting && (
        <Alert tone="bad" title={failure.title}>
          {failure.message} Your photo is still here.
        </Alert>
      )}

      {photo && (
        <ActionBar>
          {detecting ? (
            <>
              <Button onClick={onCancel}>Cancel</Button>
              <Button variant="primary" size="lg" loading>
                Checking…
              </Button>
            </>
          ) : (
            <Button variant="primary" size="lg" icon={detectError ? RotateCw : ScanSearch} onClick={onAnalyze} disabled={reading}>
              {detectError ? 'Try again' : 'Check for damage'}
            </Button>
          )}
        </ActionBar>
      )}

      {samples.length > 0 && !detecting && (
        <div className="samples">
          <h3>{photo ? 'Or switch to a sample' : 'No photo handy? Try a sample'}</h3>
          <ul>
            {samples.map((sample) => (
              <li key={sample.id}>
                <button type="button" className="sample" aria-pressed={sampleId === sample.id} onClick={() => onSample(sample)}>
                  <img src={sample.dataUrl} alt="" />
                  <span>
                    <b>{sample.label}</b>
                    <span className="muted small">
                      {sample.mockDetections.length} damage {sample.mockDetections.length === 1 ? 'area' : 'areas'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

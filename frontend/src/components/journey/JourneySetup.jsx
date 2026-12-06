import { useEffect, useRef, useState } from 'react';
import { Camera, MapPin } from 'lucide-react';
import { cameraSupport, listCameras, loadPrefs, openCamera, savePrefs, stopStream } from '../../journey/device.js';
import RoadObject, { Stud } from '../road/RoadObject';
import Button from '../ui/Button';
import { SelectField } from '../ui/Field';
import Blocked from './Blocked';

const CAMERA_PROBLEMS = {
  denied: ['Camera access is blocked', 'Allow the camera for this site in your browser or phone settings, then try again. Frames never leave the phone unless they are analysed for damage.'],
  none: ['No camera was found', 'RoadVision needs a camera that can see the road. Try on a phone.'],
  busy: ['The camera is in use', 'Close other apps that use the camera, then try again.'],
  insecure: ['The camera needs a secure connection (HTTPS)', 'Open this page through https:// (or localhost on this computer). The handover explains how to test on a phone.'],
  unsupported: ['This browser can’t open the camera', 'Try Chrome or Safari on a phone.'],
  failed: ['The camera could not start', 'Close and reopen the browser, then try again.'],
};

const GPS_PROBLEMS = {
  denied: ['Location access is blocked', 'Without your location a journey cannot place damage on the map. Allow location for this site in your settings, then try again.'],
  unavailable: ['Your location is unavailable', 'Check that location services are on, ideally outdoors, then try again.'],
  timeout: ['Finding your location took too long', 'Try again in the open air.'],
  unsupported: ['This browser can’t share your location', 'Try Chrome or Safari on a phone.'],
};

function checkLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ state: 'unsupported' });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ state: 'ok', accuracy: Math.round(p.coords.accuracy) }),
      (e) => resolve({ state: { 1: 'denied', 2: 'unavailable', 3: 'timeout' }[e.code] || 'unavailable' }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 }
    );
  });
}

/** Camera preview with a framing guide, location check, and a Start button. Hands the open camera stream to `onStart`. */
export default function JourneySetup({ onStart, starting, startError, resuming }) {
  const prefs = loadPrefs();
  const [camera, setCamera] = useState({ state: cameraSupport() === 'ok' ? 'asking' : cameraSupport() });
  const [cameras, setCameras] = useState([]);
  const [deviceId, setDeviceId] = useState(prefs.deviceId || '');
  const [gps, setGps] = useState({ state: 'checking' });
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const handedOff = useRef(false);

  async function turnOnCamera(id = deviceId) {
    stopStream(streamRef.current);
    streamRef.current = null;
    setCamera({ state: 'asking' });
    try {
      const stream = await openCamera(id || null);
      if (handedOff.current) return stopStream(stream);
      streamRef.current = stream;
      setCamera({ state: 'ok' });
      setCameras(await listCameras());
    } catch (error) {
      setCamera({ state: error.kind || 'failed' });
    }
  }

  async function runLocationCheck() {
    setGps({ state: 'checking' });
    setGps(await checkLocation());
  }

  useEffect(() => {
    if (cameraSupport() === 'ok') turnOnCamera();
    runLocationCheck();
    return () => {
      if (!handedOff.current) stopStream(streamRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (camera.state === 'ok' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [camera.state]);

  const cameraOk = camera.state === 'ok';
  const gpsOk = gps.state === 'ok';
  const gpsBlocked = ['denied', 'unsupported'].includes(gps.state);
  const ready = cameraOk && !gpsBlocked && gps.state !== 'checking';

  function start() {
    handedOff.current = true;
    savePrefs({ deviceId: streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId || deviceId });
    onStart(streamRef.current);
  }

  const cameraProblem = CAMERA_PROBLEMS[camera.state];
  const gpsProblem = GPS_PROBLEMS[gps.state];

  return (
    <section className="setup" aria-labelledby="setup-title">
      <ol className="setup-steps" aria-label="Setup steps">
        {[
          ['Camera', cameraOk ? 'done' : 'current'],
          ['Location', gpsOk ? 'done' : cameraOk ? 'current' : 'todo'],
          ['Ready', ready ? 'current' : 'todo'],
        ].map(([label, state]) => (
          <li key={label} className={`setup-step is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <Stud state={state} />
            <span>{label}</span>
            <span className="sr-only">{state === 'done' ? ' (done)' : ''}</span>
          </li>
        ))}
      </ol>

      <h1 id="setup-title">{resuming ? 'Resume your journey' : 'Start a journey'}</h1>

      <div className="setup-grid">
        <div className="setup-camera">
          {cameraOk ? (
            <div className="preview-frame">
              <video ref={videoRef} muted playsInline aria-label="Live camera preview" />
              <div className="framing" aria-hidden="true">
                <span className="framing-road" />
                <span className="framing-bonnet" />
              </div>
            </div>
          ) : cameraProblem ? (
            <Blocked title={cameraProblem[0]} onRetry={cameraSupport() === 'ok' ? () => turnOnCamera() : undefined}>
              {cameraProblem[1]}
            </Blocked>
          ) : (
            <div className="preview-frame is-waiting" role="status">
              <Camera size={32} aria-hidden="true" />
              <p>Waiting for camera permission…</p>
            </div>
          )}
          <p className="muted">Point the camera at the road ahead. Keep the bonnet out of frame.</p>
          {cameras.length > 1 && (
            <SelectField
              label="Camera"
              value={deviceId || streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId || ''}
              onChange={(e) => {
                setDeviceId(e.target.value);
                turnOnCamera(e.target.value);
              }}
            >
              {cameras.map((c, i) => (
                <option key={c.deviceId} value={c.deviceId}>
                  {c.label || `Camera ${i + 1}`}
                </option>
              ))}
            </SelectField>
          )}
        </div>

        <div className="setup-side">
          <div className="setup-check" role="status" aria-live="polite">
            <MapPin size={20} aria-hidden="true" />
            {gps.state === 'checking' && <p>Checking your location…</p>}
            {gpsOk && <p>Location is on. Accuracy about {gps.accuracy} m.</p>}
            {gpsProblem && (
              <div>
                <p>
                  <b>{gpsProblem[0]}.</b> {gpsProblem[1]}
                </p>
                <Button onClick={runLocationCheck}>Check again</Button>
              </div>
            )}
          </div>

          {startError && (
            <p className="form-error" role="alert">
              {startError}
            </p>
          )}

          <div className="setup-start">
            <RoadObject name="cone-row" size="sm" className="setup-taper" />
            <Button variant="primary" size="lg" className="btn-start" disabled={!ready || starting} loading={starting} onClick={start}>
              {resuming ? 'Resume journey' : 'Start journey'}
            </Button>
          </div>
          <p className="muted small">Park first. Once you press start there is nothing else to tap while you drive.</p>
        </div>
      </div>
    </section>
  );
}

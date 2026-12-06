import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import DoneStep from '../components/report/DoneStep';
import LocationStep from '../components/report/LocationStep';
import PhotoStep from '../components/report/PhotoStep';
import ResultStep from '../components/report/ResultStep';
import StepProgress from '../components/report/StepProgress';
import Button from '../components/ui/Button';
import { SAMPLE_ROAD_IMAGES } from '../data/mockData';
import { checkPhotoFile, MAX_PHOTO_PIXELS, measureImage, readAsDataUrl } from '../lib/photo';
import { checkDuplicateLocation, fetchConfig, isMockMode, runDetection, submitAutoReport } from '../services/api';

const DEFAULT_LOCATION = { latitude: 12.9716, longitude: 77.5946, source: 'default' };
const IDLE_GPS = { state: 'idle' };
// A fix this rough is not good enough to save without the person looking at the pin.
const AUTO_SAVE_MAX_ACCURACY_M = 100;

const coordText = (location) => ({ lat: String(location.latitude), lng: String(location.longitude) });

function coordError(text, limit) {
  const value = Number(text);
  if (text.trim() === '' || !Number.isFinite(value)) return 'Enter a number.';
  if (Math.abs(value) > limit) return `Use a value from -${limit} to ${limit}.`;
  return '';
}

const GPS_ERRORS = {
  1: ['Location access is off', 'Allow it in your browser settings, or tap the map to place the pin.'],
  2: ['Your location is unavailable', 'Tap the map or type the coordinates instead.'],
  3: ['Finding your location took too long', 'Try again in the open, or tap the map.'],
};

const GPS_OPTIONS = { enableHighAccuracy: true, timeout: 8000 };

function currentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) reject(Object.assign(new Error('unsupported'), { code: 2 }));
    else navigator.geolocation.getCurrentPosition(resolve, reject, GPS_OPTIONS);
  });
}

export default function ReportFlowPage() {
  const mock = isMockMode();
  const [step, setStep] = useState(1);
  const [config, setConfig] = useState(null);

  const [photo, setPhoto] = useState(null);
  const [fromCamera, setFromCamera] = useState(false);
  const [sampleId, setSampleId] = useState(null);
  const [reading, setReading] = useState(false);
  const [photoError, setPhotoError] = useState(null);

  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState(null);
  const [result, setResult] = useState(null);
  const [rawDetections, setRawDetections] = useState([]);
  const [highlightedId, setHighlightedId] = useState(null);
  // idle | locating | saving | needs-location
  const [phase, setPhase] = useState('idle');

  const [location, setLocation] = useState(DEFAULT_LOCATION);
  const [coordInput, setCoordInput] = useState(() => coordText(DEFAULT_LOCATION));
  const [gps, setGps] = useState(IDLE_GPS);
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [duplicate, setDuplicate] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [notSaved, setNotSaved] = useState(null);
  const [submitted, setSubmitted] = useState(null);

  // Request counters: a response is applied only if nothing newer has started since.
  const photoRequest = useRef(0);
  const detectRequest = useRef(0);
  const gpsRequest = useRef(0);
  const autoRun = useRef(0);
  const detectLock = useRef(false);
  const submitLock = useRef(false);
  const headingRef = useRef(null);
  const shownStep = useRef(step);

  const threshold = config?.photo_min_confidence ?? null;
  // The save level comes from the server, so the screen always matches what will really happen.
  const detections = useMemo(
    () => rawDetections.map((d) => ({ ...d, muted: threshold != null && (d.confidence || 0) < threshold })),
    [rawDetections, threshold]
  );
  const counted = detections.filter((d) => !d.muted);

  useEffect(() => {
    let active = true;
    fetchConfig().then((value) => active && setConfig(value));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (step !== 3) return undefined;
    let active = true;
    const codes = counted.map((d) => d.class_code);
    setDuplicate(null);
    const timer = setTimeout(() => {
      checkDuplicateLocation(location.latitude, location.longitude, codes)
        .then((match) => active && setDuplicate(match))
        .catch(() => active && setDuplicate(null));
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [step, location.latitude, location.longitude, detections]); // eslint-disable-line react-hooks/exhaustive-deps

  function movePin(next) {
    setLocation(next);
    setCoordInput(coordText(next));
  }

  function clearResults() {
    autoRun.current += 1;
    setResult(null);
    setRawDetections([]);
    setHighlightedId(null);
    setPhase('idle');
    setDetectError(null);
    setSubmitError(null);
    setNotSaved(null);
    setDuplicate(null);
  }

  // A sample brings its own pin and street name; neither may leak into a real photo.
  function dropSampleLocation() {
    if (!sampleId) return;
    const suggested = SAMPLE_ROAD_IMAGES.find((s) => s.id === sampleId)?.suggestedLocation.address;
    setAddress((current) => (current === suggested ? '' : current));
    if (location.source === 'sample') movePin(DEFAULT_LOCATION);
  }

  async function chooseFile(file, { camera = false } = {}) {
    if (!file || detectLock.current) return;
    const problem = checkPhotoFile(file);
    if (problem) {
      setPhotoError(problem);
      return;
    }
    const request = ++photoRequest.current;
    setReading(true);
    setPhotoError(null);
    try {
      const url = await readAsDataUrl(file);
      const size = await measureImage(url);
      if (request !== photoRequest.current) return;
      if (size.width * size.height > MAX_PHOTO_PIXELS) {
        setPhotoError({
          title: 'That photo has too many pixels',
          message: `It is ${Math.round((size.width * size.height) / 1e6)} megapixels and the limit is 24. Use a lower camera resolution.`,
        });
        return;
      }
      clearResults();
      dropSampleLocation();
      setSampleId(null);
      setFromCamera(camera);
      setPhoto({ file, url, name: file.name || 'Road photo', size: file.size, ...size });
    } catch {
      if (request === photoRequest.current) {
        setPhotoError({ title: "That photo couldn't be opened", message: 'The file may be damaged. Choose another one.' });
      }
    } finally {
      if (request === photoRequest.current) setReading(false);
    }
  }

  function chooseSample(sample) {
    photoRequest.current += 1;
    setReading(false);
    setPhotoError(null);
    clearResults();
    setSampleId(sample.id);
    setFromCamera(false);
    setPhoto({ file: { name: sample.fileName, type: 'image/svg+xml' }, url: sample.dataUrl, name: sample.fileName, label: sample.label });
    gpsRequest.current += 1;
    setGps(IDLE_GPS);
    movePin({ latitude: sample.suggestedLocation.latitude, longitude: sample.suggestedLocation.longitude, source: 'sample' });
    setAddress(sample.suggestedLocation.address);
  }

  function removePhoto() {
    photoRequest.current += 1;
    setReading(false);
    setPhoto(null);
    setPhotoError(null);
    clearResults();
    dropSampleLocation();
    setSampleId(null);
    setStep(1);
  }

  async function analyze() {
    if (!photo || detectLock.current) return;
    detectLock.current = true;
    const request = ++detectRequest.current;
    setDetecting(true);
    setDetectError(null);
    try {
      const response = await runDetection(photo.file, sampleId);
      if (request !== detectRequest.current) return;
      setResult(response);
      setRawDetections(response.detections || []);
      setSubmitError(null);
      setNotSaved(null);
      setPhase('idle');
      setStep(2);
      finishAutomatically(response);
    } catch (error) {
      if (request === detectRequest.current) setDetectError(error);
    } finally {
      if (request === detectRequest.current) {
        detectLock.current = false;
        setDetecting(false);
      }
    }
  }

  // Also used on unmount, so a late response can't touch a screen the user has left.
  function cancelAnalyze() {
    detectRequest.current += 1;
    detectLock.current = false;
    setDetecting(false);
  }

  /**
   * When the model is confident and the place is known for sure (the photo's own location data, a sample, or a photo
   * just taken with the phone's GPS), the report is saved without another tap. Otherwise the person sets the pin.
   */
  async function finishAutomatically(response) {
    const run = ++autoRun.current;
    const level = threshold;
    const found = (response.detections || []).filter((d) => level == null || (d.confidence || 0) >= level);
    if (!found.length) return;

    let place = null;
    if (response.exif_location) {
      place = { latitude: response.exif_location.latitude, longitude: response.exif_location.longitude, source: 'photo' };
    } else if (sampleId && location.source === 'sample') {
      place = location;
    } else if (fromCamera) {
      setPhase('locating');
      try {
        const position = await currentPosition();
        if (run !== autoRun.current) return;
        if (position.coords.accuracy <= AUTO_SAVE_MAX_ACCURACY_M) {
          place = {
            latitude: Number(position.coords.latitude.toFixed(6)),
            longitude: Number(position.coords.longitude.toFixed(6)),
            source: 'gps',
            accuracy: Math.round(position.coords.accuracy),
          };
        }
      } catch (error) {
        if (run !== autoRun.current) return;
        const [title, message] = GPS_ERRORS[error.code] || GPS_ERRORS[2];
        setGps({ state: 'error', title, message });
      }
    }
    if (run !== autoRun.current) return;
    if (!place) {
      setPhase('needs-location');
      return;
    }
    movePin(place);
    await save(place, run, { detectionId: response.detection_id, detections: found });
  }

  // `fresh` carries the just-received analysis, which React state does not hold yet when saving starts automatically.
  async function save(place = location, run = autoRun.current, fresh = null) {
    if (submitLock.current) return;
    submitLock.current = true;
    gpsRequest.current += 1;
    setGps((current) => (current.state === 'error' ? current : IDLE_GPS));
    setSubmitting(true);
    setPhase('saving');
    setSubmitError(null);
    try {
      const outcome = await submitAutoReport(
        {
          detection_id: fresh?.detectionId ?? result?.detection_id ?? undefined,
          latitude: Number(place.latitude),
          longitude: Number(place.longitude),
          address_label: address.trim(),
          notes: notes.trim(),
          timestamp: new Date().toISOString(),
        },
        { detections: fresh?.detections ?? (counted.length ? counted : rawDetections), imageUrl: photo.url }
      );
      if (run !== autoRun.current) return;
      if (outcome.saved) {
        setSubmitted(outcome.report);
        setStep(4);
      } else {
        setNotSaved(outcome);
        setStep(2);
      }
      setPhase('idle');
    } catch (error) {
      if (run !== autoRun.current) return;
      setSubmitError(error);
      setStep(3);
      setPhase('idle');
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  function locate() {
    if (!navigator.geolocation) {
      setGps({ state: 'error', title: "This browser can't share your location", message: 'Tap the map to drop the pin.' });
      return;
    }
    const request = ++gpsRequest.current;
    setGps({ state: 'locating' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (request !== gpsRequest.current) return;
        movePin({
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
          source: 'gps',
          accuracy: Math.round(position.coords.accuracy),
        });
        setGps(IDLE_GPS);
      },
      (error) => {
        if (request !== gpsRequest.current) return;
        const [title, message] = GPS_ERRORS[error.code] || GPS_ERRORS[2];
        setGps({ state: 'error', title, message });
      },
      GPS_OPTIONS
    );
  }

  function placePin(latitude, longitude) {
    gpsRequest.current += 1;
    setGps(IDLE_GPS);
    movePin({ latitude, longitude, source: 'map' });
  }

  function typeCoord(key, text) {
    gpsRequest.current += 1;
    setGps(IDLE_GPS);
    const next = { ...coordInput, [key]: text };
    setCoordInput(next);
    if (!coordError(next.lat, 90) && !coordError(next.lng, 180)) {
      setLocation({ latitude: Number(next.lat), longitude: Number(next.lng), source: 'typed' });
    }
  }

  const coords = { ...coordInput, latError: coordError(coordInput.lat, 90), lngError: coordError(coordInput.lng, 180) };

  function restart() {
    cancelAnalyze();
    gpsRequest.current += 1;
    setSampleId(null);
    setPhoto(null);
    setFromCamera(false);
    setPhotoError(null);
    clearResults();
    movePin(DEFAULT_LOCATION);
    setGps(IDLE_GPS);
    setAddress('');
    setNotes('');
    setSubmitted(null);
    setStep(1);
  }

  useEffect(
    () => () => {
      photoRequest.current += 1;
      detectRequest.current += 1;
      detectLock.current = false;
      gpsRequest.current += 1;
      autoRun.current += 1;
    },
    []
  );

  return (
    <div className="page report-page">
      <div className="page-head report-head">
        <h1>Report damage</h1>
        {(step === 2 || step === 3) && (
          <Button variant="quiet" icon={RotateCcw} onClick={restart} disabled={submitting}>
            Start over
          </Button>
        )}
      </div>
      <StepProgress step={step} />

      {step === 1 && (
        <PhotoStep
          headingRef={headingRef}
          photo={photo}
          reading={reading}
          photoError={photoError}
          detecting={detecting}
          detectError={detectError}
          // Samples are answered by the built-in sample responses; the live service can't read them.
          samples={mock ? SAMPLE_ROAD_IMAGES : []}
          sampleId={sampleId}
          onFile={chooseFile}
          onSample={chooseSample}
          onRemove={removePhoto}
          onAnalyze={analyze}
          onCancel={cancelAnalyze}
        />
      )}

      {step === 2 && (
        <ResultStep
          headingRef={headingRef}
          photo={photo}
          result={result}
          detections={notSaved ? rawDetections.map((d) => ({ ...d, muted: true })) : detections}
          threshold={notSaved?.min_confidence ?? threshold}
          phase={notSaved ? 'idle' : phase}
          highlightedId={highlightedId}
          onHighlight={setHighlightedId}
          onNext={() => setStep(3)}
          onNewPhoto={removePhoto}
        />
      )}

      {step === 3 && (
        <LocationStep
          headingRef={headingRef}
          photo={photo}
          location={location}
          coords={coords}
          onCoordInput={typeCoord}
          onPin={placePin}
          gps={gps}
          onLocate={locate}
          address={address}
          onAddress={setAddress}
          notes={notes}
          onNotes={setNotes}
          duplicate={duplicate}
          savedDetections={counted}
          submitting={submitting}
          submitError={submitError}
          onSubmit={() => save()}
          onBack={() => setStep(2)}
          onRestart={() => {
            clearResults();
            setStep(1);
          }}
        />
      )}

      {step === 4 && submitted && <DoneStep headingRef={headingRef} report={submitted} mock={mock} onRestart={restart} />}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CloudOff } from 'lucide-react';
import EndHoldButton from '../components/journey/EndHoldButton';
import JourneyRecording from '../components/journey/JourneyRecording';
import JourneySetup from '../components/journey/JourneySetup';
import LiveOnly from '../components/journey/LiveOnly';
import SafetyNotice from '../components/journey/SafetyNotice';
import UploadCones from '../components/journey/UploadCones';
import Button from '../components/ui/Button';
import { Alert } from '../components/ui/Feedback';
import { loadPrefs, savePrefs } from '../journey/device.js';
import { endJourney, finishQueuedJourney, getSession, loadSavedJourney, resumeJourney, startJourney } from '../journey/session.js';
import { isMockMode } from '../services/api';

/** Subscribe to the recorder of the journey in progress. */
function useSnapshot(session) {
  const [snap, setSnap] = useState(() => session?.recorder.snapshot() ?? null);
  useEffect(() => {
    if (!session) return undefined;
    return session.recorder.subscribe(setSnap);
  }, [session]);
  return snap;
}

export default function JourneyPage() {
  const mock = isMockMode();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [session, setSession] = useState(() => getSession());
  const [phase, setPhase] = useState(() => (getSession() ? 'recording' : 'loading'));
  const [saved, setSaved] = useState(null);
  const [noticeSeen, setNoticeSeen] = useState(() => Boolean(loadPrefs().noticeSeen));
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);
  const snap = useSnapshot(session);
  const ending = useRef(false);

  // While recording or finishing, the app chrome is hidden: this screen has one job.
  useEffect(() => {
    const live = phase === 'recording' || phase === 'finishing';
    document.body.classList.toggle('journey-live', live);
    return () => document.body.classList.remove('journey-live');
  }, [phase]);

  useEffect(() => {
    if (mock || getSession()) return undefined;
    let active = true;
    loadSavedJourney().then((s) => {
      if (!active) return;
      setSaved(s && s.status === 'recording' ? s : null);
      setPhase('setup');
    });
    return () => {
      active = false;
    };
  }, [mock]);

  const begin = useCallback(
    async (stream) => {
      setStarting(true);
      setStartError(null);
      try {
        const s = saved ? await resumeJourney(saved, stream) : await startJourney(stream);
        setSession(s);
        setPhase('recording');
      } catch {
        setStartError('The journey could not start on this device. Check storage space and try again.');
      } finally {
        setStarting(false);
      }
    },
    [saved]
  );

  async function finish() {
    if (ending.current) return;
    ending.current = true;
    setPhase('finishing');
    let summary = null;
    try {
      summary = await endJourney();
    } catch {
      summary = null; // everything stays on the phone: show the "saved on your phone" screen and finish later
    }
    ending.current = false;
    if (summary) {
      const q = session.recorder.snapshot().queue;
      navigate(`/journeys/${summary.id}`, { replace: true, state: { justFinished: true, dropped: q.dropped, evicted: q.evicted } });
    } else {
      setPhase('queued');
    }
  }

  if (mock) return <LiveOnly />;
  if (phase === 'loading') return <div className="page" aria-busy="true" />;

  if (phase === 'recording' && snap) return <JourneyRecording snap={snap} session={session} onEnd={finish} />;

  if ((phase === 'finishing' || phase === 'queued') && snap) {
    const total = Math.max(snap.uploadTotal, snap.queue.pending + snap.queue.inflight);
    const left = snap.queue.pending + snap.queue.inflight;
    const done = Math.max(0, total - left);
    return (
      <section className="page uploading" aria-live="polite">
        {phase === 'finishing' ? (
          <>
            <h1>Uploading {done} of {total} frames</h1>
            <UploadCones done={done} total={total} />
            <p className="muted">{snap.online ? 'Analysing your road frames. This can take a minute.' : 'You are offline. Frames are saved on your phone and will upload when you reconnect.'}</p>
          </>
        ) : (
          <>
            <h1>Saved on your phone</h1>
            <Alert tone="info" title="Your journey will finish uploading later">
              <CloudOff size={16} aria-hidden="true" /> {left} frame{left === 1 ? '' : 's'} are waiting for a connection. Keep this tab open, or come back to RoadVision when you are online and it will finish by itself.
            </Alert>
            <UploadCones done={done} total={total} />
            <Button to="/journeys">My journeys</Button>
          </>
        )}
      </section>
    );
  }

  return (
    <div className="page journey-setup">
      <SafetyNotice
        expanded={!noticeSeen || Boolean(params.get('notice'))}
        onAccept={() => {
          savePrefs({ noticeSeen: true });
          setNoticeSeen(true);
        }}
      />
      {noticeSeen || params.get('resume') ? (
        <JourneySetup onStart={begin} starting={starting} startError={startError} resuming={Boolean(saved)} />
      ) : (
        <p className="muted">Read the notice above to continue.</p>
      )}
      {saved && (
        <p className="muted small">
          Or <button type="button" className="inline-link" onClick={() => finishQueuedJourney({ ...saved, status: 'queued' }, (s) => navigate(`/journeys/${s.id}`))}>finish this journey without resuming</button> and upload what was recorded.
        </p>
      )}
    </div>
  );
}

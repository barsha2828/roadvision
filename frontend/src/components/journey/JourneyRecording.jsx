import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { formatDistance, formatDuration, formatGap } from '../../journey/format.js';
import RoadObject from '../road/RoadObject';
import EndHoldButton from './EndHoldButton';

const GPS_TEXT = { searching: 'Finding GPS…', good: 'GPS good', poor: 'GPS weak', lost: 'GPS lost' };

/**
 * The in-journey screen. Safety-critical: large text, one control, no menus, dialogs or scrolling. Everything shown
 * comes from the recorder's real state.
 */
export default function JourneyRecording({ snap, session, onEnd }) {
  const [now, setNow] = useState(Date.now());
  // Hidden by default: a moving picture has no place in the driver's view. The setup screen already showed it while parked.
  const [showPreview, setShowPreview] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (showPreview) session?.attachPreview(videoRef.current);
  }, [session, showPreview]);

  const elapsed = now - snap.startedAt;
  const analysing = snap.queue.pending + snap.queue.inflight;
  const gapRecent = snap.lastGap && now - snap.lastGap.to < 45000;
  const moving = snap.speed > 0.8;
  // The centre line scrolls at a rate set by the real GPS speed: 0 stands still.
  const lineDuration = moving ? `${Math.max(0.25, 18 / Math.max(snap.speed, 1))}s` : '0s';
  const offline = !snap.online;

  return (
    <section className="live" aria-label="Journey in progress">
      <div className="hazard-stripe" aria-hidden="true" />
      <div className="live-road" aria-hidden="true">
        <span className={`live-line ${moving ? 'is-moving' : ''}`} style={{ '--line-dur': lineDuration }} />
      </div>

      <div className="live-top">
        <span className="live-rec">
          <RoadObject name="beacon" size="md" live />
          <span>Recording</span>
        </span>
        <button type="button" className="preview-toggle" onClick={() => setShowPreview((v) => !v)} aria-pressed={!showPreview}>
          {showPreview ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
          <span>{showPreview ? 'Hide preview' : 'Show preview'}</span>
        </button>
      </div>

      <div className="live-body">
        <p className="live-time" aria-label={`Elapsed ${formatDuration(elapsed)}`}>
          {formatDuration(elapsed, { short: true })}
        </p>
        <p className="live-dist">{formatDistance(snap.distanceM)}</p>

        <dl className="live-stats">
          <div>
            <dt>Damage found</dt>
            <dd>
              <span aria-live="polite">{snap.damageCount}</span>
              {analysing > 0 && <small> · analysing {analysing}</small>}
            </dd>
          </div>
          <div>
            <dt>GPS</dt>
            <dd className={snap.gps === 'good' ? '' : 'is-warn'}>{GPS_TEXT[snap.gps]}</dd>
          </div>
          <div>
            <dt>Connection</dt>
            <dd className={offline ? 'is-warn' : ''}>{offline ? `Offline · ${analysing} saved on phone` : 'Online'}</dd>
          </div>
        </dl>

        {gapRecent && (
          <p className="live-note" role="status">
            Recording paused for {formatGap(snap.lastGap.to - snap.lastGap.from)}. Keep this screen open and awake to record continuously.
          </p>
        )}
        {snap.error?.kind === 'storage-full' && (
          <p className="live-note" role="alert">
            Phone storage is full. Frames can’t be saved until space is freed.
          </p>
        )}
        {snap.error?.kind === 'journey-rejected' && (
          <p className="live-note" role="alert">
            The server no longer accepts this journey. Frames stay on your phone.
          </p>
        )}
        {session?.gpsProblem && snap.gps !== 'good' && (
          <p className="live-note" role="alert">
            {session.gpsProblem === 'denied' ? 'Location access was turned off. Frames are saved without a position.' : 'Your location is unavailable right now.'}
          </p>
        )}
      </div>

      {showPreview && (
        <div className="live-preview">
          <video ref={videoRef} muted playsInline aria-hidden="true" tabIndex={-1} />
        </div>
      )}

      <EndHoldButton onEnd={onEnd} />
    </section>
  );
}

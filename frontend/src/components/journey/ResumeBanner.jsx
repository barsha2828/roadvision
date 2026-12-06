import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { finishQueuedJourney, hasSession, loadSavedJourney } from '../../journey/session.js';
import { isMockMode } from '../../services/api';
import RoadObject from '../road/RoadObject';
import Button from '../ui/Button';
import { formatDistance } from '../../journey/format.js';

/**
 * Shows an unfinished journey found on this device: "Resume your journey" for one that was recording, or a note while
 * a journey that was ended offline finishes uploading in the background.
 */
export default function ResumeBanner() {
  const [saved, setSaved] = useState(null);
  const [finished, setFinished] = useState(null);

  useEffect(() => {
    if (isMockMode() || hasSession()) return undefined;
    let active = true;
    loadSavedJourney().then((s) => active && setSaved(s));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (saved && saved.status !== 'recording') {
      finishQueuedJourney(saved, (summary) => {
        setFinished(summary);
        setSaved(null);
      });
      const retry = () => finishQueuedJourney(saved, (summary) => (setFinished(summary), setSaved(null)));
      window.addEventListener('online', retry);
      return () => window.removeEventListener('online', retry);
    }
    return undefined;
  }, [saved]);

  if (finished) {
    return (
      <div className="banner" role="status">
        <RoadObject name="cone" size="md" />
        <p>
          Your journey finished uploading. <Link to={`/journeys/${finished.id}`}>See the summary</Link>
        </p>
      </div>
    );
  }
  if (!saved) return null;
  return (
    <div className="banner" role="status">
      <RoadObject name="cone-beacon" size="md" />
      {saved.status === 'recording' ? (
        <>
          <p>
            <b>You have an unfinished journey</b> ({formatDistance(saved.distanceM)} recorded). The page was closed or reloaded while recording.
          </p>
          <Button variant="primary" to="/journey?resume=1">
            Resume your journey
          </Button>
        </>
      ) : (
        <p>
          <b>A finished journey is waiting to upload.</b> It will finish by itself when you are online. Keep this tab open.
        </p>
      )}
    </div>
  );
}

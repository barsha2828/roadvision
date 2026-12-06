import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Trash2 } from 'lucide-react';
import HazardMap from '../components/HazardMap';
import DeleteJourneyDialog from '../components/journey/DeleteJourneyDialog';
import JourneyFacts from '../components/journey/JourneyFacts';
import RouteStrip from '../components/journey/RouteStrip';
import Scrubber from '../components/journey/Scrubber';
import RoadObject from '../components/road/RoadObject';
import ReportRow from '../components/ReportRow';
import Button from '../components/ui/Button';
import { Alert, EmptyState, ErrorState, SkeletonRows } from '../components/ui/Feedback';
import { useJourney } from '../hooks/useJourneys';
import { describeLoadError } from '../lib/errors';
import { formatDistance } from '../journey/format.js';
import { pointAtFraction, prepareTrack } from '../lib/journeys';
import { primaryDamageCode } from '../lib/reports';
import { isMockMode } from '../services/api';
import LiveOnly from '../components/journey/LiveOnly';

export default function JourneyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const mock = isMockMode();
  const { journey, loading, error, reload } = useJourney(mock ? null : id);
  const [scrub, setScrub] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const track = useMemo(() => prepareTrack(journey?.track), [journey]);
  const findings = useMemo(
    () => (journey?.reports || []).map((r) => ({ id: r.id, lat: r.latitude, lng: r.longitude, class_code: primaryDamageCode(r) })),
    [journey]
  );
  const scrubPoint = pointAtFraction(track.clean, scrub);

  if (mock) return <LiveOnly />;

  if (loading) return <div className="page"><SkeletonRows rows={3} label="Loading journey" /></div>;
  if (error) {
    const missing = error.status === 404;
    return (
      <div className="page">
        {missing ? (
          <div className="state">
            <RoadObject name="sign-detour" size="lg" />
            <h2 className="state-title">That journey isn’t here</h2>
            <p className="muted">It may have been deleted, or it belongs to another device. Journeys are private to the device that recorded them.</p>
            <Button to="/journeys" variant="primary">
              See your journeys
            </Button>
          </div>
        ) : (
          <ErrorState {...describeLoadError(error)} onRetry={reload} />
        )}
      </div>
    );
  }
  if (!journey) return null;

  const lost = (state?.dropped || 0) + (state?.evicted || 0);
  const hasRoute = track.latlngs.length > 1;

  return (
    <div className="page journey-detail">
      <div className="page-head">
        <h1>{state?.justFinished ? 'Journey complete' : 'Journey'}</h1>
        <div className="head-actions">
          <Button to="/journeys" icon={ArrowLeft} variant="quiet">
            All journeys
          </Button>
        </div>
      </div>

      {lost > 0 && (
        <Alert tone="warn" title={`${lost} frame${lost > 1 ? 's' : ''} could not be analysed`}>
          They were dropped on the phone (storage was full or the server refused them), so damage in those frames may be missing from this summary.
        </Alert>
      )}
      {state?.pending > 0 && (
        <Alert tone="info" title="Some frames are still uploading">
          This summary will update when they finish. Keep this page or the app open.
        </Alert>
      )}

      <JourneyFacts journey={journey} />

      {journey.findings === 0 && (
        <p className="no-damage">
          <RoadObject name="sign-info" size="md" />
          <span>No road damage found on this journey.</span>
        </p>
      )}

      {hasRoute ? (
        <>
          <div className="detail-map">
            <HazardMap
              reports={journey.reports}
              journeys={[
                {
                  id: journey.id,
                  selected: true,
                  latlngs: track.latlngs,
                  startLabel: '0',
                  endLabel: (journey.distance_m / 1000).toFixed(1),
                },
              ]}
              scrubAt={scrubPoint ? [scrubPoint.lat, scrubPoint.lng] : null}
              onSelectReport={(rid) => navigate(`/map?report=${encodeURIComponent(rid)}`)}
              onSelectGroup={() => {}}
            />
          </div>
          <Scrubber value={scrub} onChange={setScrub} />
          <RouteStrip points={track.clean} findings={findings} />
        </>
      ) : (
        <Alert tone="info" title="No route was recorded">
          This journey has no usable GPS track, so there is no route to draw.
        </Alert>
      )}

      {journey.reports.length > 0 && (
        <section aria-labelledby="found">
          <h2 id="found">Damage found ({journey.reports.length})</h2>
          <ul className="found-list">
            {journey.reports.map((report) => (
              <li key={report.id}>
                <ReportRow report={report} selected={false} onSelect={() => navigate(`/map?report=${encodeURIComponent(report.id)}`)} />
              </li>
            ))}
          </ul>
          <Button to={`/map?journey=${journey.id}`} icon={MapPin}>
            See on the hazard map
          </Button>
        </section>
      )}
      {journey.findings === 0 && journey.reports.length === 0 && null}

      <section className="privacy-note muted small">
        <p>
          This route is private to you. Other people can only see where damage was found, never the route. Distance {formatDistance(journey.distance_m)}.
        </p>
        <Button variant="danger" icon={Trash2} onClick={() => setDeleting(true)}>
          Delete this journey
        </Button>
      </section>

      {deleting && <DeleteJourneyDialog journey={journey} onClose={() => setDeleting(false)} onDeleted={() => navigate('/journeys', { replace: true })} />}
    </div>
  );
}

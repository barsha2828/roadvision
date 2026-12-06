import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import JourneyFacts from '../journey/JourneyFacts';
import RouteStrip from '../journey/RouteStrip';
import Scrubber from '../journey/Scrubber';
import Button from '../ui/Button';
import { Alert } from '../ui/Feedback';
import { primaryDamageCode } from '../../lib/reports';
import { Panel } from './MapDetail';

/** One of the person's journeys beside (or under) the map: facts, scrubber, route strip. Private to the owner. */
export default function JourneyPanel({ journey, track, scrub, onScrub, onClose, onSelectReport }) {
  const findings = useMemo(
    () => journey.reports.map((r) => ({ id: r.id, lat: r.latitude, lng: r.longitude, class_code: primaryDamageCode(r) })),
    [journey]
  );
  return (
    <Panel
      id={journey.id}
      title={new Date(journey.started_at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      onClose={onClose}
      footer={
        <Button block to={`/journeys/${journey.id}`} icon={ExternalLink}>
          Open journey summary
        </Button>
      }
    >
      <JourneyFacts journey={journey} />
      {track.latlngs.length > 1 ? (
        <>
          <Scrubber value={scrub} onChange={onScrub} />
          <RouteStrip points={track.clean} findings={findings} onSelect={(m) => onSelectReport(m.id)} />
        </>
      ) : (
        <Alert tone="info" title="No route was recorded" />
      )}
      <p className="muted small">Only you can see this route.</p>
    </Panel>
  );
}

import { Plus } from 'lucide-react';
import JourneyList from '../components/journey/JourneyList';
import LiveOnly from '../components/journey/LiveOnly';
import ResumeBanner from '../components/journey/ResumeBanner';
import Button from '../components/ui/Button';
import { useJourneyList } from '../hooks/useJourneys';
import { isMockMode } from '../services/api';

export default function JourneysPage() {
  const mock = isMockMode();
  const { journeys, loading, error, reload } = useJourneyList(!mock);
  if (mock) return <LiveOnly />;
  return (
    <div className="page journeys-page">
      <div className="page-head">
        <h1>My journeys</h1>
        <div className="head-actions">
          <Button to="/map?layer=journeys" variant="secondary">
            Show on map
          </Button>
          <Button to="/journey" variant="primary" icon={Plus}>
            Start journey
          </Button>
        </div>
      </div>
      <ResumeBanner />
      <p className="muted">Only you can see these routes. Others see just the damage points.</p>
      <JourneyList journeys={journeys} loading={loading} error={error} onRetry={reload} linkTo={(j) => `/journeys/${j.id}`} onDeleted={reload} />
    </div>
  );
}

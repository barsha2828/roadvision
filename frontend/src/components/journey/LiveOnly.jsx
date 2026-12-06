import RoadObject from '../road/RoadObject';
import Button from '../ui/Button';

/** Journeys need the real service: sample-data mode has no server that can analyse frames. */
export default function LiveOnly() {
  return (
    <div className="page">
      <div className="state blocked">
        <RoadObject name="sign-detour" size="lg" />
        <h2 className="state-title">Journeys need the live service</h2>
        <p className="muted">
          This copy of RoadVision is in sample-data mode, which has no server to analyse road frames, and showing made-up results would be misleading. Start the API and set <code>VITE_USE_MOCK_API=false</code> to record journeys.
        </p>
        <Button to="/report" variant="secondary">
          Report from a photo instead
        </Button>
      </div>
    </div>
  );
}

import { ShieldCheck } from 'lucide-react';
import RoadObject from '../road/RoadObject';
import Button from '../ui/Button';

/** The safety and privacy notice. Shown expanded the first time, then folded away but always reachable. */
export default function SafetyNotice({ expanded, onAccept }) {
  return (
    <details className="safety" open={expanded}>
      <summary>
        <ShieldCheck size={20} aria-hidden="true" />
        <span>Safety and privacy</span>
      </summary>
      <div className="safety-body">
        <RoadObject name="sign-info" size="lg" className="safety-sign" />
        <div>
          <h2>Before you drive</h2>
          <ul>
            <li>
              <b>Mount your phone</b> in a holder before you start the car. Never hold or touch it while the vehicle is moving.
            </li>
            <li>Start the journey while parked. There is nothing to tap once you are moving. If you need to stop it, pull over, or ask a passenger.</li>
            <li>Follow your local laws on phone use and mounts. You are responsible for driving safely.</li>
          </ul>
          <h2>Your data</h2>
          <ul>
            <li>
              <b>Only frames that show road damage are kept.</b> Every other photo is analysed and thrown away straight away.
            </li>
            <li>Your route is private to you and is never shown to anyone else. Other people can only see where damage was found.</li>
            <li>You can delete any journey, and its route, from the journey page at any time.</li>
            <li>Unfinished data is removed automatically after a while. The exact periods are set by whoever runs this service.</li>
          </ul>
          {onAccept && (
            <Button variant="primary" onClick={onAccept}>
              I understand
            </Button>
          )}
        </div>
      </div>
    </details>
  );
}

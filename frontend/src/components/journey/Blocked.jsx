import { RotateCw } from 'lucide-react';
import RoadObject from '../road/RoadObject';
import Button from '../ui/Button';

/** A state that blocks progress (permission denied and the like): a road-closed barricade, what happened, and what to do. */
export default function Blocked({ title, children, onRetry }) {
  return (
    <div className="state blocked" role="alert">
      <RoadObject name="barricade" size="lg" />
      <h2 className="state-title">{title}</h2>
      <p className="muted">{children}</p>
      {onRetry && (
        <Button icon={RotateCw} onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

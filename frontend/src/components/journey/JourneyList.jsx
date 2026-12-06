import { useMemo, useState } from 'react';
import { CalendarSearch, Route, Trash2 } from 'lucide-react';
import { formatDistance, formatDuration } from '../../journey/format.js';
import { plural } from '../../lib/format';
import { describeLoadError } from '../../lib/errors';
import RoadObject from '../road/RoadObject';
import Button from '../ui/Button';
import { EmptyState, ErrorState, SkeletonRows } from '../ui/Feedback';
import { SelectField, TextField } from '../ui/Field';
import DeleteJourneyDialog from './DeleteJourneyDialog';
import JourneyMini from './JourneyMini';

const dateOf = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const timeOf = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const localDay = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Searchable, filterable list of the person's journeys with real loading, empty and error states. */
export default function JourneyList({ journeys, loading, error, onRetry, selectedId, onSelect, onDeleted, linkTo }) {
  const [day, setDay] = useState('');
  const [damage, setDamage] = useState('ALL');
  const [deleting, setDeleting] = useState(null);

  const shown = useMemo(
    () =>
      journeys.filter((j) => (!day || localDay(j.started_at) === day) && (damage === 'ALL' || (damage === 'WITH' ? j.findings > 0 : j.findings === 0))),
    [journeys, day, damage]
  );
  const filtered = Boolean(day) || damage !== 'ALL';

  return (
    <div className="jlist">
      <div className="jlist-filters">
        <TextField label="Date" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        <SelectField label="Damage" value={damage} onChange={(e) => setDamage(e.target.value)}>
          <option value="ALL">All journeys</option>
          <option value="WITH">With damage found</option>
          <option value="NONE">No damage found</option>
        </SelectField>
      </div>

      {loading && <SkeletonRows rows={3} label="Loading journeys" />}
      {error && <ErrorState {...describeLoadError(error)} onRetry={onRetry} />}
      {!loading && !error && journeys.length === 0 && (
        <EmptyState icon={Route} title="No journeys yet" action={<Button variant="primary" to="/journey">Start a journey</Button>}>
          Record a drive and the road damage along it appears here, on a map only you can see.
        </EmptyState>
      )}
      {!loading && !error && journeys.length > 0 && shown.length === 0 && (
        <EmptyState
          icon={CalendarSearch}
          title="No journeys match"
          action={
            filtered && (
              <Button
                onClick={() => {
                  setDay('');
                  setDamage('ALL');
                }}
              >
                Clear filters
              </Button>
            )
          }
        >
          Try another date or filter.
        </EmptyState>
      )}

      <ul className="jlist-items">
        {shown.map((j) => (
          <li key={j.id} className={`jitem ${selectedId === j.id ? 'is-selected' : ''}`}>
            <Button
              variant="quiet"
              className="jitem-main"
              to={linkTo ? linkTo(j) : undefined}
              onClick={linkTo ? undefined : () => onSelect(j.id)}
              aria-current={selectedId === j.id ? 'true' : undefined}
              data-journey-id={j.id}
            >
              <JourneyMini points={j.route_preview} width={96} height={56} />
              <span className="jitem-text">
                <b>{dateOf(j.started_at)}</b>
                <span className="muted">
                  {timeOf(j.started_at)} · {formatDistance(j.distance_m)} · {formatDuration(j.duration_s * 1000)}
                </span>
                <span className="jitem-found">
                  <RoadObject name="cone" size="xs" />
                  {j.status === 'recording' ? 'In progress or not finished' : j.findings > 0 ? plural(j.findings, 'damage point') : 'No road damage found'}
                </span>
              </span>
            </Button>
            <Button variant="quiet" icon={Trash2} aria-label={`Delete journey from ${dateOf(j.started_at)}`} onClick={() => setDeleting(j)} />
          </li>
        ))}
      </ul>

      {deleting && (
        <DeleteJourneyDialog
          journey={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={(id) => {
            setDeleting(null);
            onDeleted?.(id);
          }}
        />
      )}
    </div>
  );
}

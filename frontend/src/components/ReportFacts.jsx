import { Clock, Copy, Hash, MapPin, Signpost, StickyNote } from 'lucide-react';
import { formatCoords, formatDateTime } from '../lib/format';

/** Time, place, id, notes and duplicate information of a saved report. */
export default function ReportFacts({ report }) {
  const facts = [
    // Headings shorten very long street names, so the full text is repeated here.
    report.address_label?.length > 80 && { icon: Signpost, label: 'Street or landmark', value: report.address_label },
    { icon: Clock, label: 'Reported', value: formatDateTime(report.created_at) },
    { icon: MapPin, label: 'Coordinates', value: formatCoords(report.latitude, report.longitude) },
    report.is_potential_duplicate && {
      icon: Copy,
      label: 'Possible duplicate',
      value: report.duplicate_of_id ? `of report ${report.duplicate_of_id}` : 'of a nearby report',
    },
    report.notes && { icon: StickyNote, label: 'Notes', value: report.notes },
    { icon: Hash, label: 'Report ID', value: report.id },
  ].filter(Boolean);

  return (
    <dl className="facts">
      {facts.map((fact) => (
        <div className="fact" key={fact.label}>
          <dt>
            <fact.icon size={20} aria-hidden="true" />
            {fact.label}
          </dt>
          <dd className="break">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

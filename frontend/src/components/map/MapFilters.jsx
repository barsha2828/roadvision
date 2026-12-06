import { DAMAGE_CLASS_LIST } from '../../constants/damageTypes';
import { CONFIDENCE_FLOORS, REPORT_SOURCES } from '../../lib/reports';
import { DamageMark } from '../ui/Damage';
import { SelectField, Switch } from '../ui/Field';

export default function MapFilters({ filters, onChange }) {
  return (
    <div className="map-filters">
      <fieldset>
        <legend className="field-label">Damage type</legend>
        <div className="chips">
          <button type="button" className="chip" aria-pressed={filters.classCode === 'ALL'} onClick={() => onChange({ classCode: 'ALL' })}>
            All
          </button>
          {DAMAGE_CLASS_LIST.map((item) => (
            <button key={item.code} type="button" className="chip" aria-pressed={filters.classCode === item.code} onClick={() => onChange({ classCode: item.code })}>
              <DamageMark code={item.code} size={18} />
              {item.shortName}
            </button>
          ))}
        </div>
      </fieldset>
      <SelectField label="Source" value={filters.source} onChange={(e) => onChange({ source: e.target.value })}>
        <option value="ALL">All sources</option>
        {REPORT_SOURCES.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </SelectField>
      <SelectField label="Model confidence" value={filters.minConfidence} onChange={(e) => onChange({ minConfidence: Number(e.target.value) })}>
        <option value={0}>Any confidence</option>
        {CONFIDENCE_FLOORS.map((value) => (
          <option key={value} value={value}>
            {value}% or higher
          </option>
        ))}
      </SelectField>
      <Switch label="Possible duplicates only" checked={filters.duplicatesOnly} onChange={(duplicatesOnly) => onChange({ duplicatesOnly })} />
    </div>
  );
}

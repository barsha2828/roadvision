import { useId } from 'react';

/** Moves a marker along the route. A plain range input, so it works with keyboard and screen readers. */
export default function Scrubber({ value, onChange, label = 'Position along the route' }) {
  const id = useId();
  return (
    <div className="scrubber">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min="0" max="1000" value={Math.round(value * 1000)} onChange={(e) => onChange(Number(e.target.value) / 1000)} aria-valuetext={`${Math.round(value * 100)} percent of the way`} />
    </div>
  );
}

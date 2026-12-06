import { useId } from 'react';

/**
 * The RoadVision road-object kit: original flat SVG objects in one style (solid fills, rounded corners, no outlines,
 * one asphalt/white/amber/orange palette from road.css). No dependency.
 *
 *   <RoadObject name="cone" size="md" />                       decorative: hidden from assistive technology
 *   <RoadObject name="sign-warning" label="Possible damage" />  informative: announced with its label
 *
 * Size tokens set the HEIGHT; width follows the object's own proportions.
 */
export const ROAD_SIZES = { xs: 16, sm: 24, md: 40, lg: 64, xl: 96 };

// Cone geometry (viewBox 0 0 40 48): body, two white reflective bands, base plate.
function ConeShapes({ dy = 0 }) {
  return (
    <g transform={`translate(0 ${dy})`}>
      <polygon className="ro-cone" points="20,3 31,40 9,40" />
      <polygon className="ro-white" points="16.1,16 23.9,16 25.95,23 14.05,23" />
      <polygon className="ro-white" points="12.57,28 27.43,28 28.9,33 11.1,33" />
      <rect className="ro-cone-base" x="5" y="39" width="30" height="6" rx="2" />
    </g>
  );
}

function MiniCone({ x, y, k = 0.6 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <ConeShapes />
    </g>
  );
}

function Stripes({ x, y, w, h, color = 'ro-cone', id }) {
  // Diagonal hazard stripes clipped to a rounded board.
  const step = 12;
  const bars = [];
  for (let i = -h; i < w + h; i += step * 2) bars.push(`${x + i},${y + h} ${x + i + step},${y + h} ${x + i + step + h},${y} ${x + i + h},${y}`);
  return (
    <g>
      <clipPath id={id}>
        <rect x={x} y={y} width={w} height={h} rx="2" />
      </clipPath>
      <rect className="ro-white" x={x} y={y} width={w} height={h} rx="2" />
      <g clipPath={`url(#${id})`}>
        {bars.map((p) => (
          <polygon key={p} className={color} points={p} />
        ))}
      </g>
    </g>
  );
}

const OBJECTS = {
  cone: { box: [40, 48], draw: () => <ConeShapes /> },

  'cone-tipped': {
    box: [60, 40],
    draw: () => (
      <g transform="translate(44 28) rotate(-84) scale(0.8) translate(-20 -42)">
        <ConeShapes />
      </g>
    ),
  },

  'cone-beacon': {
    box: [40, 58],
    draw: ({ live }) => (
      <g>
        <circle className={`ro-halo ${live ? 'is-live' : ''}`} cx="20" cy="7" r="7" />
        <circle className="ro-amber" cx="20" cy="7" r="4.5" />
        <ConeShapes dy={10} />
      </g>
    ),
  },

  'cone-row': {
    box: [132, 40],
    draw: () => (
      <g>
        {[0, 1, 2, 3, 4].map((i) => (
          <MiniCone key={i} x={4 + i * 26} y={2 + i * 2} k={0.75 - i * 0.04} />
        ))}
      </g>
    ),
  },

  'barrier-striped': {
    box: [104, 44],
    draw: (_, id) => (
      <g>
        <rect className="ro-ink" x="12" y="18" width="6" height="22" rx="2" />
        <rect className="ro-ink" x="86" y="18" width="6" height="22" rx="2" />
        <Stripes x={4} y={4} w={96} h={16} id={id} />
        <rect className="ro-amber" x="4" y="4" width="6" height="16" rx="2" />
      </g>
    ),
  },

  barricade: {
    box: [96, 52],
    draw: (_, id) => (
      <g>
        <path className="ro-ink-line" d="M16 14 L10 48 M80 14 L86 48" />
        <Stripes x={4} y={6} w={88} h={11} id={`${id}a`} />
        <Stripes x={4} y={22} w={88} h={11} id={`${id}b`} />
      </g>
    ),
  },

  delineator: {
    box: [16, 48],
    draw: () => (
      <g>
        <rect className="ro-ink" x="3.5" y="0.5" width="9" height="47" rx="3" />
        <rect className="ro-white" x="5" y="2" width="6" height="44" rx="2" />
        <rect className="ro-ink" x="5" y="30" width="6" height="6" />
        <rect className="ro-amber" x="4" y="6" width="8" height="12" rx="2" />
      </g>
    ),
  },

  'km-plate': {
    box: [60, 40],
    draw: ({ text = '' }) => (
      <g>
        <rect className="ro-ink" x="2" y="2" width="56" height="36" rx="7" />
        <rect className="ro-white" x="5" y="5" width="50" height="30" rx="5" />
        <text className="ro-text" x="30" y="26" textAnchor="middle">
          {text}
        </text>
      </g>
    ),
  },

  'sign-warning': {
    box: [48, 48],
    draw: () => (
      <g>
        <rect className="ro-ink" x="9" y="9" width="30" height="30" rx="4" transform="rotate(45 24 24)" />
        <rect className="ro-amber" x="12.5" y="12.5" width="23" height="23" rx="2.5" transform="rotate(45 24 24)" />
        <rect className="ro-ink" x="22.5" y="15" width="3" height="11" rx="1.5" />
        <circle className="ro-ink" cx="24" cy="31" r="2" />
      </g>
    ),
  },

  'sign-circle': {
    box: [48, 48],
    draw: () => (
      <g>
        <circle className="ro-cone" cx="24" cy="24" r="20" />
        <circle className="ro-white" cx="24" cy="24" r="15" />
        <rect className="ro-ink" x="14" y="21.5" width="20" height="5" rx="2.5" />
      </g>
    ),
  },

  'sign-info': {
    box: [48, 48],
    draw: () => (
      <g>
        <rect className="ro-ink" x="5" y="9" width="38" height="30" rx="5" />
        <rect className="ro-white" x="8" y="12" width="32" height="24" rx="3" fillOpacity="0" stroke="var(--ro-white)" strokeWidth="1.5" />
        <path className="ro-white-line" d="M15 24 H33 M27 17 L34 24 L27 31" />
      </g>
    ),
  },

  'sign-chevron': {
    box: [56, 40],
    draw: () => (
      <g>
        <rect className="ro-ink" x="2" y="4" width="52" height="32" rx="5" />
        <path className="ro-amber-line" d="M14 12 L22 20 L14 28 M26 12 L34 20 L26 28 M38 12 L46 20 L38 28" />
      </g>
    ),
  },

  'sign-detour': {
    box: [52, 44],
    draw: () => (
      <g>
        <rect className="ro-ink" x="2" y="4" width="48" height="36" rx="6" />
        <rect className="ro-amber" x="5" y="7" width="42" height="30" rx="4" />
        <path className="ro-ink-line" d="M16 31 V22 Q16 15 23 15 H33 M28 9.5 L34 15 L28 20.5" />
      </g>
    ),
  },

  'studs-three': {
    box: [72, 18],
    draw: () => (
      <g>
        {[12, 36, 60].map((x) => (
          <g key={x}>
            <ellipse className="ro-ink" cx={x} cy="11" rx="9" ry="5" />
            <ellipse className="ro-amber" cx={x} cy="9" rx="5" ry="3.2" />
          </g>
        ))}
      </g>
    ),
  },

  // Lane markings are drawn on a strip of asphalt, so they read on any page colour.
  'lane-dashed': {
    box: [120, 10],
    draw: () => (
      <g>
        <rect className="ro-road" width="120" height="10" rx="3" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} className="ro-lane" x={6 + i * 29} y="3.5" width="17" height="3" rx="1.5" />
        ))}
      </g>
    ),
  },

  'lane-edge': {
    box: [120, 10],
    draw: () => (
      <g>
        <rect className="ro-road" width="120" height="10" rx="3" />
        <rect className="ro-lane" x="5" y="3.5" width="110" height="3" rx="1.5" />
      </g>
    ),
  },

  zebra: {
    box: [96, 24],
    draw: () => (
      <g>
        <rect className="ro-road" width="96" height="24" rx="4" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} className="ro-lane" x={6 + i * 14} y="3" width="8" height="18" rx="1.5" />
        ))}
      </g>
    ),
  },

  beacon: {
    box: [28, 28],
    draw: ({ live }) => (
      <g>
        <circle className={`ro-halo ${live ? 'is-live' : ''}`} cx="14" cy="14" r="12" />
        <circle className="ro-amber" cx="14" cy="14" r="6.5" />
        <circle className="ro-amber-hi" cx="12" cy="12" r="2" />
      </g>
    ),
  },
};

export const ROAD_OBJECT_NAMES = Object.keys(OBJECTS);

export default function RoadObject({ name, size = 'md', label, live = false, text, className = '', style, ...rest }) {
  const uid = useId().replace(/:/g, '');
  const spec = OBJECTS[name];
  if (!spec) return null;
  const [w, h] = spec.box;
  const height = typeof size === 'number' ? size : ROAD_SIZES[size] ?? ROAD_SIZES.md;
  const width = Math.round((height * w) / h);
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <svg className={`ro ro-${name} ${className}`} viewBox={`0 0 ${w} ${h}`} width={width} height={height} focusable="false" style={style} {...a11y} {...rest}>
      {spec.draw({ live, text }, `ro${uid}`)}
    </svg>
  );
}

/** A cat's-eye stud used as a step marker: done, current or still to do. */
export function Stud({ state = 'todo', size = 'sm' }) {
  return (
    <svg className={`ro ro-stud is-${state}`} viewBox="0 0 24 16" width={ROAD_SIZES[size] * 1.5} height={ROAD_SIZES[size]} aria-hidden="true" focusable="false">
      <ellipse className="ro-ink" cx="12" cy="9" rx="10" ry="6" />
      <ellipse className="ro-stud-eye" cx="12" cy="7.5" rx="6" ry="3.8" />
    </svg>
  );
}

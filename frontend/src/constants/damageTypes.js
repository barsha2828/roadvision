// Colours are design tokens (styles/tokens.css). `boxColor` is used on top of photographs.
export const DAMAGE_CLASSES = {
  D00: {
    code: 'D00',
    name: 'Longitudinal Crack',
    shortName: 'Longitudinal',
    color: 'var(--dmg-d00)',
    boxColor: 'var(--box-d00)',
    description: 'Cracks running parallel to the pavement centerline or traffic direction.',
    severityHint: 'Moderate',
  },
  D10: {
    code: 'D10',
    name: 'Transverse Crack',
    shortName: 'Transverse',
    color: 'var(--dmg-d10)',
    boxColor: 'var(--box-d10)',
    description: 'Cracks extending roughly perpendicular across the road lane.',
    severityHint: 'Moderate',
  },
  D20: {
    code: 'D20',
    name: 'Alligator Crack',
    shortName: 'Alligator',
    color: 'var(--dmg-d20)',
    boxColor: 'var(--box-d20)',
    description: 'Interconnected fatigue cracks resembling alligator skin patterns.',
    severityHint: 'High',
  },
  D40: {
    code: 'D40',
    name: 'Pothole',
    shortName: 'Pothole',
    color: 'var(--dmg-d40)',
    boxColor: 'var(--box-d40)',
    description: 'Bowl-shaped depressions in the pavement surface posing immediate hazard.',
    severityHint: 'Critical',
  },
};

export const DAMAGE_CLASS_LIST = Object.values(DAMAGE_CLASSES);

export function getDamageMeta(code) {
  return (
    DAMAGE_CLASSES[code] || {
      code: code || 'UNK',
      name: 'Road Damage',
      shortName: 'Damage',
      color: 'var(--dmg-unknown)',
      boxColor: 'var(--box-unknown)',
      description: 'Detected pavement anomaly.',
      severityHint: 'Moderate',
    }
  );
}

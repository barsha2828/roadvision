import { getDamageShape } from './damageShapes';

// Cone body, shared with the road-object kit (viewBox 0 0 40 48).
const CONE =
  '<polygon fill="#c2410c" points="20,3 31,40 9,40"/>' +
  '<polygon fill="#fff" points="16.1,16 23.9,16 25.95,23 14.05,23"/>' +
  '<polygon fill="#fff" points="12.57,28 27.43,28 28.9,33 11.1,33"/>' +
  '<rect fill="#8f2f08" x="5" y="39" width="30" height="6" rx="2"/>';

/**
 * Map marker for one damage point: a traffic cone with a small badge in the damage class's own SHAPE and colour, so the
 * class is readable without relying on colour. 44 x 52 px.
 */
export function coneMarkerSvg(code, color) {
  const shape = getDamageShape(code);
  const glyph = shape.solid
    ? `<path d="${shape.glyph}" fill="var(--on-dmg)"/>`
    : `<path d="${shape.glyph}" fill="none" stroke="var(--on-dmg)" stroke-width="3" stroke-linecap="round"/>`;
  return (
    `<svg viewBox="0 0 54 52" aria-hidden="true"><g transform="translate(2 4)">${CONE}</g>` +
    `<g transform="translate(24 24) scale(0.9)"><path d="${shape.outline}" fill="${color}" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>${glyph}</g></svg>`
  );
}

/** A stack of cones with the real number of damage points it stands for. */
export function coneStackSvg(count) {
  const label = count > 99 ? '99+' : String(count);
  return (
    `<svg viewBox="0 0 64 56" aria-hidden="true">` +
    `<g transform="translate(2 8) scale(0.78)">${CONE}</g>` +
    `<g transform="translate(26 8) scale(0.78)">${CONE}</g>` +
    `<g transform="translate(14 -2) scale(0.78)">${CONE}</g>` +
    `<g transform="translate(34 26)"><rect width="28" height="22" rx="11" fill="#1f2023" stroke="#fff" stroke-width="2"/>` +
    `<text x="14" y="16" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="inherit">${label}</text></g></svg>`
  );
}

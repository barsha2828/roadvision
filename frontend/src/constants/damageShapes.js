// Each damage class has its own outline and glyph, so it is readable without colour.
const SHAPES = {
  // Diamond with a line along the road.
  D00: { outline: 'M16 1.5 30.5 16 16 30.5 1.5 16Z', glyph: 'M16 8v16' },
  // Square with a line across the road.
  D10: { outline: 'M7 3.5h18A3.5 3.5 0 0 1 28.5 7v18a3.5 3.5 0 0 1-3.5 3.5H7A3.5 3.5 0 0 1 3.5 25V7A3.5 3.5 0 0 1 7 3.5Z', glyph: 'M8.5 16h15' },
  // Hexagon with a cracked mesh.
  D20: { outline: 'M9 3h14l7.5 13L23 29H9L1.5 16Z', glyph: 'M16 16V8.5M16 16l-6.5 5.5M16 16l6.5 5.5M9.5 12 16 16l6.5-4' },
  // Circle with a hole.
  D40: { outline: 'M16 2a14 14 0 1 1 0 28 14 14 0 0 1 0-28Z', glyph: 'M16 11a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z', solid: true },
  UNK: { outline: 'M16 2.5 30.5 28.5h-29Z', glyph: 'M16 13v7M16 24v.5' },
};

export function getDamageShape(code) {
  return SHAPES[code] || SHAPES.UNK;
}

/** SVG markup for Leaflet markers, which are built from HTML strings. */
export function damageShapeSvg(code, color) {
  const shape = getDamageShape(code);
  const glyph = shape.solid
    ? `<path d="${shape.glyph}" fill="var(--on-dmg)"/>`
    : `<path d="${shape.glyph}" fill="none" stroke="var(--on-dmg)" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 32 32" aria-hidden="true"><path class="marker-outline" d="${shape.outline}" fill="${color}" stroke="var(--surface)" stroke-width="2.5" stroke-linejoin="round"/>${glyph}</svg>`;
}

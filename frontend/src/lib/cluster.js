/**
 * Groups points that would overlap on screen. `items` carry projected pixel positions; each item
 * joins the first group whose anchor is within `radius` pixels. A grid keeps this near-linear.
 */
export function clusterByPixel(items, radius) {
  const grid = new Map();
  const groups = [];
  items.forEach((item) => {
    const cx = Math.floor(item.x / radius);
    const cy = Math.floor(item.y / radius);
    let home = null;
    for (let dx = -1; dx <= 1 && !home; dx += 1) {
      for (let dy = -1; dy <= 1 && !home; dy += 1) {
        home = grid.get(`${cx + dx}:${cy + dy}`)?.find((g) => Math.hypot(g.x - item.x, g.y - item.y) < radius);
      }
    }
    if (home) {
      home.members.push(item);
      return;
    }
    const group = { x: item.x, y: item.y, members: [item] };
    groups.push(group);
    const key = `${cx}:${cy}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(group);
  });
  return groups;
}

import L from 'leaflet';

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A Leaflet map with the OpenStreetMap layer that follows its container's size. */
export function createBaseMap(container, center, zoom, onResize) {
  const reduced = prefersReducedMotion();
  const map = L.map(container, { zoomAnimation: !reduced, fadeAnimation: !reduced, markerZoomAnimation: !reduced }).setView(center, zoom);
  L.tileLayer(TILE_URL, { attribution: '&copy; OpenStreetMap contributors', maxZoom: 19 }).addTo(map);

  const observer = new ResizeObserver(() => {
    if (!container.clientWidth || !container.clientHeight) return;
    map.invalidateSize({ pan: false, animate: false });
    onResize?.(map);
  });
  observer.observe(container);
  map.on('unload', () => observer.disconnect());
  return map;
}

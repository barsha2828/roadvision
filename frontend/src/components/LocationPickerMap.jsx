import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { createBaseMap, prefersReducedMotion } from '../lib/map';

const PIN = L.divIcon({
  className: 'pin-icon',
  html: '<svg viewBox="0 0 32 42" aria-hidden="true"><path class="pin-body" d="M16 1.5C8 1.5 1.5 7.9 1.5 15.8 1.5 26.5 16 40.5 16 40.5s14.5-14 14.5-24.7C30.5 7.9 24 1.5 16 1.5Z"/><circle class="pin-dot" cx="16" cy="16" r="5.5"/></svg>',
  iconSize: [36, 46],
  iconAnchor: [18, 45],
});

export default function LocationPickerMap({ latitude, longitude, onSelectLocation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const selectRef = useRef(onSelectLocation);
  selectRef.current = onSelectLocation;

  useEffect(() => {
    const start = [latitude, longitude];
    const map = createBaseMap(containerRef.current, start, 15, (m) => m.panTo(markerRef.current.getLatLng(), { animate: false }));
    markerRef.current = L.marker(start, { icon: PIN, keyboard: false, interactive: false }).addTo(map);
    map.on('click', (e) => {
      const point = e.latlng.wrap();
      selectRef.current(Number(point.lat.toFixed(6)), Number(point.lng.toFixed(6)));
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; later coordinate changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    markerRef.current.setLatLng([latitude, longitude]);
    mapRef.current.panTo([latitude, longitude], { animate: !prefersReducedMotion() });
  }, [latitude, longitude]);

  return <div ref={containerRef} className="picker-map" role="application" aria-label="Map for placing the damage pin. Tap to move the pin, or type coordinates below." />;
}

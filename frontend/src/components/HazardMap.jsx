import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { List, LocateFixed, X } from 'lucide-react';
import { DAMAGE_CLASS_LIST, getDamageMeta } from '../constants/damageTypes';
import { coneMarkerSvg, coneStackSvg } from '../constants/coneMarker';
import { clusterByPixel } from '../lib/cluster';
import { createBaseMap, prefersReducedMotion } from '../lib/map';
import { countByClass, primaryDamageCode, reportTitle } from '../lib/reports';
import Button from './ui/Button';
import { DamageMark } from './ui/Damage';

const CLUSTER_RADIUS = 46;
const FOCUS_ZOOM = 16;
const FIT = { padding: [56, 56], maxZoom: 15 };
const RING_METRES = 60;

const isPlaced = (report) => Number.isFinite(report?.latitude) && Number.isFinite(report?.longitude);
const position = (report) => [report.latitude, report.longitude];

function addMarker(layer, latlng, icon, label, onActivate, options) {
  const marker = L.marker(latlng, { icon, title: label, ...options }).addTo(layer);
  marker.getElement()?.setAttribute('aria-label', label);
  marker.on('click', onActivate);
  marker.on('keydown', (e) => {
    if (e.originalEvent.key !== 'Enter' && e.originalEvent.key !== ' ') return;
    e.originalEvent.preventDefault();
    onActivate();
  });
  return marker;
}

function reportIcon(report, selected) {
  const code = primaryDamageCode(report);
  const size = selected ? 62 : 50;
  return L.divIcon({
    className: `hz-marker hz-cone ${selected ? 'is-selected' : ''}`,
    html: coneMarkerSvg(code, getDamageMeta(code).color),
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 4], // the cone's base sits on the exact spot
  });
}

function clusterIcon(count) {
  return L.divIcon({ className: 'hz-cluster hz-stack', html: coneStackSvg(count), iconSize: [60, 52], iconAnchor: [30, 46] });
}

/**
 * Report markers on OpenStreetMap. Markers that would overlap are merged into a numbered circle;
 * the selected report is always drawn on its own, with a 60 m ring around it.
 */
function plateIcon(text, kind) {
  return L.divIcon({
    className: `route-plate is-${kind}`,
    html: `<svg viewBox="0 0 60 40" aria-hidden="true"><rect x="2" y="2" width="56" height="36" rx="7" fill="#1f2023"/><rect x="5" y="5" width="50" height="30" rx="5" fill="#fff"/><text x="30" y="26" text-anchor="middle" font-size="17" font-weight="800" fill="#1f2023" font-family="inherit">${text}</text></svg>`,
    iconSize: [54, 36],
    iconAnchor: [27, 18],
  });
}

function scrubIcon() {
  return L.divIcon({ className: 'route-scrub', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] });
}

/**
 * Report markers on OpenStreetMap. Markers that would overlap are merged into a cone stack with the real count;
 * the selected report is always drawn on its own, with a 60 m ring around it.
 *
 * `journeys` draws the person's own routes as roads: [{ id, latlngs, selected, startLabel, endLabel }].
 * `scrubAt` places a marker on the selected route.
 */
export default function HazardMap({ reports = [], selectedReportId = null, onSelectReport, onSelectGroup, journeys = [], onSelectJourney, scrubAt = null, highlightIds = null }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(null);
  const ringRef = useRef(null);
  const routesRef = useRef(null);
  const scrubRef = useRef(null);
  const [legendOpen, setLegendOpen] = useState(false);

  const placed = useMemo(() => reports.filter(isPlaced), [reports]);
  const totals = useMemo(() => countByClass(reports), [reports]);
  const selected = placed.find((r) => r.id === selectedReportId) || null;
  const unclassified = placed.some((r) => !primaryDamageCode(r));
  const fitKey = placed.map((r) => r.id).join('|');

  // Leaflet callbacks outlive renders, so they read the latest values from here.
  const latest = useRef({});
  latest.current = { placed, selected, onSelectReport, onSelectGroup, highlightIds };

  function fitAll() {
    const points = latest.current.placed.map(position);
    if (points.length) mapRef.current?.fitBounds(points, { ...FIT, animate: false });
  }

  function draw() {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const { placed: all, selected: chosen } = latest.current;
    const zoom = map.getZoom();
    const items = all
      .filter((r) => r.id !== chosen?.id)
      .map((report) => {
        const point = map.project(position(report), zoom);
        return { x: point.x, y: point.y, report };
      });

    const select = (report) => () => latest.current.onSelectReport?.(report.id);

    clusterByPixel(items, CLUSTER_RADIUS).forEach(({ members }) => {
      if (members.length === 1) {
        const { report } = members[0];
        const label = `${reportTitle(report)}, ${getDamageMeta(primaryDamageCode(report)).name}`;
        const marker = addMarker(layer, position(report), reportIcon(report, false), label, select(report));
        if (latest.current.highlightIds?.has(report.id)) marker.getElement()?.classList.add('is-journey-hit');
        return;
      }
      const group = members.map((m) => m.report);
      const bounds = L.latLngBounds(group.map(position));
      addMarker(layer, bounds.getCenter(), clusterIcon(group.length), `${group.length} reports here. Zoom in or list them.`, () => {
        // If zooming further can't separate them, list them instead.
        const target = Math.min(map.getBoundsZoom(bounds, false, L.point(112, 112)), map.getMaxZoom());
        if (target > map.getZoom()) {
          containerRef.current.focus({ preventScroll: true }); // the cluster is about to be redrawn
          map.fitBounds(bounds, { padding: [56, 56], maxZoom: map.getMaxZoom(), animate: !prefersReducedMotion() });
        } else latest.current.onSelectGroup?.(group.map((r) => r.id));
      });
    });

    if (chosen) {
      addMarker(layer, position(chosen), reportIcon(chosen, true), `Selected: ${reportTitle(chosen)}`, select(chosen), { zIndexOffset: 1000 });
    }
  }

  const drawRef = useRef(draw);
  drawRef.current = draw;

  useEffect(() => {
    const map = createBaseMap(containerRef.current, [12.96, 77.61], 13, (m) => {
      if (latest.current.selected) m.panTo(position(latest.current.selected), { animate: false });
    });
    routesRef.current = L.layerGroup().addTo(map);
    ringRef.current = L.layerGroup().addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    map.on('zoomend', () => drawRef.current());
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Frame everything when the set of results changes, unless one report is being looked at.
  useEffect(() => {
    if (!latest.current.selected) fitAll();
  }, [fitKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    ringRef.current.clearLayers();
    if (!selected) return;
    const target = position(selected);
    L.circle(target, { radius: RING_METRES, className: 'hz-ring', interactive: false }).addTo(ringRef.current);
    map.setView(target, Math.max(map.getZoom(), FOCUS_ZOOM), { animate: false });
  }, [selected?.id, selected?.latitude, selected?.longitude]);

  useEffect(() => {
    drawRef.current();
  }, [placed, selected?.id, highlightIds]);

  // Journeys: asphalt casing, thin white dashed centre line. Only the selected one is fitted and animated.
  const routeKey = journeys.map((j) => `${j.id}:${j.selected ? 1 : 0}:${j.latlngs.length}`).join('|');
  useEffect(() => {
    const map = mapRef.current;
    const layer = routesRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    journeys.forEach((journey) => {
      if (journey.latlngs.length < 2) return;
      const group = L.layerGroup().addTo(layer);
      const faint = !journey.selected && journeys.some((j) => j.selected);
      L.polyline(journey.latlngs, { color: '#1b1d21', weight: journey.selected ? 11 : 8, opacity: faint ? 0.45 : 0.92, lineCap: 'round', lineJoin: 'round', className: 'route-casing', interactive: Boolean(onSelectJourney) })
        .on('click', () => onSelectJourney?.(journey.id))
        .addTo(group);
      L.polyline(journey.latlngs, {
        color: '#ffffff',
        weight: journey.selected ? 2.5 : 2,
        opacity: faint ? 0.5 : 1,
        dashArray: '9 11',
        lineCap: 'butt',
        className: `route-dash ${journey.selected ? 'is-selected' : ''}`,
        interactive: false,
      }).addTo(group);
      if (journey.selected) {
        L.marker(journey.latlngs[0], { icon: plateIcon(journey.startLabel ?? 'Start', 'start'), keyboard: false, interactive: false, zIndexOffset: 400 }).addTo(group);
        L.marker(journey.latlngs[journey.latlngs.length - 1], { icon: plateIcon(journey.endLabel ?? 'End', 'end'), keyboard: false, interactive: false, zIndexOffset: 400 }).addTo(group);
      }
    });
    const chosen = journeys.find((j) => j.selected);
    if (chosen && chosen.latlngs.length > 1) map.fitBounds(L.latLngBounds(chosen.latlngs), { padding: [48, 48], maxZoom: 17, animate: false });
  }, [routeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    scrubRef.current?.remove();
    scrubRef.current = null;
    if (scrubAt) scrubRef.current = L.marker(scrubAt, { icon: scrubIcon(), keyboard: false, interactive: false, zIndexOffset: 900 }).addTo(map);
  }, [scrubAt?.[0], scrubAt?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="hazard-map">
      <div ref={containerRef} className="hazard-canvas" role="region" aria-label="Map of road damage reports" />

      <div className="map-tools">
        <Button icon={LocateFixed} onClick={fitAll} disabled={!placed.length}>
          Fit all ({placed.length})
        </Button>
        <Button icon={legendOpen ? X : List} onClick={() => setLegendOpen((open) => !open)} aria-expanded={legendOpen} aria-controls="map-legend">
          Legend
        </Button>
        {legendOpen && (
          <div className="legend" id="map-legend">
            <ul>
              {DAMAGE_CLASS_LIST.map((item) => (
                <li key={item.code}>
                  <DamageMark code={item.code} size={20} />
                  <span>{item.shortName}</span>
                  <b>
                    {totals[item.code]}
                    <span className="sr-only"> {totals[item.code] === 1 ? 'detection' : 'detections'}</span>
                  </b>
                </li>
              ))}
              {unclassified && (
                <li>
                  <DamageMark code="UNK" size={20} />
                  <span>No damage recorded</span>
                </li>
              )}
              <li>
                <span className="legend-cluster" aria-hidden="true">
                  3
                </span>
                <span>Several reports</span>
              </li>
              <li>
                <span className="legend-ring" aria-hidden="true" />
                <span>{RING_METRES} m around selection</span>
              </li>
            </ul>
            <p className="muted">A marker's shape shows the report's main damage.</p>
          </div>
        )}
      </div>
    </div>
  );
}

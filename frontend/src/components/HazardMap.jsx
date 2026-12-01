import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import { DAMAGE_CLASS_LIST, getDamageMeta } from '../constants/damageTypes';

function getPrimaryDamage(report) {
  const confirmed = (report.detections || []).filter(
    (d) => d.verification_status !== 'rejected'
  );
  return confirmed[0] || (report.detections || [])[0] || null;
}

function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Modular Leaflet + OpenStreetMap component (Member 4 integration layer).
// Displays damage markers, 60m duplicate-check radius circle on selection, and class legend.
export default function HazardMap({ reports = [], selectedReportId = null, onSelectReport }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const radiusGroupRef = useRef(null);
  const markerByIdRef = useRef({});
  const boundsRef = useRef([]);

  const classTotals = useMemo(() => {
    const counts = { D00: 0, D10: 0, D20: 0, D40: 0 };
    reports.forEach((rep) => {
      (rep.detections || []).forEach((d) => {
        if (d.verification_status !== 'rejected' && counts[d.class_code] !== undefined) {
          counts[d.class_code] += 1;
        }
      });
    });
    return counts;
  }, [reports]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView([12.96, 77.61], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const radiusGroup = L.layerGroup().addTo(map);
    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    radiusGroupRef.current = radiusGroup;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      radiusGroupRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layerGroupRef.current;
    const radiusGroup = radiusGroupRef.current;
    if (!map || !layerGroup || !radiusGroup) return;

    layerGroup.clearLayers();
    radiusGroup.clearLayers();
    markerByIdRef.current = {};

    const bounds = [];

    reports.forEach((report) => {
      if (!Number.isFinite(report.latitude) || !Number.isFinite(report.longitude)) return;

      const primary = getPrimaryDamage(report);
      const meta = getDamageMeta(primary?.class_code);
      const isSelected = report.id === selectedReportId;

      const marker = L.circleMarker([report.latitude, report.longitude], {
        radius: isSelected ? 12 : 9,
        color: '#0f172a',
        weight: isSelected ? 3 : 2,
        fillColor: meta.color,
        fillOpacity: 0.92,
      });

      const tagsHtml = (report.detections || [])
        .filter((d) => d.verification_status !== 'rejected')
        .map((d) => {
          const dMeta = getDamageMeta(d.class_code);
          return `<span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:700;background:${dMeta.color};color:#fff;margin-right:4px;">${escapeHtml(
            d.class_code
          )} (${Math.round((d.confidence || 0) * 100)}%)</span>`;
        })
        .join('');

      const dupNotice = report.is_potential_duplicate
        ? `<div style="margin-top:6px;font-size:11px;color:#92400e;background:#fef3c7;padding:3px 6px;border-radius:4px;">Possible duplicate of ${escapeHtml(
            report.duplicate_of_id || 'nearby report'
          )}</div>`
        : '';

      marker.bindPopup(`
        <div style="min-width:210px;font-family:Inter,sans-serif;">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${escapeHtml(
            report.id
          )} · ${escapeHtml(report.address_label || 'Road Location')}</div>
          <div style="margin-bottom:6px;">${tagsHtml || 'No confirmed classes'}</div>
          ${
            report.notes
              ? `<p style="margin:0 0 6px;font-size:12px;color:#475569;">${escapeHtml(
                  report.notes
                )}</p>`
              : ''
          }
          <div style="font-size:11px;color:#64748b;font-family:monospace;">
            ${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}
          </div>
          ${dupNotice}
        </div>
      `);

      marker.on('click', () => {
        if (onSelectReport) onSelectReport(report.id);
      });

      marker.addTo(layerGroup);
      markerByIdRef.current[report.id] = marker;
      bounds.push([report.latitude, report.longitude]);
    });

    boundsRef.current = bounds;
    if (bounds.length > 0 && !selectedReportId) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 15 });
    }
  }, [reports, selectedReportId, onSelectReport]);

  useEffect(() => {
    const map = mapRef.current;
    const radiusGroup = radiusGroupRef.current;
    if (!map || !radiusGroup) return;

    radiusGroup.clearLayers();
    if (!selectedReportId) return;

    const marker = markerByIdRef.current[selectedReportId];
    if (marker) {
      const latLng = marker.getLatLng();
      L.circle(latLng, {
        radius: 60,
        color: '#f59e0b',
        weight: 1.5,
        dashArray: '5 5',
        fillColor: '#f59e0b',
        fillOpacity: 0.14,
      }).addTo(radiusGroup);
      map.setView(latLng, 16, { animate: true });
      marker.openPopup();
    }
  }, [selectedReportId]);

  function handleFitAll() {
    if (mapRef.current && boundsRef.current.length > 0) {
      mapRef.current.fitBounds(boundsRef.current, { padding: [45, 45], maxZoom: 15 });
    }
  }

  return (
    <div style={{ position: 'relative' }}>
      <div ref={containerRef} className="leaflet-box" />

      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={handleFitAll}
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          zIndex: 500,
          boxShadow: 'var(--shadow-md)',
        }}
      >
        <LocateFixed size={14} />
        <span>Fit All ({reports.length})</span>
      </button>

      <div
        className="card"
        style={{
          position: 'absolute',
          bottom: 22,
          right: 12,
          zIndex: 500,
          padding: '10px 12px',
          fontSize: '0.75rem',
          boxShadow: 'var(--shadow-md)',
          minWidth: 165,
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 6 }}>Map Legend</div>
        {DAMAGE_CLASS_LIST.map((c) => (
          <div
            key={c.code}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              lineHeight: 1.65,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: c.color,
                  display: 'inline-block',
                }}
              />
              {c.code} · {c.shortName}
            </span>
            <strong className="mono">{classTotals[c.code] || 0}</strong>
          </div>
        ))}
        <div style={{ marginTop: 4, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
          Dashed ring = 60m duplicate zone
        </div>
      </div>
    </div>
  );
}

SELECT
    dataset_source,
    COUNT(*) AS total_reports
FROM reports
GROUP BY dataset_source;

SELECT
    dc.damage_code,
    dc.label,
    COUNT(d.detection_id) AS detection_count,
    ROUND(AVG(d.confidence)::numeric, 3) AS avg_confidence
FROM detections d
JOIN damage_catalog dc ON dc.damage_code = d.damage_code
GROUP BY dc.damage_code, dc.label, dc.severity_rank
ORDER BY dc.severity_rank DESC;

SELECT
    r1.report_id AS original_report,
    r2.report_id AS nearby_report,
    r1.address_label,
    ROUND(ST_Distance(r1.location, r2.location)::numeric, 2) AS distance_meters
FROM reports r1
JOIN reports r2
  ON r1.report_id < r2.report_id
 AND ST_DWithin(r1.location, r2.location, 25)
WHERE r1.verification_status <> 'rejected'
  AND r2.verification_status <> 'rejected'
ORDER BY distance_meters ASC
LIMIT 15;

EXPLAIN ANALYZE
SELECT report_id, address_label
FROM reports
WHERE ST_DWithin(
    location,
    ST_SetSRID(ST_MakePoint(77.5655, 12.9410), 4326)::geography,
    500
);

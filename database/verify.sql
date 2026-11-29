SELECT
    r.report_id,
    r.address_label,
    r.report_status,
    d.damage_code,
    d.confidence
FROM reports r
JOIN detections d ON d.report_id = r.report_id
ORDER BY r.report_id, d.confidence DESC;

SELECT
    address_label,
    latitude,
    longitude,
    ST_AsText(location::geometry) AS postgis_point
FROM reports;

SELECT
    r.report_id,
    r.address_label,
    ROUND(
        ST_Distance(
            r.location,
            ST_SetSRID(ST_MakePoint(77.56553, 12.94105), 4326)::geography
        )::numeric,
        2
    ) AS distance_meters,
    ARRAY_AGG(DISTINCT d.damage_code) AS matching_classes
FROM reports r
JOIN detections d ON d.report_id = r.report_id
WHERE r.report_status IN ('open', 'in_review')
  AND r.verification_status <> 'rejected'
  AND d.damage_code = ANY(ARRAY['D40']::damage_code_enum[])
  AND ST_DWithin(
        r.location,
        ST_SetSRID(ST_MakePoint(77.56553, 12.94105), 4326)::geography,
        25
      )
GROUP BY r.report_id, r.address_label, r.location
ORDER BY distance_meters ASC;

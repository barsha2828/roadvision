import os
from uuid import NAMESPACE_URL, UUID, uuid5

import psycopg
from psycopg.rows import dict_row

from .models import NewReport

DUPLICATE_RADIUS_METRES = 25

REPORT_STATUS_SQL = """
    CASE
        WHEN r.verification_status <> 'confirmed' THEN r.verification_status::text
        WHEN EXISTS (
            SELECT 1 FROM detections d
            WHERE d.report_id = r.report_id AND NOT d.user_confirmed
        ) THEN 'partially_rejected'
        ELSE 'verified'
    END
"""

REPORT_COLUMNS = """
    r.report_id AS id, r.image_url, r.image_width, r.image_height,
    r.latitude, r.longitude, r.address_label, r.user_notes AS notes,
    r.duplicate_of AS duplicate_of_id,
    (r.duplicate_of IS NOT NULL OR r.report_status = 'duplicate') AS is_potential_duplicate,
    r.created_at
"""


def connect():
    return psycopg.connect(
        os.environ.get("DATABASE_URL", "dbname=roadvision"),
        connect_timeout=5,
        row_factory=dict_row,
    )


def nearest_duplicate(connection, latitude, longitude, class_codes):
    return connection.execute(
        """
        WITH point AS (
            SELECT ST_SetSRID(ST_MakePoint(%s, %s), 4326)::geography AS location
        )
        SELECT r.report_id AS id, r.address_label,
               ST_Distance(r.location, point.location) AS distance_meters
        FROM reports r CROSS JOIN point
        WHERE r.verification_status <> 'rejected'
          AND r.report_status IN ('open', 'in_review')
          AND ST_DWithin(r.location, point.location, %s)
          AND (%s OR EXISTS (
              SELECT 1 FROM detections d
              WHERE d.report_id = r.report_id AND d.user_confirmed
                AND d.damage_code = ANY(%s::damage_code_enum[])
          ))
        ORDER BY distance_meters, r.report_id
        LIMIT 1
        """,
        (longitude, latitude, DUPLICATE_RADIUS_METRES, not class_codes, class_codes),
    ).fetchone()


def list_reports(connection, class_code=None, status=None, report_id=None):
    return connection.execute(
        f"""
        SELECT {REPORT_COLUMNS}, {REPORT_STATUS_SQL} AS status,
               COALESCE(boxes.detections, '[]'::jsonb) AS detections
        FROM reports r
        LEFT JOIN LATERAL (
            SELECT jsonb_agg(jsonb_build_object(
                'id', d.detection_id,
                'class_code', d.damage_code,
                'class_name', c.label,
                'confidence', d.confidence,
                'bbox', jsonb_build_array(d.bbox_x1, d.bbox_y1, d.bbox_x2, d.bbox_y2),
                'verification_status', CASE WHEN d.user_confirmed
                    THEN 'confirmed' ELSE 'rejected' END
            ) ORDER BY d.confidence DESC, d.detection_id) AS detections
            FROM detections d
            JOIN damage_catalog c ON c.damage_code = d.damage_code
            WHERE d.report_id = r.report_id
        ) boxes ON TRUE
        WHERE (%s::uuid IS NULL OR r.report_id = %s)
          AND (%s::text IS NULL OR ({REPORT_STATUS_SQL}) = %s)
          AND (%s::damage_code_enum IS NULL OR EXISTS (
              SELECT 1 FROM detections d
              WHERE d.report_id = r.report_id
                AND d.damage_code = %s AND d.user_confirmed
          ))
        ORDER BY r.created_at DESC, r.report_id
        """,
        (report_id, report_id, status, status, class_code, class_code),
    ).fetchall()


def save_report(connection, payload: NewReport, image_url: str, width: int, height: int):
    report_id = uuid5(NAMESPACE_URL, f"roadvision:{payload.detection_id}")
    # Serialize duplicate lookup with report creation so simultaneous reports
    # cannot both miss the same nearby submission.
    connection.execute("SELECT pg_advisory_xact_lock(42005725)")
    existing = list_reports(connection, report_id=report_id)
    if existing:
        return existing[0]

    confirmed_codes = sorted({
        box.class_code for box in payload.detections if box.verification_status == "confirmed"
    })
    verification_status = "pending"
    if payload.detections:
        verification_status = "confirmed" if confirmed_codes else "rejected"

    match = None
    if confirmed_codes:
        match = nearest_duplicate(connection, payload.latitude, payload.longitude, confirmed_codes)
    connection.execute(
        """
        INSERT INTO reports (
            report_id, image_url, image_width, image_height, latitude, longitude,
            address_label, user_notes, verification_status, report_status, duplicate_of, created_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, COALESCE(%s, NOW()))
        """,
        (
            report_id, image_url, width, height, payload.latitude, payload.longitude,
            payload.address_label, payload.notes,
            verification_status,
            "in_review" if match else "open",
            match["id"] if match else None, payload.timestamp,
        ),
    )
    with connection.cursor() as cursor:
        cursor.executemany(
            """
            INSERT INTO detections (
                report_id, damage_code, confidence, bbox_x1, bbox_y1, bbox_x2, bbox_y2,
                user_confirmed
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            [
                (report_id, box.class_code, box.confidence, *box.bbox,
                 box.verification_status == "confirmed")
                for box in payload.detections
            ],
        )
    return list_reports(connection, report_id=report_id)[0]


def delete_report(connection, report_id: UUID):
    return connection.execute(
        "DELETE FROM reports WHERE report_id = %s RETURNING report_id",
        (report_id,),
    ).fetchone()

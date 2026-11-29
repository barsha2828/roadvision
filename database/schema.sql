CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE damage_code_enum AS ENUM ('D00', 'D10', 'D20', 'D40');

CREATE TYPE verification_status_enum AS ENUM ('pending', 'confirmed', 'rejected');

CREATE TYPE report_status_enum AS ENUM ('open', 'in_review', 'resolved', 'duplicate');

CREATE TABLE reports (
    report_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    image_url TEXT NOT NULL,
    annotated_image_url TEXT,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    location GEOGRAPHY(Point, 4326),
    gps_accuracy_m REAL CHECK (gps_accuracy_m IS NULL OR gps_accuracy_m >= 0),
    address_label TEXT,
    verification_status verification_status_enum NOT NULL DEFAULT 'pending',
    report_status report_status_enum NOT NULL DEFAULT 'open',
    duplicate_of UUID REFERENCES reports(report_id) ON DELETE SET NULL,
    user_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE detections (
    detection_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES reports(report_id) ON DELETE CASCADE,
    damage_code damage_code_enum NOT NULL,
    confidence REAL NOT NULL CHECK (confidence >= 0.0 AND confidence <= 1.0),
    bbox_x1 REAL NOT NULL,
    bbox_y1 REAL NOT NULL,
    bbox_x2 REAL NOT NULL,
    bbox_y2 REAL NOT NULL,
    user_confirmed BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (bbox_x2 > bbox_x1 AND bbox_y2 > bbox_y1)
);

CREATE TABLE damage_catalog (
    damage_code damage_code_enum PRIMARY KEY,
    label TEXT NOT NULL,
    severity_rank SMALLINT NOT NULL CHECK (severity_rank BETWEEN 1 AND 4),
    description TEXT NOT NULL
);

INSERT INTO damage_catalog (damage_code, label, severity_rank, description) VALUES
    ('D00', 'Longitudinal Crack', 1, 'Crack running parallel to the road centerline'),
    ('D10', 'Transverse Crack', 2, 'Crack running perpendicular to the road centerline'),
    ('D20', 'Alligator Crack', 3, 'Interconnected fatigue cracking pattern'),
    ('D40', 'Pothole', 4, 'Bowl-shaped surface depression or cavity');

CREATE OR REPLACE FUNCTION sync_report_location_and_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_reports_sync
BEFORE INSERT OR UPDATE ON reports
FOR EACH ROW
EXECUTE FUNCTION sync_report_location_and_timestamp();

CREATE INDEX idx_reports_location ON reports USING GIST (location);
CREATE INDEX idx_reports_status ON reports (report_status, verification_status);
CREATE INDEX idx_reports_created_at ON reports (created_at DESC);
CREATE INDEX idx_detections_report_id ON detections (report_id);
CREATE INDEX idx_detections_damage_code ON detections (damage_code);

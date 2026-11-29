ALTER TABLE reports
    ADD COLUMN IF NOT EXISTS dataset_source TEXT NOT NULL DEFAULT 'user_upload',
    ADD COLUMN IF NOT EXISTS image_width INTEGER CHECK (image_width IS NULL OR image_width > 0),
    ADD COLUMN IF NOT EXISTS image_height INTEGER CHECK (image_height IS NULL OR image_height > 0);

CREATE INDEX IF NOT EXISTS idx_reports_dataset_source ON reports (dataset_source);

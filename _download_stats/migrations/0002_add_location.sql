-- For existing databases created before location fields were added. Apply once.
-- Existing request rows are preserved; their new fields remain NULL.
ALTER TABLE download_requests ADD COLUMN region TEXT;
ALTER TABLE download_requests ADD COLUMN region_code TEXT;
ALTER TABLE download_requests ADD COLUMN city TEXT;
ALTER TABLE download_requests ADD COLUMN latitude REAL;
ALTER TABLE download_requests ADD COLUMN longitude REAL;

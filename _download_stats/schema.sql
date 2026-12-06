CREATE TABLE IF NOT EXISTS download_requests (
    id INTEGER PRIMARY KEY,
    requested_at TEXT NOT NULL,
    ip TEXT NOT NULL,
    country TEXT,
    version TEXT NOT NULL,
    filename TEXT NOT NULL
);

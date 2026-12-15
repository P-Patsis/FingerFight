CREATE TABLE IF NOT EXISTS performance_lab_grants(hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS performance_lab_reports(
  id TEXT PRIMARY KEY, grant_hash TEXT UNIQUE NOT NULL, received INTEGER NOT NULL,
  platform TEXT NOT NULL, report TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS performance_lab_recent ON performance_lab_reports(platform,received DESC);

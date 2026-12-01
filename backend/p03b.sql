CREATE TABLE IF NOT EXISTS match_reports (
  id TEXT PRIMARY KEY,
  match_id TEXT REFERENCES matches(id) ON DELETE SET NULL,
  actor TEXT REFERENCES users(id) ON DELETE SET NULL,
  target TEXT REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  created INTEGER NOT NULL,
  UNIQUE(match_id,actor)
);
CREATE INDEX IF NOT EXISTS match_reports_created ON match_reports(created);
CREATE TABLE IF NOT EXISTS account_restrictions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK(mode IN ('suspended','banned')),
  expires INTEGER,
  changed INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS moderation_actions (
  id TEXT PRIMARY KEY,
  target TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS turn_admissions (
  slot TEXT PRIMARY KEY REFERENCES turn_credential_slots(id) ON DELETE CASCADE,
  player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS turn_admissions_player ON turn_admissions(player);

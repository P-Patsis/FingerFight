CREATE TABLE IF NOT EXISTS live_authority (
  match_id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  deadline INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  terminal INTEGER NOT NULL DEFAULT 0,
  winner TEXT REFERENCES users(id) ON DELETE SET NULL,
  hp_host INTEGER,
  hp_guest INTEGER,
  round INTEGER
);
CREATE INDEX IF NOT EXISTS live_authority_due ON live_authority(terminal,deadline);
CREATE TRIGGER IF NOT EXISTS live_authority_finish AFTER UPDATE OF terminal ON live_authority
  WHEN OLD.terminal=0 AND NEW.terminal=1
BEGIN
  UPDATE matches SET state=CASE WHEN NEW.winner IS NULL THEN 'abandoned' ELSE 'done' END,
    winner=NEW.winner,hp_host=COALESCE(NEW.hp_host,hp_host),hp_guest=COALESCE(NEW.hp_guest,hp_guest),
    round=COALESCE(NEW.round,round) WHERE id=NEW.match_id AND state='active';
END;
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
CREATE TRIGGER IF NOT EXISTS live_authority_protect_update BEFORE UPDATE ON matches
  WHEN EXISTS(SELECT 1 FROM live_authority WHERE match_id=OLD.id AND terminal=0)
BEGIN
  SELECT RAISE(IGNORE);
END;
CREATE TRIGGER IF NOT EXISTS live_authority_protect_result BEFORE INSERT ON match_results
  WHEN EXISTS(SELECT 1 FROM live_authority WHERE match_id=NEW.match_id)
BEGIN
  SELECT RAISE(IGNORE);
END;
CREATE TRIGGER IF NOT EXISTS live_authority_protect_turn BEFORE INSERT ON turns
  WHEN EXISTS(SELECT 1 FROM live_authority WHERE match_id=NEW.match_id)
BEGIN
  SELECT RAISE(IGNORE);
END;
CREATE TRIGGER IF NOT EXISTS live_authority_protect_checkpoint BEFORE INSERT ON live_turn_checkpoints
  WHEN EXISTS(SELECT 1 FROM live_authority WHERE match_id=NEW.match_id)
BEGIN
  SELECT RAISE(IGNORE);
END;
CREATE TRIGGER IF NOT EXISTS live_authority_protect_async BEFORE INSERT ON async_matches
  WHEN EXISTS(SELECT 1 FROM live_authority WHERE match_id=NEW.id)
BEGIN
  SELECT RAISE(IGNORE);
END;

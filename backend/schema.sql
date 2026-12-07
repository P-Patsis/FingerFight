PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, registered INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL, auth_at INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS credentials(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, public_key TEXT NOT NULL, counter INTEGER NOT NULL, transports TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS challenges(id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, value TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS friends(id TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, status TEXT NOT NULL CHECK(status IN ('pending','accepted')), created INTEGER NOT NULL, CHECK(sender<>recipient));
CREATE UNIQUE INDEX IF NOT EXISTS friend_pair ON friends(min(sender,recipient),max(sender,recipient));
CREATE TABLE IF NOT EXISTS blocks(actor TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(actor,target), CHECK(actor<>target));
CREATE TABLE IF NOT EXISTS invites(id TEXT PRIMARY KEY, sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, code TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined')), expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS invites_recipient ON invites(recipient,expires);
CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, actor TEXT REFERENCES users(id) ON DELETE SET NULL, target TEXT REFERENCES users(id) ON DELETE SET NULL, reason TEXT NOT NULL, detail TEXT NOT NULL, match_id TEXT, created INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending');
CREATE TABLE IF NOT EXISTS matches(id TEXT PRIMARY KEY, host TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, guest TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, settings TEXT NOT NULL, round INTEGER NOT NULL DEFAULT 1, hp_host INTEGER NOT NULL, hp_guest INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending', winner TEXT REFERENCES users(id), created INTEGER NOT NULL, CHECK(host<>guest));
CREATE INDEX IF NOT EXISTS matches_players ON matches(host,guest,state);
CREATE TABLE IF NOT EXISTS turns(match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE, round INTEGER NOT NULL, player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, commitment TEXT NOT NULL, revealed INTEGER NOT NULL DEFAULT 0, value INTEGER, PRIMARY KEY(match_id,round,player));
CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);

-- Matchmaking leases are separate from the durable scored match. Pair allocation is one atomic batch.
CREATE TABLE IF NOT EXISTS queue_tickets(player TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, client TEXT NOT NULL, peer TEXT UNIQUE NOT NULL, joined INTEGER NOT NULL, expires INTEGER NOT NULL, ready INTEGER NOT NULL DEFAULT 0, pair_id TEXT);
CREATE TABLE IF NOT EXISTS queue_modes(ticket_peer TEXT PRIMARY KEY REFERENCES queue_tickets(peer) ON DELETE CASCADE, mode TEXT NOT NULL CHECK(mode='rps'));
CREATE INDEX IF NOT EXISTS queue_waiting ON queue_tickets(ready,pair_id,joined,expires);
CREATE TABLE IF NOT EXISTS queue_pairs(id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE, secret TEXT NOT NULL, host_peer TEXT NOT NULL, guest_peer TEXT NOT NULL, ack_host INTEGER NOT NULL DEFAULT 0, ack_guest INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'pending');

CREATE INDEX IF NOT EXISTS queue_pair_expiry ON queue_pairs(expires);

-- Server-side TURN admission cutoff. No client credentials/passwords are stored here.
CREATE TABLE IF NOT EXISTS turn_budget_windows(period_start TEXT PRIMARY KEY,period_end TEXT NOT NULL,reported_bytes INTEGER NOT NULL DEFAULT 0,checked INTEGER NOT NULL DEFAULT 0,issued INTEGER NOT NULL DEFAULT 0,blocked INTEGER NOT NULL DEFAULT 0,stopped INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS turn_credentials(username TEXT PRIMARY KEY,key_id TEXT NOT NULL,expires INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0,attempted INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS turn_revocations(username TEXT PRIMARY KEY REFERENCES turn_credentials(username) ON DELETE CASCADE,status INTEGER NOT NULL,attempted INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS turn_credential_slots(id TEXT PRIMARY KEY, expires INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS match_results(match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE, player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, digest TEXT NOT NULL, PRIMARY KEY(match_id,player));
CREATE TABLE IF NOT EXISTS invite_matches(invite_id TEXT PRIMARY KEY REFERENCES invites(id) ON DELETE CASCADE, match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS native_handoffs(id_hash TEXT PRIMARY KEY, creator TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, creator_session TEXT NOT NULL, action TEXT NOT NULL CHECK(action IN ('register','login')), challenge TEXT NOT NULL, expires INTEGER NOT NULL, verified_user TEXT REFERENCES users(id) ON DELETE CASCADE, grant_hash TEXT);
CREATE TABLE IF NOT EXISTS push_devices(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,session_hash TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,platform TEXT NOT NULL CHECK(platform IN ('web','android')),address_hash TEXT NOT NULL UNIQUE,value TEXT NOT NULL,created INTEGER NOT NULL,revoke_hash TEXT);
CREATE INDEX IF NOT EXISTS push_devices_user ON push_devices(user_id);
CREATE TABLE IF NOT EXISTS push_outbox(id TEXT PRIMARY KEY,device_id TEXT NOT NULL REFERENCES push_devices(id) ON DELETE CASCADE,invite_id TEXT NOT NULL REFERENCES invites(id) ON DELETE CASCADE,attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL,UNIQUE(device_id,invite_id));
CREATE INDEX IF NOT EXISTS push_outbox_due ON push_outbox(next_attempt);

CREATE TABLE IF NOT EXISTS contact_cards(hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,room_hash TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS contact_cards_expiry ON contact_cards(expires);

CREATE TABLE IF NOT EXISTS google_identities(subject TEXT PRIMARY KEY,user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS google_handoffs(hash TEXT PRIMARY KEY,creator TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,creator_session TEXT NOT NULL,challenge TEXT NOT NULL,nonce TEXT NOT NULL,platform TEXT NOT NULL,action TEXT NOT NULL,expires INTEGER NOT NULL,subject TEXT,grant_hash TEXT);

-- Friend request push migration. Apply this block before deploying the Worker.
CREATE TABLE IF NOT EXISTS friend_push_outbox(
  id TEXT PRIMARY KEY, device_id TEXT NOT NULL REFERENCES push_devices(id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES friends(id) ON DELETE CASCADE,
  attempts INTEGER NOT NULL DEFAULT 0, next_attempt INTEGER NOT NULL,
  UNIQUE(device_id,friend_id)
);
CREATE INDEX IF NOT EXISTS friend_push_outbox_due ON friend_push_outbox(next_attempt);
CREATE TRIGGER IF NOT EXISTS queue_friend_request_push AFTER INSERT ON friends
WHEN NEW.status='pending' BEGIN
  INSERT OR IGNORE INTO friend_push_outbox(id,device_id,friend_id,next_attempt)
  SELECT lower(hex(randomblob(16))),d.id,NEW.id,unixepoch() FROM push_devices d
  JOIN sessions s ON s.hash=d.session_hash AND s.user_id=d.user_id
  WHERE d.user_id=NEW.recipient AND s.expires>unixepoch();
END;

CREATE TABLE IF NOT EXISTS async_matches(
 id TEXT PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL DEFAULT 0,
 phase TEXT NOT NULL DEFAULT 'invite',
 answer INTEGER,
 deadline INTEGER NOT NULL,
 last_round TEXT
);
CREATE INDEX IF NOT EXISTS matches_guest_state ON matches(guest,state);
CREATE INDEX IF NOT EXISTS async_match_deadline ON async_matches(deadline);
CREATE TABLE IF NOT EXISTS async_round_history(
 match_id TEXT NOT NULL REFERENCES async_matches(id) ON DELETE CASCADE,
 round INTEGER NOT NULL,
 result TEXT NOT NULL,
 PRIMARY KEY(match_id,round)
);
CREATE TABLE IF NOT EXISTS async_push(
 id TEXT PRIMARY KEY,
 match_id TEXT NOT NULL REFERENCES async_matches(id) ON DELETE CASCADE,
 revision INTEGER NOT NULL,
 device_id TEXT NOT NULL REFERENCES push_devices(id) ON DELETE CASCADE,
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt INTEGER NOT NULL,
 UNIQUE(match_id,revision,device_id)
);

CREATE TABLE IF NOT EXISTS live_turn_checkpoints(
 match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
 player TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 settings TEXT NOT NULL,
 rounds TEXT NOT NULL,
 length INTEGER NOT NULL,
 PRIMARY KEY(match_id,player)
);

CREATE TABLE IF NOT EXISTS async_room_codes(
 code TEXT PRIMARY KEY,
 match_id TEXT NOT NULL UNIQUE,
 host TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 settings TEXT NOT NULL,
 expires INTEGER NOT NULL
);

-- Short-lived connection permissions. No photographs or private keys are stored here.
CREATE TABLE IF NOT EXISTS photo_permissions (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,
  peer_key TEXT NOT NULL,
  revision TEXT NOT NULL,
  sharing INTEGER NOT NULL,
  receiving INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  PRIMARY KEY(match_id, player_id)
);
CREATE INDEX IF NOT EXISTS photo_permissions_expiry ON photo_permissions(expires);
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

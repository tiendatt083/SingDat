CREATE TABLE room_runtime(singleton INTEGER PRIMARY KEY CHECK(singleton=1),room_id TEXT NOT NULL,directory_cleanup_pending INTEGER NOT NULL DEFAULT 0);
INSERT INTO room_runtime(singleton,room_id) SELECT 1,id FROM room LIMIT 1;
INSERT OR IGNORE INTO room_runtime(singleton,room_id,directory_cleanup_pending) SELECT 1,id,1 FROM closed_room_tombstone LIMIT 1;
CREATE INDEX session_revoke_gc ON web_sessions(revoked_at);
CREATE TABLE join_receipts(request_id TEXT PRIMARY KEY,token_hash TEXT NOT NULL,token_cipher TEXT NOT NULL,payload_hash TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE INDEX join_receipt_gc ON join_receipts(created_at);
CREATE TABLE ws_ticket_context(hash TEXT PRIMARY KEY,generation INTEGER NOT NULL,origin TEXT NOT NULL);
CREATE TABLE closed_admin_receipt(command_id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,payload_hash TEXT NOT NULL,result_version INTEGER NOT NULL,expires_at INTEGER NOT NULL);

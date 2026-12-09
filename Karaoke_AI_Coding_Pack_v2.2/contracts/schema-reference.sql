-- Reference only. Three independent SQLite-backed DO schemas; split into migrations.
-- INTEGER timestamps are UTC epoch milliseconds. SQL tested for syntax only locally;
-- DO features, FTS and migration/runtime behavior must be verified at M0/M1.
-- DIRECTORY DO
CREATE TABLE hosts(id TEXT PRIMARY KEY,credential_hash TEXT UNIQUE NOT NULL,platform TEXT NOT NULL CHECK(platform IN ('tv','windows')),label TEXT,created_at INTEGER NOT NULL,revoked_at INTEGER,active_room_id TEXT);
CREATE TABLE enrollments(id TEXT PRIMARY KEY,secret_hash TEXT UNIQUE NOT NULL,expires_at INTEGER NOT NULL,used_at INTEGER,platform TEXT);
CREATE TABLE rooms_index(room_id TEXT PRIMARY KEY,host_id TEXT NOT NULL,code TEXT NOT NULL CHECK(length(code)=6 AND code NOT GLOB '*[^0-9]*'),state TEXT NOT NULL CHECK(state IN ('pending','active','closed')),create_request_id TEXT NOT NULL,created_at INTEGER NOT NULL,closed_at INTEGER,UNIQUE(host_id,create_request_id));
CREATE UNIQUE INDEX active_code ON rooms_index(code) WHERE state IN ('pending','active');
CREATE UNIQUE INDEX active_host ON rooms_index(host_id) WHERE state IN ('pending','active');
CREATE TABLE directory_rate_buckets(scope TEXT NOT NULL,window INTEGER NOT NULL,count INTEGER NOT NULL,expires_at INTEGER NOT NULL,PRIMARY KEY(scope,window));
-- ROOM DO (one instance per room)
CREATE TABLE room(id TEXT PRIMARY KEY,host_id TEXT NOT NULL,code TEXT NOT NULL CHECK(length(code)=6 AND code NOT GLOB '*[^0-9]*'),qr_hash TEXT NOT NULL,qr_cipher TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('active','closed')),join_locked INTEGER NOT NULL DEFAULT 0 CHECK(join_locked IN (0,1)),created_at INTEGER NOT NULL,last_activity_at INTEGER NOT NULL,idle_expires_at INTEGER NOT NULL,host_last_seen INTEGER,host_generation INTEGER NOT NULL DEFAULT 0,version INTEGER NOT NULL DEFAULT 0,closed_at INTEGER,closed_reason TEXT);
CREATE TABLE closed_room_tombstone(id TEXT PRIMARY KEY,closed_at INTEGER NOT NULL,reason TEXT NOT NULL);
CREATE TABLE web_sessions(id TEXT PRIMARY KEY,token_hash TEXT UNIQUE NOT NULL,display_name TEXT NOT NULL,created_at INTEGER NOT NULL,last_seen_at INTEGER,revoked_at INTEGER,revoked_reason TEXT);
CREATE INDEX valid_web_sessions ON web_sessions(revoked_at);
CREATE TABLE queue_items(id TEXT PRIMARY KEY,video_id TEXT NOT NULL,title TEXT NOT NULL,channel TEXT NOT NULL,thumbnail_url TEXT,duration_ms INTEGER,metadata_fetched_at INTEGER NOT NULL,added_by TEXT NOT NULL,position INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('waiting','current')),created_at INTEGER NOT NULL);
CREATE UNIQUE INDEX queue_wait_position ON queue_items(position) WHERE status='waiting';
CREATE UNIQUE INDEX queue_one_current ON queue_items(status) WHERE status='current';
CREATE TABLE playback(singleton INTEGER PRIMARY KEY CHECK(singleton=1),current_item_id TEXT,playback_id TEXT,desired TEXT NOT NULL,observed TEXT NOT NULL,pos_ms INTEGER NOT NULL DEFAULT 0,duration_ms INTEGER,observed_at INTEGER,instruction_id TEXT,generation INTEGER NOT NULL,error_code TEXT);
CREATE TABLE commands(actor_id TEXT NOT NULL,command_id TEXT NOT NULL,payload_hash TEXT NOT NULL,result_code TEXT NOT NULL,result_version INTEGER NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(actor_id,command_id));
CREATE INDEX command_gc ON commands(created_at);
CREATE TABLE ws_tickets(hash TEXT PRIMARY KEY,actor_id TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('host','web')),expires_at INTEGER NOT NULL,used_at INTEGER);
CREATE TABLE room_rate_buckets(scope TEXT NOT NULL,window INTEGER NOT NULL,count INTEGER NOT NULL,expires_at INTEGER NOT NULL,PRIMARY KEY(scope,window));
-- SEARCH QUOTA DO (single per Google project)
CREATE TABLE catalog_songs(id TEXT PRIMARY KEY,title TEXT NOT NULL,artist TEXT NOT NULL,normalized_title TEXT NOT NULL,normalized_artist TEXT NOT NULL,provenance TEXT NOT NULL);
CREATE INDEX catalog_title_idx ON catalog_songs(normalized_title);
CREATE INDEX catalog_artist_idx ON catalog_songs(normalized_artist);
CREATE VIRTUAL TABLE catalog_fts USING fts5(song_id UNINDEXED,normalized_title,normalized_artist,tokenize='unicode61');
CREATE TABLE search_cache(cache_key TEXT PRIMARY KEY,request_json TEXT NOT NULL,ids_json TEXT NOT NULL,fetched_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,last_used_at INTEGER NOT NULL);
CREATE INDEX search_gc ON search_cache(expires_at,last_used_at);
CREATE TABLE video_metadata(video_id TEXT PRIMARY KEY,title TEXT NOT NULL,channel TEXT NOT NULL,thumbnail_url TEXT,duration_ms INTEGER,embeddable INTEGER,fetched_at INTEGER NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX video_gc ON video_metadata(expires_at);
CREATE TABLE playlists(playlist_id TEXT PRIMARY KEY,label TEXT NOT NULL,source_url TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1);
CREATE TABLE playlist_cache(playlist_id TEXT NOT NULL,page_key TEXT NOT NULL,ids_json TEXT NOT NULL,next_token TEXT,fetched_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,PRIMARY KEY(playlist_id,page_key));
CREATE INDEX playlist_gc ON playlist_cache(expires_at);
CREATE TABLE quota_daily(day_pt TEXT PRIMARY KEY,search_attempts INTEGER NOT NULL DEFAULT 0,other_units INTEGER NOT NULL DEFAULT 0,blocked_until INTEGER);
CREATE TABLE upstream_leases(cache_key TEXT PRIMARY KEY,attempt_id TEXT UNIQUE NOT NULL,expires_at INTEGER NOT NULL);
CREATE TABLE search_rate_buckets(scope TEXT NOT NULL,window INTEGER NOT NULL,count INTEGER NOT NULL,expires_at INTEGER NOT NULL,PRIMARY KEY(scope,window));
-- Cap, lifecycle, cross-DO saga, token authorization and TTL are transactional service invariants, not only SQL constraints.
-- Queue reorder: use temporary offset / transactional reindex to avoid unique collision.
-- On close delete credentials/queue/player and retain minimal separate tombstone; do not retain encrypted QR.

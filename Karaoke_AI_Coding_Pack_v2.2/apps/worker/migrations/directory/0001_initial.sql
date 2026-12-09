CREATE TABLE hosts(id TEXT PRIMARY KEY,credential_hash TEXT UNIQUE NOT NULL,platform TEXT NOT NULL CHECK(platform IN ('tv','windows')),label TEXT,created_at INTEGER NOT NULL,revoked_at INTEGER,active_room_id TEXT);
CREATE TABLE enrollments(id TEXT PRIMARY KEY,secret_hash TEXT UNIQUE NOT NULL,expires_at INTEGER NOT NULL,used_at INTEGER,platform TEXT);
CREATE TABLE rooms_index(room_id TEXT PRIMARY KEY,host_id TEXT NOT NULL,code TEXT NOT NULL CHECK(length(code)=6 AND code NOT GLOB '*[^0-9]*'),state TEXT NOT NULL CHECK(state IN ('pending','active','closed')),create_request_id TEXT NOT NULL,created_at INTEGER NOT NULL,closed_at INTEGER,UNIQUE(host_id,create_request_id));
CREATE UNIQUE INDEX active_code ON rooms_index(code) WHERE state IN ('pending','active');
CREATE UNIQUE INDEX active_host ON rooms_index(host_id) WHERE state IN ('pending','active');
CREATE TABLE directory_rate_buckets(scope TEXT NOT NULL,window INTEGER NOT NULL,count INTEGER NOT NULL,expires_at INTEGER NOT NULL,PRIMARY KEY(scope,window));

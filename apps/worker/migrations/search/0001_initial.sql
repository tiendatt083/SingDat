CREATE TABLE catalog_songs(id TEXT PRIMARY KEY,title TEXT NOT NULL,artist TEXT NOT NULL,normalized_title TEXT NOT NULL,normalized_artist TEXT NOT NULL,provenance TEXT NOT NULL);
CREATE INDEX catalog_title_idx ON catalog_songs(normalized_title);
CREATE INDEX catalog_artist_idx ON catalog_songs(normalized_artist);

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

ALTER TABLE queue_items ADD COLUMN metadata_embeddable INTEGER CHECK(metadata_embeddable IN (0,1));
CREATE INDEX queue_metadata_gc ON queue_items(metadata_fetched_at);
CREATE TABLE playback_runtime(singleton INTEGER PRIMARY KEY CHECK(singleton=1),auto_skip_streak INTEGER NOT NULL DEFAULT 0 CHECK(auto_skip_streak BETWEEN 0 AND 2));
INSERT INTO playback_runtime VALUES(1,0);
CREATE TABLE command_intents(actor_id TEXT NOT NULL,command_id TEXT NOT NULL,payload_hash TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('pending','failed')),error_code TEXT,error_status INTEGER,created_at INTEGER NOT NULL,PRIMARY KEY(actor_id,command_id));
CREATE INDEX command_intent_gc ON command_intents(created_at);
CREATE TABLE player_reports(report_id TEXT PRIMARY KEY,payload_hash TEXT NOT NULL,result_version INTEGER NOT NULL,created_at INTEGER NOT NULL);
CREATE INDEX player_report_gc ON player_reports(created_at);

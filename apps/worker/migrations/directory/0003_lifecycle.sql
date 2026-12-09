CREATE INDEX pending_room_reconcile ON rooms_index(state,created_at);
CREATE INDEX closed_index_gc ON rooms_index(state,closed_at);
CREATE TABLE operator_commands(command_id TEXT PRIMARY KEY,host_id TEXT NOT NULL,created_at INTEGER NOT NULL);

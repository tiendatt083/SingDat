CREATE INDEX ws_ticket_expiry ON ws_tickets(expires_at);
CREATE INDEX tombstone_gc ON closed_room_tombstone(closed_at);
CREATE INDEX room_rate_gc ON room_rate_buckets(expires_at);

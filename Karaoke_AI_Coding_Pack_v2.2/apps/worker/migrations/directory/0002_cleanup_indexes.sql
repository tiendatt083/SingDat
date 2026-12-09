CREATE INDEX enrollments_expiry ON enrollments(expires_at);
CREATE INDEX directory_rate_gc ON directory_rate_buckets(expires_at);

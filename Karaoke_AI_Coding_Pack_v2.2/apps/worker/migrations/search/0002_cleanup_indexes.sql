CREATE INDEX upstream_lease_expiry ON upstream_leases(expires_at);
CREATE INDEX search_rate_gc ON search_rate_buckets(expires_at);

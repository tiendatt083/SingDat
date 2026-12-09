import { ApiFault } from '../service';
import type { Sql } from '../storage/migrations';
export type RateTable = 'directory_rate_buckets' | 'room_rate_buckets' | 'search_rate_buckets';
// Call within the authority's transaction. Expired buckets are deleted in bounded batches.
export function charge(sql: Sql, table: RateTable, scope: string, now: number, windowMs: number, limit: number): void {
  const window = Math.floor(now / windowMs);
  const expires = (window + 1) * windowMs;
  const count = sql.exec<{ count: number }>(`SELECT count FROM ${table} WHERE scope=? AND window=?`, scope, window).toArray()[0]?.count ?? 0;
  if (count >= limit) throw new ApiFault(429, 'RATE_LIMITED', expires - now);
  sql.exec(`INSERT INTO ${table}(scope,window,count,expires_at) VALUES(?,?,1,?) ON CONFLICT(scope,window) DO UPDATE SET count=count+1`, scope, window, expires);
  sql.exec(`DELETE FROM ${table} WHERE rowid IN (SELECT rowid FROM ${table} WHERE expires_at<=? LIMIT 100)`, now);
}
export function refund(sql: Sql, table: RateTable, scope: string, now: number, windowMs: number): void {
  sql.exec(`UPDATE ${table} SET count=MAX(0,count-1) WHERE scope=? AND window=?`, scope, Math.floor(now / windowMs));
}

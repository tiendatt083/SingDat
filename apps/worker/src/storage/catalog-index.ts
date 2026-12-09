import ftsSql from '../../migrations/search/catalog_fts.sql';
import type { Sql, Storage } from './migrations';

export type CatalogIndexMode = 'fts5' | 'prefix';
export function initializeCatalogIndex(storage: Storage, sql: Sql = storage.sql): CatalogIndexMode {
  return storage.transactionSync(() => {
    sql.exec('CREATE TABLE IF NOT EXISTS _storage_capabilities(name TEXT PRIMARY KEY,value TEXT NOT NULL)');
    const saved = sql.exec<{ value: string }>("SELECT value FROM _storage_capabilities WHERE name='catalog-index'").toArray()[0];
    if (saved?.value === 'fts5' || saved?.value === 'prefix') return saved.value;
    if (saved) throw new Error('INVALID_CATALOG_CAPABILITY');
    let mode: CatalogIndexMode = 'fts5';
    try { sql.exec(ftsSql); }
    catch (error) {
      if (!(error instanceof Error) || !/no such module:\s*fts5/i.test(error.message)) throw error;
      mode = 'prefix';
    }
    sql.exec("INSERT INTO _storage_capabilities(name,value) VALUES('catalog-index',?)", mode);
    return mode;
  });
}
export function prefixUpperBound(prefix: string): string | null {
  const chars = Array.from(prefix);
  for (let index = chars.length - 1; index >= 0; index--) {
    const point = chars[index]?.codePointAt(0);
    if (point !== undefined && point < 0x10ffff) return chars.slice(0, index).join('') + String.fromCodePoint(point + 1);
  }
  return null;
}
export type CatalogCandidate = { id: string; title: string; artist: string };

// Storage compatibility primitive, not the M3 suggestion/ranking service.
export function catalogPrefixCandidates(sql: Sql, prefix: string, mode: CatalogIndexMode): CatalogCandidate[] {
  if (!prefix.trim() || Array.from(prefix).length > 120) return [];
  if (mode === 'fts5') {
    const match = prefix.trim().split(/\s+/).map(token => `"${token.replace(/"/g, '""')}"*`).join(' AND ');
    return sql.exec<CatalogCandidate>('SELECT c.id,c.title,c.artist FROM catalog_fts JOIN catalog_songs c ON c.id=catalog_fts.song_id WHERE catalog_fts MATCH ? ORDER BY c.normalized_title,c.id LIMIT 100', match).toArray();
  }
  const upper = prefixUpperBound(prefix);
  const range = (column: 'normalized_title' | 'normalized_artist'): string => `${column} >= ?${upper === null ? '' : ` AND ${column} < ?`}`;
  const bindings = upper === null ? [prefix, prefix] : [prefix, upper, prefix, upper];
  return sql.exec<CatalogCandidate>(`WITH titles AS (SELECT id,title,artist,normalized_title FROM catalog_songs WHERE ${range('normalized_title')} ORDER BY normalized_title,id LIMIT 100), artists AS (SELECT id,title,artist,normalized_title FROM catalog_songs WHERE ${range('normalized_artist')} ORDER BY normalized_artist,id LIMIT 100) SELECT id,title,artist FROM (SELECT * FROM titles UNION SELECT * FROM artists) ORDER BY normalized_title,id LIMIT 100`, ...bindings).toArray();
}

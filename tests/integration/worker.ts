// TEST-ONLY entrypoint. Never imported by the production Worker or UI.
import { DurableObject } from 'cloudflare:workers';
import app from '../../apps/worker/src/index';
import { applyMigrations, migrationsFor } from '../../apps/worker/src/storage/migrations';
import type { Sql, StorageScope } from '../../apps/worker/src/storage/migrations';
import { initializeCatalogIndex, catalogPrefixCandidates } from '../../apps/worker/src/storage/catalog-index';
export { DirectoryDO, RoomDO, SearchQuotaDO } from '../../apps/worker/src/durable-objects';
export default app;

export class MigrationHarness extends DurableObject {
  fetch(request: Request): Response {
    const path = new URL(request.url).pathname;
    const sql = this.ctx.storage.sql;
    if(path==='/upgrade-v3/room'){
      const migrations=migrationsFor('room');applyMigrations(this.ctx.storage,migrations.slice(0,3),1000);
      sql.exec("INSERT INTO room(id,host_id,code,qr_hash,qr_cipher,status,created_at,last_activity_at,idle_expires_at,host_generation,version) VALUES('migration-room','migration-host','000123','fixture-hash','fixture-cipher','active',1000,1000,3601000,7,12)");
      sql.exec("INSERT INTO queue_items VALUES('migration-item','M7lc1UVf-VE','TEST ONLY Original','Fixture channel','https://i.ytimg.com/vi/M7lc1UVf-VE/default.jpg',200000,1000,'Test',0,'current',1000)");
      sql.exec("INSERT INTO playback(singleton,current_item_id,playback_id,desired,observed,pos_ms,observed_at,instruction_id,generation) VALUES(1,'migration-item','migration-playback','paused','paused',12345,9000,'migration-instruction',7)");
      sql.exec("INSERT INTO commands VALUES('migration-host','migration-command','hash-only','accepted',12,1000)");
      applyMigrations(this.ctx.storage,migrations,2000);applyMigrations(this.ctx.storage,migrations,3000);
      return Response.json({versions:sql.exec('SELECT version FROM _schema_migrations ORDER BY version').toArray(),queue:sql.exec('SELECT id,title,metadata_fetched_at,metadata_embeddable FROM queue_items').toArray(),playback:sql.exec('SELECT playback_id,desired,observed,pos_ms,generation FROM playback').one(),runtime:sql.exec('SELECT auto_skip_streak FROM playback_runtime').one(),command:sql.exec('SELECT result_version FROM commands').one()});
    }
    if (path.startsWith('/upgrade/') || path.startsWith('/upgrade-v2/')) {
      const scope = path.split('/')[2] as StorageScope;
      const migrations = migrationsFor(scope);
      applyMigrations(this.ctx.storage, migrations.slice(0, path.startsWith('/upgrade-v2/') ? 2 : 1), 1000);
      if (scope === 'directory') sql.exec("INSERT INTO hosts(id,credential_hash,platform,created_at) VALUES('fixture','test-only-hash','tv',1)");
      else if (scope === 'room') { sql.exec("INSERT INTO commands VALUES('fixture','test-command','test-payload','ok',1,1)"); sql.exec("INSERT INTO room(id,host_id,code,qr_hash,qr_cipher,status,created_at,last_activity_at,idle_expires_at) VALUES('fixture-room','fixture-host','000123','fixture-hash','fixture-cipher','active',1,1,3600001)"); }
      else { sql.exec("INSERT INTO catalog_songs VALUES('fixture','TEST ONLY','Test','fixture','test','synthetic test fixture')"); if(path.startsWith('/upgrade-v2/')) {sql.exec("INSERT INTO video_metadata VALUES('M7lc1UVf-VE','Original fixture','Fixture channel','https://i.ytimg.com/vi/M7lc1UVf-VE/default.jpg',10000,1,1000,1728001000)");sql.exec('INSERT INTO search_cache VALUES(?,?,?,?,?,?)','fixture-cache','{}','["M7lc1UVf-VE"]',1000,1728001000,1000);}}
      applyMigrations(this.ctx.storage, migrations, 2000);
      applyMigrations(this.ctx.storage, migrations, 3000);
      const table = scope === 'directory' ? 'hosts' : scope === 'room' ? 'commands' : 'catalog_songs';
      return Response.json({ versions: sql.exec('SELECT version,applied_at FROM _schema_migrations ORDER BY version').toArray(), rows: sql.exec(`SELECT COUNT(*) AS count FROM ${table}`).one(), indexes: sql.exec("SELECT name FROM sqlite_master WHERE type='index'").toArray(), ...(scope === 'room' ? { terminalIdentity: sql.exec('SELECT room_id FROM room_runtime').toArray() } : {}), ...(scope==='search'?{cacheRows:sql.exec('SELECT ids_json,fetched_at,expires_at FROM search_cache').toArray(),refs:sql.exec('SELECT COUNT(*) AS count FROM cache_refs').one(),usage:sql.exec('SELECT videos,queries FROM cache_usage').one()}:{} ) });
    }
    if (path === '/rollback') {
      const migrations = migrationsFor('room');
      applyMigrations(this.ctx.storage, migrations.slice(0, 1), 1000);
      let rejected = false;
      try { applyMigrations(this.ctx.storage, [migrations[0]!, { version: 2, name: 'broken-test', checksum: 'test-only', sql: 'CREATE TABLE must_rollback(id TEXT); INSERT INTO does_not_exist VALUES(1);' }], 2000); }
      catch { rejected = true; }
      return Response.json({ rejected, versions: sql.exec('SELECT version FROM _schema_migrations').toArray(), rolledBack: sql.exec("SELECT name FROM sqlite_master WHERE name='must_rollback'").toArray() });
    }
    if (path === '/drift') {
      const migrations = migrationsFor('room');
      applyMigrations(this.ctx.storage, migrations, 1000);
      let drift = false; let downgrade = false;
      try { applyMigrations(this.ctx.storage, [{ ...migrations[0]!, checksum: 'modified-test-only' }, migrations[1]!], 2000); } catch { drift = true; }
      try { applyMigrations(this.ctx.storage, migrations.slice(0, 1), 2000); } catch { downgrade = true; }
      return Response.json({ drift, downgrade, versions: sql.exec('SELECT version FROM _schema_migrations').toArray() });
    }
    applyMigrations(this.ctx.storage, migrationsFor('search'), 1000);
    const optionalFts: Sql = {
      exec: (query: string, ...bindings: SqlStorageValue[]) => {
        if (query.startsWith('CREATE VIRTUAL TABLE')) throw new Error(path === '/unknown-index-error' ? 'SQLITE_FULL test only' : 'no such module: fts5');
        return sql.exec(query, ...bindings);
      }
    };
    if (path === '/unknown-index-error') {
      let rejected = false;
      try { initializeCatalogIndex(this.ctx.storage, optionalFts); } catch { rejected = true; }
      return Response.json({ rejected, capabilities: sql.exec("SELECT name FROM sqlite_master WHERE name='_storage_capabilities'").toArray() });
    }
    const mode = initializeCatalogIndex(this.ctx.storage, path === '/fallback' ? optionalFts : sql);
    this.ctx.storage.transactionSync(() => {
      for (let index = 0; index < 150; index++) {
        const id = `fixture-${String(index).padStart(3, '0')}`;
        sql.exec('INSERT INTO catalog_songs VALUES(?,?,?,?,?,?)', id, 'TEST FIXTURE ONLY', 'Test artist', `cat doi fixture ${id}`, 'test artist', 'synthetic compatibility fixture');
        if (mode === 'fts5') sql.exec('INSERT INTO catalog_fts VALUES(?,?,?)', id, `cat doi fixture ${id}`, 'test artist');
      }
    });
    const bounded = catalogPrefixCandidates(sql, 'cat doi', mode);
    const hostile = catalogPrefixCandidates(sql, "' OR 1=1 --", mode);
    const longPrefix = 'a'.repeat(80);
    sql.exec('INSERT INTO catalog_songs VALUES(?,?,?,?,?,?)', 'long-fixture', 'TEST LONG ONLY', 'Test', longPrefix + ' title', 'test', 'synthetic test');
    const longResult = mode === 'prefix' ? catalogPrefixCandidates(sql, longPrefix, mode) : [];
    return Response.json({ mode, count: bounded.length, hostileCount: hostile.length, totalRows: sql.exec('SELECT COUNT(*) AS count FROM catalog_songs').one(), longPrefixCount: longResult.length, plan: sql.exec('EXPLAIN QUERY PLAN SELECT id FROM catalog_songs WHERE normalized_title >= ? AND normalized_title < ? LIMIT 100', 'cat', 'cau').toArray(), persistedMode: initializeCatalogIndex(this.ctx.storage) });
  }
}

import directory1 from '../../migrations/directory/0001_initial.sql';
import directory2 from '../../migrations/directory/0002_cleanup_indexes.sql';
import directory3 from '../../migrations/directory/0003_lifecycle.sql';
import room1 from '../../migrations/room/0001_initial.sql';
import room2 from '../../migrations/room/0002_cleanup_indexes.sql';
import room3 from '../../migrations/room/0003_lifecycle.sql';
import room4 from '../../migrations/room/0004_queue_player.sql';
import search1 from '../../migrations/search/0001_initial.sql';
import search2 from '../../migrations/search/0002_cleanup_indexes.sql';
import search3 from '../../migrations/search/0003_search_service.sql';
import manifest from '../../migrations/manifest.json';

export interface Migration { readonly version: number; readonly name: string; readonly sql: string; readonly checksum: string }
export type Storage = Pick<DurableObjectStorage, 'sql' | 'transactionSync'>;
export type Sql = Pick<SqlStorage, 'exec'>;
type Applied = { version: number; name: string; checksum: string };
const sqlByScope = { directory: [directory1, directory2, directory3], room: [room1, room2, room3, room4], search: [search1, search2, search3] };
export type StorageScope = keyof typeof sqlByScope;

export function migrationsFor(scope: StorageScope): readonly Migration[] {
  return manifest[scope].map((entry, index) => {
    const sql = sqlByScope[scope][index];
    if (!sql) throw new Error('MIGRATION_MANIFEST_INVALID');
    return { version: entry.version, name: entry.name, checksum: entry.sha256, sql };
  });
}
export function applyMigrations(storage: Storage, migrations: readonly Migration[], now: number): void {
  storage.transactionSync(() => {
    storage.sql.exec('CREATE TABLE IF NOT EXISTS _schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL,checksum TEXT NOT NULL,applied_at INTEGER NOT NULL)');
    const applied = storage.sql.exec<Applied>('SELECT version,name,checksum FROM _schema_migrations ORDER BY version').toArray();
    for (const row of applied) {
      const expected = migrations.find(item => item.version === row.version);
      if (!expected || expected.checksum !== row.checksum || expected.name !== row.name) throw new Error('MIGRATION_DRIFT_OR_DOWNGRADE');
    }
    let previous = 0;
    for (const migration of migrations) {
      if (migration.version !== previous + 1) throw new Error('MIGRATION_VERSION_GAP');
      previous = migration.version;
      if (applied.some(row => row.version === migration.version)) continue;
      storage.sql.exec(migration.sql);
      storage.sql.exec('INSERT INTO _schema_migrations(version,name,checksum,applied_at) VALUES(?,?,?,?)', migration.version, migration.name, migration.checksum, now);
    }
  });
}

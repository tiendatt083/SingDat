import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const directory = 'apps/worker/migrations';
const scopes = ['directory', 'room', 'search'];
const sha = sql => createHash('sha256').update(sql).digest('hex');
const clean = sql => sql.replace(/^--[^\r\n]*$/gm, '').trim() + '\n';

async function referenceParts() {
  const text = await readFile('contracts/schema-reference.sql', 'utf8');
  const parts = text.split(/-- (?:DIRECTORY DO|ROOM DO \(one instance per room\)|SEARCH QUOTA DO \(single per Google project\))\r?\n/).slice(1);
  if (parts.length !== 3) throw new Error('Reference schema boundaries changed');
  const fts = parts[2].match(/^CREATE VIRTUAL TABLE catalog_fts[^\r\n]+/m)?.[0];
  if (!fts) throw new Error('Reference FTS definition missing');
  parts[2] = parts[2].replace(fts, '');
  return { parts: parts.map(clean), fts: fts + '\n' };
}
export async function verifyMigrations() {
  const manifest = JSON.parse(await readFile(`${directory}/manifest.json`, 'utf8'));
  const reference = await referenceParts();
  for (const [index, scope] of scopes.entries()) {
    let version = 1;
    for (const item of manifest[scope]) {
      if (item.version !== version++ || !/^\d{4}_[a-z_]+\.sql$/.test(item.file)) throw new Error(`Invalid migration sequence in ${scope}`);
      const actual = await readFile(`${directory}/${scope}/${item.file}`, 'utf8');
      if (sha(actual) !== item.sha256) throw new Error(`Migration drift: ${scope}/${item.file}`);
      if (item.version === 1 && actual !== reference.parts[index]) throw new Error(`Initial ${scope} schema differs from reference`);
    }
  }
  const fts = await readFile(`${directory}/search/catalog_fts.sql`, 'utf8');
  if (fts !== reference.fts || sha(fts) !== manifest.ftsSha256) throw new Error('FTS definition drift');
  return manifest;
}
async function initialize() {
  const reference = await referenceParts();
  const manifest = {};
  for (const [index, scope] of scopes.entries()) {
    await mkdir(`${directory}/${scope}`, { recursive: true });
    await writeFile(`${directory}/${scope}/0001_initial.sql`, reference.parts[index], { flag: 'wx' });
    const indexSql = await readFile(`${directory}/${scope}/0002_cleanup_indexes.sql`, 'utf8');
    manifest[scope] = [
      { version: 1, name: 'initial', file: '0001_initial.sql', sha256: sha(reference.parts[index]) },
      { version: 2, name: 'cleanup_indexes', file: '0002_cleanup_indexes.sql', sha256: sha(indexSql) }
    ];
  }
  await writeFile(`${directory}/search/catalog_fts.sql`, reference.fts, { flag: 'wx' });
  manifest.ftsSha256 = sha(reference.fts);
  await writeFile(`${directory}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--init')) await initialize();
  await verifyMigrations();
  console.log('M1 migration provenance verified: 3 isolated schemas, v1→v2, optional FTS definition.');
}

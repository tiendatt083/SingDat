import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

await mkdir('.test-dist', { recursive: true });
await mkdir('docs/evidence/M8', { recursive: true });
await build({ entryPoints: ['tests/integration/worker.ts'], outfile: '.test-dist/worker.mjs', bundle: true, platform: 'browser', format: 'esm', target: 'es2022', external: ['cloudflare:workers'], loader: { '.sql': 'text' } });
const mf = new Miniflare(convertV4MiniflareOptions({
  name: 'm1-integration', modules: true, scriptPath: '.test-dist/worker.mjs', compatibilityDate: '2026-12-03', unsafeInspectDurableObjects: true,
  durableObjects: Object.fromEntries([['DIRECTORY','DirectoryDO'],['ROOM','RoomDO'],['SEARCH_QUOTA','SearchQuotaDO'],['HARNESS','MigrationHarness']].map(([binding,className]) => [binding,{className,useSQLite:true}])),
  bindings: { ENVIRONMENT: 'production', TEST_PROVIDER: 'true' },
  serviceBindings: { ASSETS: request => {
    const path = new URL(request.url).pathname;
    if (path === '/' || path === '/index.html') return new Response('<!doctype html><title>M1 STATIC TEST FIXTURE ONLY</title>', { headers: { 'Content-Type': 'text/html' } });
    if (path === '/assets/test.js') return new Response('export const fixture=true;', { headers: { 'Content-Type': 'application/javascript' } });
    return new Response('Test fixture missing', { status: 404 });
  } }
}));
const results = [];
async function check(id, callback) {
  try { const observed = await callback(); results.push({ id, status: 'PASS', observed }); console.log(`PASS ${id}: ${JSON.stringify(observed)}`); }
  catch (error) { results.push({ id, status: 'FAIL', error: error.message }); console.error(`FAIL ${id}: ${error.message}`); process.exitCode = 1; }
}
async function scenario(name,path) {
  const namespace = await mf.getDurableObjectNamespace('HARNESS');
  const response = await namespace.get(namespace.idFromName(name)).fetch('https://fixture.invalid'+path);
  assert.equal(response.status,200);
  return response.json();
}
try {
  await check('M1-I01 regression: production DO isolation and latest bootstrap', async () => {
    const output = {};
    for (const [binding,className,ownTable] of [['DIRECTORY','DirectoryDO','hosts'],['ROOM','RoomDO','queue_items'],['SEARCH_QUOTA','SearchQuotaDO','catalog_songs']]) {
      const namespace = await mf.getDurableObjectNamespace(binding);
      const response = await namespace.get(namespace.idFromName('bootstrap')).fetch('https://internal.invalid/');
      assert.equal(response.status,503); assert.equal((await response.json()).ok,false);
      const storage = await mf.unsafeGetDurableObjectStorage('m1-integration',className,{name:'bootstrap'});
      const tables = (await storage.exec("SELECT name FROM sqlite_master WHERE type='table'")).map(row=>row.name);
      assert.ok(tables.includes(ownTable));
      for(const other of ['hosts','queue_items','catalog_songs'].filter(table=>table!==ownTable)) assert.ok(!tables.includes(other));
      assert.deepEqual((await storage.exec('SELECT version FROM _schema_migrations ORDER BY version')).map(row=>row.version),className==='RoomDO'?[1,2,3,4]:[1,2,3]);
      output[className] = tables;
    }
    return output;
  });
  await check('M1-I02 regression: v1 to latest upgrades preserve data and are idempotent', async () => {
    const output = {};
    for (const scope of ['directory','room','search']) {
      const data = await scenario(`upgrade-${scope}`,`/upgrade/${scope}`);
      assert.deepEqual(data.versions,[{version:1,applied_at:1000},{version:2,applied_at:2000},{version:3,applied_at:2000},...(scope==='room'?[{version:4,applied_at:2000}]:[])]);
      assert.equal(data.rows.count,1); output[scope]=data;
    }
    return output;
  });
  await check('M2-MIGRATION v2 to v3 preserves data and backfills room identity', async () => {
    const output = {};
    for (const scope of ['directory', 'room']) {
      const data = await scenario(`m2-upgrade-v2-${scope}`, `/upgrade-v2/${scope}`);
      assert.deepEqual(data.versions, [{version:1,applied_at:1000},{version:2,applied_at:1000},{version:3,applied_at:2000},...(scope==='room'?[{version:4,applied_at:2000}]:[])]);
      assert.equal(data.rows.count,1);
      if(scope==='room')assert.deepEqual(data.terminalIdentity,[{room_id:'fixture-room'}]);
      output[scope]={versions:data.versions,preservedRows:data.rows.count,identityBackfill:scope==='room'};
    }
    return output;
  });
  await check('M3-MIGRATION Search v2 to v3 keeps membership TTL and backfills refs/usage',async()=>{
    const data=await scenario('m3-upgrade-v2-search','/upgrade-v2/search');
    assert.deepEqual(data.versions,[{version:1,applied_at:1000},{version:2,applied_at:1000},{version:3,applied_at:2000}]);
    assert.deepEqual(data.cacheRows,[{ids_json:'["M7lc1UVf-VE"]',fetched_at:1000,expires_at:1728001000}]);assert.equal(data.refs.count,1);assert.deepEqual(data.usage,{videos:1,queries:1});return{v2DataAndDeadlinePreserved:true,derivedReferencesBackfilled:true,usageBackfilled:true};
  });
  await check('M1-I03 failed upgrade rolls back DDL and migration version', async () => {
    const data = await scenario('rollback','/rollback');
    assert.equal(data.rejected,true); assert.deepEqual(data.versions,[{version:1}]); assert.deepEqual(data.rolledBack,[]); return data;
  });
  await check('M4-MIGRATION Room v3 to v4 preserves current identity, paused position and command receipts',async()=>{
    const data=await scenario('m4-upgrade-v3-room','/upgrade-v3/room');assert.deepEqual(data.versions,[{version:1},{version:2},{version:3},{version:4}]);
    assert.deepEqual(data.queue,[{id:'migration-item',title:'TEST ONLY Original',metadata_fetched_at:1000,metadata_embeddable:null}]);
    assert.deepEqual(data.playback,{playback_id:'migration-playback',desired:'paused',observed:'paused',pos_ms:12345,generation:7});assert.deepEqual(data.runtime,{auto_skip_streak:0});assert.equal(data.command.result_version,12);return{v3IdentityAndPositionPreserved:true,metadataNotInvented:true,receiptPreserved:true,v4Idempotent:true};
  });
  await check('M1-I04 migration drift and downgrade rejected', async () => {
    const data = await scenario('drift','/drift');
    assert.equal(data.drift,true); assert.equal(data.downgrade,true); assert.deepEqual(data.versions,[{version:1},{version:2},{version:3},{version:4}]); return data;
  });
  for (const [path,mode,id] of [['/fts','fts5','M1-I05 FTS5'],['/fallback','prefix','M1-I06 forced missing FTS module with real SQL fallback']]) {
    await check(id,async () => {
      const data = await scenario(mode,path);
      assert.equal(data.mode,mode); assert.equal(data.persistedMode,mode); assert.equal(data.count,100); assert.equal(data.hostileCount,0); assert.equal(data.totalRows.count,151);
      assert.ok(JSON.stringify(data.plan).includes('catalog_title_idx'));
      if(mode==='prefix') assert.equal(data.longPrefixCount,1);
      return {...data,capabilityFailureSimulated:mode==='prefix',storage:'real SQLite-backed DO in local workerd'};
    });
  }
  await check('M1-I07 storage errors do not silently select fallback', async () => {
    const data = await scenario('unknown-error','/unknown-index-error');
    assert.equal(data.rejected,true); assert.deepEqual(data.capabilities,[]); return data;
  });
  await check('M1-I08 API and WS never return SPA or fixture success', async () => {
    const statuses = {};
    for (const path of ['/api/v1/rooms','/api/v1/rooms/test/search','/ws/rooms/test']) {
      const response = await mf.dispatchFetch('https://karaoke.test'+path,{method:'POST',headers:{Accept:'text/html',Origin:'https://karaoke.test'}});
      assert.equal(response.status,401); assert.ok(response.headers.get('content-type').includes('application/json'));
      assert.equal((await response.json()).error.code,'UNAUTHENTICATED'); statuses[path]=response.status;
    }
    const debug = await mf.dispatchFetch('https://karaoke.test/__test/fixture'); assert.equal(debug.status,404);
    return {statuses,publicTestRoute:debug.status,mockBindingIgnored:true};
  });
  await check('M1-I09 health security headers and origin guard', async () => {
    const response = await mf.dispatchFetch('https://karaoke.test/api/v1/health');
    assert.deepEqual(await response.json(),{ok:true,data:{status:'ok',version:'2.2.0-m8'}});
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.headers.get('referrer-policy'),'strict-origin-when-cross-origin');
    assert.ok(response.headers.get('content-security-policy').includes("object-src 'none'"));
    const denied = await mf.dispatchFetch('https://karaoke.test/api/v1/health',{headers:{Origin:'https://other.invalid'}});
    assert.equal(denied.status,403); return {healthStatus:response.status,foreignOriginStatus:denied.status};
  });
  await check('M1-I10 SPA fallback only for navigation routes', async () => {
    const route = await mf.dispatchFetch('https://karaoke.test/room/test',{headers:{Accept:'text/html'}});
    assert.equal(route.status,200); assert.ok((await route.text()).includes('STATIC TEST FIXTURE'));
    const missing = await mf.dispatchFetch('https://karaoke.test/assets/missing.js',{headers:{Accept:'text/html'}});
    assert.equal(missing.status,404); assert.ok(!(await missing.text()).includes('<!doctype html>'));
    const asset = await mf.dispatchFetch('https://karaoke.test/assets/test.js'); assert.equal(asset.status,200);
    return {navigation:route.status,missingAsset:missing.status,existingAsset:asset.status};
  });
} finally {
  await mf.dispose();
  await writeFile('docs/evidence/M8/scaffold-regression-results.json',JSON.stringify({atUTC:new Date().toISOString(),runtime:'local Miniflare/workerd SQLite DO, explicit synthetic fixtures only',results},null,2));
}

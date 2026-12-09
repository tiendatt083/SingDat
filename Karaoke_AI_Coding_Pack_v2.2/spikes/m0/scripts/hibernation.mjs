import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
await build({ entryPoints: ['src/worker.ts'], outfile: 'dist/worker.mjs', bundle: true, format: 'esm', platform: 'browser', target: 'es2022', external: ['cloudflare:workers'], loader: { '.sql': 'text' } });
// Miniflare 5 uses a new config representation. Match Wrangler's pinned adapter.
const mf = new Miniflare(convertV4MiniflareOptions({
  name: 'm0-hibernation', modules: true, scriptPath: 'dist/worker.mjs', compatibilityDate: '2026-12-03',
  durableObjects: { DIRECTORY: { className: 'DirectorySpike', useSQLite: true }, ROOM: { className: 'RoomSpike', useSQLite: true }, SEARCH_QUOTA: { className: 'SearchQuotaSpike', useSQLite: true } },
  bindings: { M0_LOCAL_ONLY: 'true' },
  serviceBindings: { ASSETS: () => new Response('M0 no assets', { status: 404 }) }
}));
const results = [];
let socket;
try {
  const response = await mf.dispatchFetch('http://localhost/probe/room/ws', { headers: { Origin: 'http://localhost', Upgrade: 'websocket' } });
  assert.equal(response.status, 101);
  socket = response.webSocket; socket.accept();
  const exchange = message => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WebSocket message timeout')), 10000);
    socket.addEventListener('message', event => { clearTimeout(timer); resolve(String(event.data)); }, { once: true });
    socket.send(message);
  });
  const before = JSON.parse(await exchange('probe'));
  await mf.unsafeEvictDurableObject('m0-hibernation', 'RoomSpike', { name: 'm0-isolated-fixture', webSockets: 'hibernate' });
  assert.equal(await exchange('ping'), 'pong');
  const after = JSON.parse(await exchange('probe'));
  assert.notEqual(before.instanceId, after.instanceId);
  assert.equal(before.sequence, 1); assert.equal(after.sequence, 2);
  assert.equal(after.scope, 'm0-fixture');
  results.push({ id: 'M0-WS-02', status: 'PASS', observed: { before, after, sameSocket: true, forcedLocalEviction: true, cloudHibernationMeasured: false } });
  console.log(JSON.stringify(results, null, 2));
} catch (error) { results.push({ id: 'M0-WS-02', status: 'FAIL', error: error.message }); console.error(error); process.exitCode = 1; }
finally { socket?.close(); await mf.dispose(); await writeFile('evidence/hibernation-results.json', JSON.stringify({ atUTC: new Date().toISOString(), results }, null, 2)); }

import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import WebSocket from 'ws';
import { base, headers, startRuntime, probe } from './runtime.mjs';
const results = [];
async function check(id, run) {
  try { const observed = await run(); results.push({ id, status: 'PASS', observed }); console.log(`PASS ${id}: ${JSON.stringify(observed)}`); }
  catch (error) { results.push({ id, status: 'FAIL', error: error.message }); console.error(`FAIL ${id}: ${error.message}`); process.exitCode = 1; }
}
let runtime = await startRuntime('wrangler-integration');
try {
  await check('M0-DO-01 separate-reference-schemas', async () => {
    const expected = { directory: 'hosts', room: 'queue_items', search: 'catalog_fts' };
    const observed = {};
    for (const [kind, table] of Object.entries(expected)) {
      const state = await probe(`/probe/${kind}/state`);
      assert.deepEqual(state.schemaVersion, [{ version: 1 }]);
      const tables = state.tables.map(row => row.name);
      assert.ok(tables.includes(table));
      for (const [other, otherTable] of Object.entries(expected)) if (other !== kind) assert.ok(!tables.includes(otherTable));
      observed[kind] = { tables, sqliteVersion: state.sqliteVersion };
    }
    return observed;
  });
  let counterBeforeRestart;
  await check('M0-DO-02 atomic-concurrency-rollback', async () => {
    const before = await probe('/probe/room/state');
    const initial = before.probe.find(row => row.key === 'counter')?.value || 0;
    const values = await Promise.all(Array.from({ length: 12 }, () => probe('/probe/room/increment', 'POST')));
    assert.deepEqual(values.map(row => row.value).sort((a,b) => a-b), Array.from({ length: 12 }, (_, i) => initial+i+1));
    assert.deepEqual((await probe('/probe/room/rollback', 'POST')).rows, []);
    counterBeforeRestart = initial + 12;
    return { concurrentCommits: 12, rolledBackRows: 0, counterBeforeRestart };
  });
  await check('M0-DO-03 fts-and-forced-indexed-fallback', async () => {
    const result = await probe('/probe/search/fts', 'POST');
    assert.deepEqual(result.fts, [{ song_id: 'm0-fixture' }]);
    assert.deepEqual(result.fallback, [{ id: 'm0-fixture' }]);
    assert.ok(JSON.stringify(result.plan).includes('catalog_title_idx'));
    return result;
  });
  await check('M0-DO-04 real-local-alarm', async () => {
    await probe('/probe/room/alarm', 'POST');
    const end = Date.now() + 15000;
    while (Date.now() < end) {
      const state = await probe('/probe/room/state');
      if (state.probe.some(row => row.key === 'alarm' && row.value >= 1)) return { observedAlarm: true, simulatedClock: false };
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    throw new Error('alarm did not fire');
  });
  await check('M0-WS-01 hibernation-api-attachment-auto-response-reconnect', async () => {
    const observations = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const socket = new WebSocket(base.replace('http:', 'ws:') + '/probe/room/ws', { origin: base, handshakeTimeout: 5000 });
      try {
        await once(socket, 'open');
        const exchange = async message => {
          const result = once(socket, 'message', { signal: AbortSignal.timeout(5000) });
          socket.send(message); return String((await result)[0]);
        };
        assert.equal(await exchange('ping'), 'pong');
        const first = JSON.parse(await exchange('probe'));
        const second = JSON.parse(await exchange('probe'));
        assert.equal(first.scope, 'm0-fixture'); assert.equal(second.sequence, 2);
        const state = await probe('/probe/room/state'); assert.equal(state.sockets, 1);
        observations.push({ attempt, autoResponse: 'pong', attachmentSequence: second.sequence });
      } finally { socket.close(); await once(socket, 'close'); }
    }
    return { observations, transport: 'local WS', realEvictionVerified: false, TLSVerified: false };
  });
  await check('M0-SEC-01 local-origin-and-diagnostic-guards', async () => {
    const foreign = await fetch(base + '/probe/room/state', { headers: { Origin: 'https://attacker.invalid' } });
    const missing = await fetch(base + '/probe/room/state');
    const mutation = await fetch(base + '/probe/room/increment', { method: 'POST', headers: { Origin: base } });
    const nullOrigin = await fetch(base + '/probe/room/state', { headers: { Origin: 'null' } });
    const health = await fetch(base + '/health');
    assert.deepEqual([foreign.status, missing.status, mutation.status, nullOrigin.status], [403,403,403,403]);
    assert.equal(health.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.ok(health.headers.get('content-security-policy').includes("object-src 'none'"));
    return { denied: [foreign.status, missing.status, mutation.status, nullOrigin.status], productionAuthTested: false };
  });
  await check('M0-DO-05 process-restart-persists-sql-and-migration', async () => {
    assert.ok(counterBeforeRestart !== undefined);
    await runtime.stop();
    runtime = await startRuntime('wrangler-restart');
    const state = await probe('/probe/room/state');
    assert.equal(state.probe.find(row => row.key === 'counter').value, counterBeforeRestart);
    assert.deepEqual(state.schemaVersion, [{ version: 1 }]);
    return { counter: counterBeforeRestart, schemaVersion: 1 };
  });
} finally {
  await runtime.stop();
  await writeFile('evidence/integration-results.json', JSON.stringify({ atUTC: new Date().toISOString(), environment: 'local Wrangler/workerd, synthetic compatibility fixtures only', results }, null, 2));
}

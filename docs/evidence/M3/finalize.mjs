import assert from 'node:assert/strict';
import { readFile, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { createServer } from 'node:net';

const root = 'docs/evidence/M3';
const json = async name => JSON.parse(await readFile(`${root}/${name}.json`, 'utf8'));
const inventory = await json('inventory');
const baseline = await json('baseline-M2-inventory');
const before = new Map(baseline.source.map(file => [file.path, file]));
const current = new Map(inventory.source.map(file => [file.path, file]));
for (const file of [...inventory.source, ...inventory.artifacts]) {
  const hash = createHash('sha256').update(await readFile(file.path)).digest('hex');
  assert.equal(hash, file.sha256, `Hash drift: ${file.path}`);
}
assert.equal(baseline.source.filter(file => !current.has(file.path)).length, 0);
const reasons = new Map(Object.entries({
  './.github/workflows/ci.yml': 'Collect isolated M3 evidence in CI; remote workflow not run.',
  './apps/worker/migrations/manifest.json': 'Register additive Search v3 checksum.',
  './apps/worker/migrations/search/0003_search_service.sql': 'Search catalog, cache refs/usage, quota, lease receipts and cleanup schema.',
  './apps/worker/package.json': 'Pin Fuse.js 7.5.0 for bounded catalog ranking.',
  './apps/worker/src/authority/room.ts': 'Authenticate search handoff and recheck lifecycle after await; activity once.',
  './apps/worker/src/authority/search.ts': 'Implement SearchQuotaDO authority and operator endpoints.',
  './apps/worker/src/durable-objects.ts': 'Export real SearchQuotaDO instead of schema-only authority.',
  './apps/worker/src/index.ts': 'Wire authenticated search and operator routes, preserving idempotency header.',
  './apps/worker/src/providers/types.ts': 'Typed search, metadata and selected playlist provider interface.',
  './apps/worker/src/providers/youtube.ts': 'Official fixed HTTPS adapter with bounded parser and sanitized errors.',
  './apps/worker/src/search/cache.ts': 'Persistent TTL/cache membership/ref invalidation, caps, cleanup and L1.',
  './apps/worker/src/search/catalog.ts': 'Atomic provenance catalog import and bounded FTS/fuzzy suggestions.',
  './apps/worker/src/search/lru.ts': 'Byte-bounded non-sliding expiring LRU.',
  './apps/worker/src/search/quota.ts': 'PT daily separate quota buckets and atomic reservation helpers.',
  './apps/worker/src/security/rate.ts': 'Support Search authority rate bucket table.',
  './apps/worker/src/service.ts': 'Private singleton search authority and safe public error message forwarding.',
  './apps/worker/src/storage/migrations.ts': 'Bundle Search v3 SQL migration.',
  './docs/09_TRACEABILITY.md': 'Append actual M3 FR/module/API/evidence mappings and limits.',
  './docs/ADR-0004-M3-SEARCH.md': 'Record search/cache/quota choices, official sources and limits.',
  './docs/IMPLEMENTATION_STATUS.md': 'Record M3 backend completion, evidence and partial acceptance blockers.',
  './docs/M3_REPORT.md': 'Mandatory milestone report, changes, commands, test IDs, screenshots and blockers.',
  './docs/M3_SETUP.md': 'Reproduction and owner import/config/recovery runbook.',
  './package-lock.json': 'Reproducible M3 package metadata and Fuse.js pinned resolution.',
  './package.json': 'Mark backend milestone version 2.2.0-m3.',
  './packages/contracts/src/index.ts': 'Runtime validation for confirmation, partial/ordinary quota and owner playlists.',
  './packages/core/src/catalog.ts': 'CSV parsing/validation, provenance and bounded catalog token helpers.',
  './packages/core/src/index.ts': 'Export search/catalog helpers and M3 health version.',
  './packages/core/src/search.ts': 'Canonical query, accent fold and local filter/page helpers.',
  './README.md': 'Describe implemented M3 backend and remaining shell/data/provider limits.',
  './scripts/dev-smoke.mjs': 'Record actual M3 dev health/assets smoke evidence.',
  './scripts/e2e.mjs': 'Record built M3 shell regressions/screenshots; retain explicit scaffold scope.',
  './scripts/integration.mjs': 'Run schema, room and search DO suites.',
  './scripts/inventory.mjs': 'Capture M3 source/build hashes and actual Fuse.js version.',
  './scripts/local-worker.mjs': 'Recognize M3 health version for local runner readiness.',
  './scripts/record.ps1': 'Record commands and exit codes in M3 evidence without changing M2 logs.',
  './scripts/room-integration.mjs': 'Preserve M2 regression evidence separately in M3.',
  './scripts/scaffold-integration.mjs': 'Add Search v2-to-v3 upgrade and backfill assertions.',
  './scripts/search-admin.mjs': 'Offline CSV validation and explicitly approved operator import/config CLI.',
  './scripts/search-integration.mjs': '26 Search DO scenarios with explicit fixture call counts and clock/restart evidence.',
  './scripts/security.mjs': 'Scan M3 and assert production excludes search fixtures and native SQLite drivers.',
  './tests/fixtures/youtube.ts': 'Adapt explicit M1 test provider to typed extended interface.',
  './tests/integration/m3-worker.ts': 'Isolated test subclasses/fetcher with fake clock and lower caps; no production import.',
  './tests/integration/worker.ts': 'Provide explicit pre-v3 cached records for migration tests.',
  './tests/unit/search.test.ts': 'Seven normalization/cache/CSV/PT/provider contract unit cases.',
  './vitest.config.ts': 'Keep current milestone unit evidence in M3.'
}));
const changes = inventory.source.filter(file => before.get(file.path)?.sha256 !== file.sha256).map(file => {
  assert.ok(reasons.has(file.path), `Missing change reason: ${file.path}`);
  return { path: file.path, change: before.has(file.path) ? 'modified' : 'created', beforeSHA256: before.get(file.path)?.sha256 ?? null, afterSHA256: file.sha256, reason: reasons.get(file.path) };
});
const protectedFiles = baseline.source.filter(file => /^(?:\.\/(?:AGENTS\.md|MASTER_PROMPT\.md|schema-reference\.sql|config\.example\.json)$|\.\/(?:seed|prompts|docs\/ui)\/|\.\/docs\/0[1-8][^/]*\.md$|\.\/apps\/worker\/migrations\/(?:directory|room)\/|\.\/apps\/worker\/migrations\/search\/000[12]_)/.test(file.path));
for (const file of protectedFiles) assert.equal(current.get(file.path)?.sha256, file.sha256, `Protected spec or prior migration modified: ${file.path}`);
await writeFile(`${root}/changed-files.json`, JSON.stringify({ atUTC: new Date().toISOString(), comparison: 'SHA256 against preserved M2 inventory, no Git commit available', changes, removed: [], protectedSourceFilesVerified: protectedFiles.length, evidence: 'docs/evidence/M3/** generated separately; prior milestone evidence not regenerated' }, null, 2));

const unit = await json('unit-results');
assert.equal(unit.numPassedTests, 28); assert.equal(unit.numFailedTests, 0); assert.equal(unit.success, true);
const counts = {};
for (const [name, expected] of [['scaffold-regression-results',12], ['room-integration-results',28], ['search-integration-results',26], ['e2e-results',4]]) {
  const result = await json(name);
  assert.equal(result.results.length, expected, name);
  assert.ok(result.results.every(test => test.status === 'PASS'), name);
  counts[name] = expected;
}
assert.equal((await json('search-integration-results')).actualYouTubeApiCalled, false);
assert.equal((await json('security-results')).status, 'PASS');
assert.equal((await json('dev-smoke')).status, 'PASS');
const commands = (await readFile(`${root}/commands.jsonl`, 'utf8')).replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(line => JSON.parse(line.replace(/^\uFEFF/, '')));
for (const label of ['npm-ci','migrations-final','lint-verified','typecheck-final','unit-final','build-final','integration-final','e2e-final','dev-smoke','catalog-validate-sample','security-final','inventory-final']) assert.equal(commands.findLast(row => row.label === label)?.exitCode, 0, label);
for (const label of ['catalog-invalid','catalog-sample-guard','playlists-approval-guard']) assert.equal(commands.findLast(row => row.label === label)?.exitCode, 2, label);
const socket = createServer();
await new Promise((resolvePromise,reject) => { socket.once('error',reject); socket.listen(8877,'127.0.0.1',resolvePromise); });
await new Promise((resolvePromise,reject) => socket.close(error => error ? reject(error) : resolvePromise()));
const summary = { atUTC: new Date().toISOString(), clientDate:'2026-12-08', clientTimezone:'Asia/Saigon', milestone:'M3 only', gitSHA:null, localBackendChecks:'PASS', acceptance:'PARTIAL', unitPassed:28, integrationPassed:66, integrationSearchPassed:26, integrationRoomRegressionPassed:28, integrationSchemaPassed:12, browserShellRegressionPassed:4, security:'PASS within documented heuristic scope', devSmoke:'PASS; own process stopped; port 8877 bindable', sourceFiles:inventory.source.length, buildArtifacts:inventory.artifacts.length, changedSourceFiles:changes.length, protectedSourceFilesVerified:protectedFiles.length, screenshots:7, actualYouTubeApiCalled:false, realCatalogCoverage:'BLOCKED owner dataset/provenance approval; seed sample only', realPlaylistCoverage:'BLOCKED owner configuration', actualFreeAccountBenchmark:'NOT TESTED', CI:'NOT RUN remotely', G0:'PARTIAL/BLOCKED physical/native/provider/cloud checks', G1:'PARTIAL remote CI/native checks pending', G2:'PARTIAL whole-system acceptance', M4:'NOT STARTED', deployed:false, pushed:false, paidUpgrade:false, nextPrompt:'prompts/04_M4_QUEUE_PLAYER_REALTIME.md, only after separate owner instruction' };
await writeFile(`${root}/summary.json`, JSON.stringify(summary,null,2));
let checkedLinks=0;
for (const path of ['README.md','docs/M3_REPORT.md','docs/M3_SETUP.md','docs/ADR-0004-M3-SEARCH.md','docs/IMPLEMENTATION_STATUS.md','docs/09_TRACEABILITY.md']) {
  const source = await readFile(path,'utf8');
  for (const match of source.matchAll(/\]\(([^)]+)\)/g)) {
    const href=match[1]; if (/^(?:https?:|#|mailto:)/.test(href)) continue;
    await access(resolve(dirname(path),href.split('#')[0])); checkedLinks++;
  }
}
console.log(JSON.stringify({...summary, checkedLocalDocumentationLinks:checkedLinks},null,2));

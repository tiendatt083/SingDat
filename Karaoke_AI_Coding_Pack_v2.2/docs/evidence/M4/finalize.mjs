// Handover evidence verifier only. Run from repository root; does not build, deploy or call providers.
import assert from 'node:assert/strict';
import {readFile,writeFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname,resolve} from 'node:path';
import {createServer} from 'node:net';
const root='docs/evidence/M4';
const json=async name=>JSON.parse(await readFile(`${root}/${name}.json`,'utf8'));
const inventory=await json('inventory'),baseline=await json('baseline-M3-inventory');
const before=new Map(baseline.source.map(file=>[file.path,file])),current=new Map(inventory.source.map(file=>[file.path,file]));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
for(const file of [...inventory.source,...inventory.artifacts])assert.equal(sha(await readFile(file.path)),file.sha256,`Hash drift: ${file.path}`);
assert.deepEqual(inventory.versions,baseline.versions,'Unexpected external SDK/dependency version change');
const removed=baseline.source.filter(file=>!current.has(file.path));assert.equal(removed.length,0);
const reasons=new Map(Object.entries({
 './.github/workflows/ci.yml':'Collect M4 validation evidence; root runners now include playback suites. Remote CI not run.',
 './apps/worker/migrations/manifest.json':'Register checksum of additive Room v4 queue/player migration.',
 './apps/worker/migrations/room/0004_queue_player.sql':'Queue metadata status, playback runtime and bounded command/report dedupe tables/indexes.',
 './apps/worker/src/authority/room.ts':'Authoritative HTTP commands, atomic advance/reorder, actual host report validation, progress/error/TTL/idempotency/rechecks.',
 './apps/worker/src/authority/search.ts':'Private official metadata verification and definitive video invalidation before queue advance.',
 './apps/worker/src/http.ts':'Validate optional safe conflict snapshot in the error envelope.',
 './apps/worker/src/index.ts':'Command header UUID consistency and explicit host-only player CSP/connect policy.',
 './apps/worker/src/service.ts':'Forward safe error snapshots and Vietnamese queue/player diagnostics.',
 './apps/worker/src/storage/migrations.ts':'Bundle Room v4 SQL without changing prior migrations.',
 './docs/09_TRACEABILITY.md':'Append actual M4 FR/module/API/test evidence with scope limits.',
 './docs/ADR-0005-M4-PLAYBACK.md':'Record authority, receipts, progress, transport, player policy and native limits.',
 './docs/IMPLEMENTATION_STATUS.md':'Record M4 completion/local results and remaining partial native/provider/cloud gates.',
 './docs/M4_REPORT.md':'Mandatory milestone report with changes, commands/exits, failures, test IDs, screenshots and blockers.',
 './docs/M4_SETUP.md':'Local reproduction and HTTP/client/native integration instructions, no credentials.',
 './package-lock.json':'Pin root M4 metadata and existing workspace dependency edges; no external version changes.',
 './package.json':'Mark backend milestone version 2.2.0-m4.',
 './packages/api-client/src/index.ts':'Export room/realtime transport and CSPRNG UUID helper; carry typed conflict snapshots.',
 './packages/api-client/src/realtime.ts':'Ticket/WS reconnect, heartbeat, timeout, merge/resync/terminal and no offline command replay.',
 './packages/api-client/src/room.ts':'Typed authenticated HTTP snapshot/ticket/command/report with bounded streaming response and timeout.',
 './packages/contracts/src/index.ts':'Desired type, optional conflict snapshot and strict instruction/IFrame report error mapping.',
 './packages/core/src/index.ts':'Export queue reducer/types and M4 build version.',
 './packages/core/src/queue.ts':'Pure first/FIFO/reorder/remove/priority/playNow/skip/pause/resume queue transitions.',
 './packages/host-ui/package.json':'Add host-only playback subpath and player workspace dependency.',
 './packages/host-ui/src/playback.css':'Shared host ticker/player/controls layout with visible focus, no overlays.',
 './packages/host-ui/src/playback.tsx':'Actual host playback controls/status/errors connected to official session and canonical commands.',
 './packages/player/package.json':'Declare api-client workspace integration dependency.',
 './packages/player/src/index.ts':'Typed production adapter observations/control API and official/session exports, no fake adapter.',
 './packages/player/src/official.ts':'Single official IFrame, real-origin/referrer, bounded autoplay/gesture, visibility/network/error and actual observation adapter.',
 './packages/player/src/session.ts':'Reconcile authoritative snapshot and forward matching observations; coalesce without dropping recovered playing.',
 './README.md':'Describe M4 backend/shared surface and remaining launcher/provider/native/cloud scope.',
 './scripts/dev-smoke.mjs':'Record current M4 actual dev health/assets and stop owned process.',
 './scripts/e2e.mjs':'Record M4 shell regressions then run production playback browser fixture suite.',
 './scripts/integration.mjs':'Run schema/room/search/playback suites in dependency order.',
 './scripts/inventory.mjs':'Write current source/build/version hashes to M4 evidence.',
 './scripts/local-worker.mjs':'Recognize M4 health version and keep local runtime evidence separate.',
 './scripts/playback-e2e.mjs':'Four meaningful browser flows with intercepted official script/embed/API/WS and trusted mouse/keyboard events.',
 './scripts/playback-integration.mjs':'22 real local DO scenarios with explicit provider counts, clocks, concurrency, auth, restart and fault evidence.',
 './scripts/record.ps1':'Record exact current milestone commands, timestamps and exit codes without overwriting M3 logs.',
 './scripts/room-integration.mjs':'Keep M2 regressions in M4 evidence, account for additive queue column and implemented stale409 instead of deferred503.',
 './scripts/scaffold-integration.mjs':'Expect actual Room v4 and prove v3-to-v4 queue/playback/receipt preservation.',
 './scripts/search-integration.mjs':'Record unchanged M3 search regressions separately under M4.',
 './scripts/security.mjs':'Scan current text/production bundles, assert fixture isolation, official player APIs and strict host-only CSP.',
 './scripts/vite-shared.ts':'Allow official player domains only for host HTML; keep Web without player frame permissions.',
 './tests/browser/m4-harness.css':'External stylesheet for the explicitly labeled test harness under strict CSP.',
 './tests/browser/m4-harness.tsx':'Test-only renderer of actual host component/client; not a production route.',
 './tests/fixtures/player.ts':'Explicit synthetic player adapter for unit tests only.',
 './tests/integration/m2-worker.ts':'Avoid noisy expected Zod logs in isolated regression fixture, preserve unexpected error diagnostics.',
 './tests/integration/m4-worker.ts':'Test-only native socket instrumentation and shared-invalidation fault injection.',
 './tests/integration/worker.ts':'Add actual SQLite DO Room v3-to-v4 upgrade preservation fixture.',
 './tests/unit/playback.test.ts':'18 meaningful reducer/HTTP/merge/reconnect/session/error/cookie/coalescing cases.',
 './vitest.config.ts':'Write current milestone unit evidence to M4.'
}));
const changes=inventory.source.filter(file=>before.get(file.path)?.sha256!==file.sha256).map(file=>{
 assert.ok(reasons.has(file.path),`Missing reason for ${file.path}`);
 return{path:file.path,change:before.has(file.path)?'modified':'created',beforeSHA256:before.get(file.path)?.sha256??null,afterSHA256:file.sha256,reason:reasons.get(file.path)};
});
const protectedFiles=baseline.source.filter(file=>/^(?:\.\/(?:AGENTS\.md|MASTER_PROMPT\.md|contracts\/schema-reference\.sql|contracts\/config\.example\.json)$|\.\/(?:seed|prompts|docs\/ui)\/|\.\/docs\/0[1-8][^/]*\.md$|\.\/apps\/worker\/migrations\/(?:directory|room|search)\/)/.test(file.path));
for(const file of protectedFiles)assert.equal(current.get(file.path)?.sha256,file.sha256,`Protected source changed: ${file.path}`);
await writeFile(`${root}/changed-files.json`,JSON.stringify({atUTC:new Date().toISOString(),comparison:'SHA256 against preserved M3 inventory; source pack has no Git commit',changes,removed:[],protectedSourceFilesVerified:protectedFiles.length,evidence:'docs/evidence/M4/** is generated separately; M0-M3 evidence not regenerated'},null,2));
const unit=await json('unit-results');assert.equal(unit.numPassedTests,46);assert.equal(unit.numFailedTests,0);assert.equal(unit.success,true);
const counts={};
for(const[name,expected]of[['scaffold-regression-results',13],['room-integration-results',28],['search-integration-results',26],['playback-integration-results',22],['e2e-results',4],['playback-e2e-results',4]]){
 const result=await json(name);assert.equal(result.results.length,expected,name);assert.ok(result.results.every(test=>test.status==='PASS'),name);counts[name]=expected;
}
assert.equal((await json('search-integration-results')).actualYouTubeApiCalled,false);
assert.equal((await json('playback-integration-results')).actualYouTubePlayback,false);
assert.equal((await json('playback-e2e-results')).actualYouTubePlayback,false);
assert.equal((await json('security-results')).status,'PASS');assert.equal((await json('dev-smoke')).status,'PASS');
const commands=(await readFile(`${root}/commands.jsonl`,'utf8')).replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(line=>JSON.parse(line.replace(/^\uFEFF/,'')));
for(const label of ['lockfile','npm-ci','migrations-final','lint-handover','typecheck-verified','unit-verified','build-verified','integration-final','e2e-generation','player-visual-verified','dev-smoke','security-verified','inventory-handover'])assert.equal(commands.findLast(command=>command.label===label)?.exitCode,0,label);
const socket=createServer();await new Promise((resolvePromise,reject)=>{socket.once('error',reject);socket.listen(8877,'127.0.0.1',resolvePromise);});await new Promise((resolvePromise,reject)=>socket.close(error=>error?reject(error):resolvePromise()));
const screenshots=['player-fixture-1280','player-fixture-1920','player-fixture-153','player-fixture-offline','web-390','web-768','web-1440','tv-1280','tv-1920','windows-1280','web-offline-test'].map(name=>`${root}/screenshots/${name}.png`);
const hashRecords=[];
for(const path of [...screenshots,...['unit-results','scaffold-regression-results','room-integration-results','search-integration-results','playback-integration-results','e2e-results','playback-e2e-results','security-results','dev-smoke'].map(name=>`${root}/${name}.json`),'.test-dist/m4-worker.mjs','.test-dist/m4-harness.js','.test-dist/m4-harness.css','.test-dist/m4-core.mjs']){
 const bytes=await readFile(path);hashRecords.push({path,bytes:bytes.length,sha256:sha(bytes),scope:path.startsWith('.test-dist/')?'test-only compiled fixture, never production distribution':'final evidence'});
}
await writeFile(`${root}/evidence-manifest.json`,JSON.stringify({atUTC:new Date().toISOString(),records:hashRecords,note:'Source/product build hashes are in inventory.json. Commands/summary/handover log are excluded from self-referential hashing.'},null,2));
const summary={atUTC:new Date().toISOString(),clientDate:'2026-12-08',clientTimezone:'Asia/Saigon',milestone:'M4 only',gitSHA:null,localChecks:'PASS',acceptance:'PARTIAL',unitPassed:46,integrationPassed:89,integrationPlayBackPassed:22,integrationSearchRegressionPassed:26,integrationRoomRegressionPassed:28,integrationSchemaPassed:13,browserPassed:8,browserPlaybackFixturePassed:4,browserShellRegressionPassed:4,sourceFiles:inventory.source.length,buildArtifacts:inventory.artifacts.length,changedSourceFiles:changes.length,createdSourceFiles:changes.filter(file=>file.change==='created').length,modifiedSourceFiles:changes.filter(file=>file.change==='modified').length,protectedSourceFilesVerified:protectedFiles.length,finalScreenshots:11,finalScreenshotsVisuallyInspected:true,security:'PASS within documented heuristic scope',devSmoke:'PASS; owned process stopped; port8877 bindable',actualYouTubeDataApiCalled:false,actualYouTubePlayback:false,actualSoundVideoMoreThan60m:'NOT TESTED; fake61m through actual report HTTP only',actualCloudflareDeployment:false,CI:'NOT RUN remotely',G0:'PARTIAL/BLOCKED native identity/device/provider/cloud',G1:'PARTIAL remote CI/native checks pending',G2:'PARTIAL whole-system acceptance; local backend portions passed',G3G4:'NOT PASSED full UI/native/provider/deployment',M5:'NOT STARTED',pushed:false,paidUpgrade:false,newServiceRegistered:false,nextPrompt:'prompts/05_M5_TV_APP.md only after separate owner instruction',fixtures:'Explicit test-only provider/adapters/clock/intercepted script/embed/API/WS; never real-media proof'};
await writeFile(`${root}/summary.json`,JSON.stringify(summary,null,2));
let checkedLocalDocumentationLinks=0;
for(const path of ['README.md','docs/M4_REPORT.md','docs/M4_SETUP.md','docs/ADR-0005-M4-PLAYBACK.md','docs/IMPLEMENTATION_STATUS.md','docs/09_TRACEABILITY.md']){
 const source=await readFile(path,'utf8');
 for(const match of source.matchAll(/\]\(([^)]+)\)/g)){
  const href=match[1];if(/^(?:https?:|#|mailto:)/.test(href))continue;
  await access(resolve(dirname(path),href.split('#')[0]));checkedLocalDocumentationLinks++;
 }
}
await access(summary.nextPrompt.split(' only ')[0]);
console.log(JSON.stringify({...summary,checkedLocalDocumentationLinks},null,2));

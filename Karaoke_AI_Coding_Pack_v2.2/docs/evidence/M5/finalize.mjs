// Evidence verifier only; run from repository root. Does not build/deploy/call providers.
import assert from 'node:assert/strict';
import {readFile,writeFile,access,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {resolve,dirname} from 'node:path';
const root='docs/evidence/M5',json=async name=>JSON.parse(await readFile(`${root}/${name}.json`,'utf8')),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const inventory=await json('inventory'),baseline=await json('baseline-M4-inventory');
assert.equal(sha(await readFile(`${root}/baseline-M4-inventory.json`)),sha(await readFile('docs/evidence/M4/inventory.json')),'Preserve M4 inventory');
const before=new Map(baseline.source.map(file=>[file.path,file])),current=new Map(inventory.source.map(file=>[file.path,file]));
for(const file of [...inventory.source,...inventory.artifacts])assert.equal(sha(await readFile(file.path)),file.sha256,`Source/artifact hash drift: ${file.path}`);
assert.deepEqual(inventory.versions,baseline.versions,'Installed external dependency versions changed');
assert.equal(baseline.source.filter(file=>!current.has(file.path)).length,0,'Source files removed');
const reason={
 './.github/workflows/ci.yml':'M5 evidence destination, full TV browser and packaging checks; remote CI not run.',
 './apps/tv/index.html':'Replace scaffold document title, retain strict CSP/referrer.',
 './apps/tv/src/main.tsx':'Launch actual TV host UI and platform; polyfills first, no auto room/search.',
 './apps/tv/src/polyfills.ts':'Provide globals needed by pinned dependencies on Chromium69 target.',
 './apps/tv/tizen/config.xml.template':'Tizen5.5 local candidate manifest, least privilege and explicit origins; identity gate pending.',
 './apps/tv/tizen/icon.png':'Original deterministic512px launcher PNG artwork.',
 './apps/tv/tizen/package.example.json':'Null owner origin/SDK identity; no invented registration.',
 './apps/worker/src/index.ts':'Host-only CSP QR data URL and official thumbnail origins; auth/Origin remain strict.',
 './docs/09_TRACEABILITY.md':'Append M5 actual modules/API/test paths and native limits.',
 './docs/ADR-0006-M5-TV.md':'Document TV architecture/storage/legacy strategy and unresolved native surface.',
 './docs/IMPLEMENTATION_STATUS.md':'Record M5 local checks and physical/native BLOCKED gate, stop before M6.',
 './docs/M5_COMPATIBILITY.md':'Separate browser/build evidence from T26/T27/T28/T36 device proof.',
 './docs/M5_REPORT.md':'Mandatory changes/commands/exits/tests/screenshots/failures/blockers report.',
 './docs/M5_SETUP.md':'Reproduce local checks and conditional owner packaging/device protocol.',
 './package-lock.json':'Root version and existing workspace dependency edges; installed external version audit unchanged.',
 './package.json':'Version M5 and explicit TV testing/prepare/package commands.',
 './packages/api-client/src/host.ts':'Bounded typed host HTTP facade; no operator credentials/retries/fixtures.',
 './packages/api-client/src/index.ts':'Export the host facade for TV.',
 './packages/core/src/index.ts':'Update service/build version to M5.',
 './packages/host-ui/package.json':'Expose TV app and declare existing qrcode/contracts workspace dependencies.',
 './packages/host-ui/src/playback.tsx':'Use latest visibility when asynchronous player creation completes.',
 './packages/host-ui/src/tv.css':'Safe TV typography/focus/layout/scroll and outside-player controls at720/1080.',
 './packages/host-ui/src/tv.tsx':'H00-H08 real API/realtime/QR/search/queue/admin/settings/errors/terminal integration.',
 './packages/platform/package.json':'Export TV-specific platform adapter separately.',
 './packages/platform/src/tv.ts':'Encrypted origin storage/lifecycle and D-pad/Back/IME/modal focus graph.',
 './README.md':'Current TV implementation, run commands and incomplete native/cloud gates.',
 './scripts/build.mjs':'Build TV host assets and accurately label scaffold/native limits.',
 './scripts/dev-smoke.mjs':'Write current smoke evidence to M5.',
 './scripts/e2e.mjs':'Keep Web/Desktop shell regressions, use full TV suite in place of obsolete TV scaffold test.',
 './scripts/inventory.mjs':'Write M5 source/product/version hash inventory.',
 './scripts/local-worker.mjs':'Current-version readiness and M5 owned-process logs.',
 './scripts/package-tv.ps1':'Sign only using existing SDK/profile/config; never create account/cert/install.',
 './scripts/playback-e2e.mjs':'Preserve M4 player regressions and emit current evidence under M5.',
 './scripts/playback-integration.mjs':'Preserve M4 DO regressions and emit current evidence under M5.',
 './scripts/prepare-tv.mjs':'Validate real owner inputs/build origin and safe output before staging unsigned candidate.',
 './scripts/record.ps1':'Record command timestamps/arguments/exits/logs under M5 without overwriting history.',
 './scripts/room-integration.mjs':'Preserve M2 regression assertions, output under M5.',
 './scripts/scaffold-integration.mjs':'Keep schema/FTS/security checks, expect current health version, output under M5.',
 './scripts/search-integration.mjs':'Preserve M3 hardTTL/quota/catalog regressions, output under M5.',
 './scripts/security.mjs':'M5 production graph/secret/CSP/TV manifest/storage heuristic scan.',
 './scripts/tv-e2e.mjs':'Actual built TV UI against local SQLite DO routes; isolated provider/player/WS transport fixtures.',
 './scripts/tv-icon.mjs':'Reproduce original launcher PNG without external service.',
 './scripts/tv-package-config.mjs':'Strict HTTPS/SDK ID/manifest validation; reject missing or unsafe identity.',
 './scripts/tv-package-test.mjs':'Source/template/PNG/polyfill/no-fixture checks, no SDK validation claim.',
 './scripts/tv-preflight.ps1':'Read-only SDK/PATH/profile/device availability evidence, no private cert scan.',
 './scripts/vite-shared.ts':'Host-only QR/official-thumbnail CSP with existing chrome69 target.',
 './tests/fixtures/tv-player.mjs':'Explicit TEST ONLY intercepted IFrame API; no actual media/audio.',
 './tests/unit/tv.test.ts':'Host facade auth/response/stream/fetch binding/suggest/search-key regression tests.',
 './types/assets.d.ts':'Strict minimal declaration of qrcode browser API used by TV.',
 './vitest.config.ts':'Write current unit evidence to M5.'
};
const changes=inventory.source.filter(file=>before.get(file.path)?.sha256!==file.sha256).map(file=>{assert.ok(reason[file.path],`Missing reason for changed file ${file.path}`);return{path:file.path,change:before.has(file.path)?'modified':'created',beforeSha256:before.get(file.path)?.sha256??null,afterSha256:file.sha256,reason:reason[file.path]};});
const protectedFiles=baseline.source.filter(file=>/^(?:\.\/(?:AGENTS\.md|MASTER_PROMPT\.md|contracts\/schema-reference\.sql|contracts\/config\.example\.json)$|\.\/(?:seed|prompts|docs\/ui)\/|\.\/docs\/0[1-8][^/]*\.md$|\.\/apps\/worker\/migrations\/|\.\/docs\/(?:M[1-4]_|ADR-000[2-5]))/.test(file.path));
for(const file of protectedFiles)assert.equal(current.get(file.path)?.sha256,file.sha256,`Protected source changed: ${file.path}`);
const m4Manifest=JSON.parse(await readFile('docs/evidence/M4/evidence-manifest.json','utf8'));let historicM4EvidenceVerified=0;
for(const record of m4Manifest.records)if(record.path.startsWith('docs/evidence/M4/')){assert.equal(sha(await readFile(record.path)),record.sha256,'Historical M4 evidence changed');historicM4EvidenceVerified++;}
const unit=await json('unit-results');assert.equal(unit.success,true);assert.equal(unit.numPassedTests,51);assert.equal(unit.numFailedTests,0);
const expected={'scaffold-regression-results':13,'room-integration-results':28,'search-integration-results':26,'playback-integration-results':22,'e2e-results':3,'playback-e2e-results':4,'tv-e2e-results':7,'package-tests':5};
for(const [name,count] of Object.entries(expected)){const value=await json(name);assert.equal(value.results.length,count,name);assert.ok(value.results.every(item=>item.status==='PASS'),name);}
assert.equal((await json('tv-e2e-results')).actualUpstreamCalls,0);assert.equal((await json('tv-e2e-results')).fixtureUpstreamCounts.unexpected,0);
assert.equal((await json('security-results')).status,'PASS');assert.equal((await json('dev-smoke')).status,'PASS');
const commands=(await readFile(`${root}/commands.jsonl`,'utf8')).trim().split(/\r?\n/).map(line=>JSON.parse(line.replace(/^\uFEFF/,'')));
for(const label of ['lockfile','npm-ci','icon','preflight','migrations-final','unit-final','build-race','lint-sealed','typecheck-sealed','integration-verified','e2e-sealed','native-sealed','dev-smoke','security-final','inventory-handover'])assert.equal(commands.findLast(command=>command.label===label)?.exitCode,0,`Required command: ${label}`);
for(const label of ['prepare-blocked','package-blocked'])assert.equal(commands.findLast(command=>command.label===label)?.exitCode,2,label);
const probe=createServer();await new Promise((resolvePromise,reject)=>{probe.once('error',reject);probe.listen(8877,'127.0.0.1',resolvePromise);});await new Promise((resolvePromise,reject)=>probe.close(error=>error?reject(error):resolvePromise()));
const screenshots=(await readdir(`${root}/screenshots`)).filter(name=>name.endsWith('.png')&&!name.includes('-failure')).map(name=>`${root}/screenshots/${name}`);assert.equal(screenshots.length,38);assert.equal(screenshots.filter(path=>/\/H\d/.test(path)).length,29);
await writeFile(`${root}/changed-files.json`,JSON.stringify({atUTC:new Date().toISOString(),comparison:'SHA256 vs preserved M4 inventory; source pack has no Git commit',changes,removed:[],protectedSourceFilesVerified:protectedFiles.length,historicM4EvidenceVerified,reasonScope:'Every changed source path listed; generated M5 evidence separately',sourceFiles:inventory.source.length,productArtifacts:inventory.artifacts.length},null,2));
const records=[];
for(const path of [...screenshots,...Object.keys(expected).map(name=>`${root}/${name}.json`),`${root}/unit-results.json`,`${root}/security-results.json`,`${root}/dev-smoke.json`,`${root}/tv-preflight.json`,'.test-dist/m5-worker.mjs','.test-dist/m5-config-fixture.xml']){const bytes=await readFile(path);records.push({path,bytes:bytes.length,sha256:sha(bytes),scope:path.startsWith('.test-dist/')?'test-only compiled fixture, not product distribution':'final evidence; screenshots use labeled synthetic fixtures when applicable'});}
await writeFile(`${root}/evidence-manifest.json`,JSON.stringify({atUTC:new Date().toISOString(),records,note:'Failure screenshots remain historical and excluded. Product/source hashes in inventory; generated summaries/commands excluded from self-hashing.'},null,2));
const summary={atUTC:new Date().toISOString(),clientDate:'2026-12-08',timezone:'Asia/Saigon',milestone:'M5 only',gitSHA:null,localChecks:'PASS',gate:'PARTIAL / BLOCKED physical and native surface',unitPassed:51,doIntegrationPassed:89,browserPassed:14,tvBrowserPassed:7,packageSourceChecksPassed:5,sourceFiles:inventory.source.length,productArtifacts:inventory.artifacts.length,changedSourceFiles:changes.length,createdSourceFiles:changes.filter(file=>file.change==='created').length,modifiedSourceFiles:changes.filter(file=>file.change==='modified').length,protectedSourceFilesVerified:protectedFiles.length,historicM4EvidenceVerified,finalScreenshots:screenshots.length,tvScreenshots:29,visualInspection:'Representative H00-H08/720-1080/player/error/privacy screenshots opened; browser assertions/scroll/layout checks separately. No device screenshots.',security:{status:'PASS within heuristic scope',scannedFiles:(await json('security-results')).scannedFiles},actualYouTubeDataApiCalls:0,actualVideoAudio:false,actualTvEngine69Tested:false,actualNativeWgtSigned:false,actualTvInstalled:false,actualLaptopOffTest:false,actualTvRebootUpdateTest:false,nativeSurface:'ADR-0001 PENDING; local packaged origin fails closed, hosted not automatically approved',cloudDeployed:false,remoteCI:'NOT RUN',G0:'PARTIAL/BLOCKED',G3:'TV local browser portion evidenced; other clients/native pending',G4:'BLOCKED',M6:'NOT STARTED',nextPrompt:'prompts/06_M6_WINDOWS_EXE.md only after a separate owner request',pushed:false,paidUpgrade:false,newServiceRegistered:false,ownedProcessesStopped:true};
await writeFile(`${root}/summary.json`,JSON.stringify(summary,null,2));
let checkedLocalDocumentationLinks=0;
for(const path of ['README.md','docs/M5_REPORT.md','docs/M5_SETUP.md','docs/M5_COMPATIBILITY.md','docs/ADR-0006-M5-TV.md','docs/IMPLEMENTATION_STATUS.md','docs/09_TRACEABILITY.md'])for(const match of (await readFile(path,'utf8')).matchAll(/\]\(([^)]+)\)/g)){const href=match[1];if(/^(?:https?:|#|mailto:)/.test(href))continue;await access(resolve(dirname(path),href.split('#')[0]));checkedLocalDocumentationLinks++;}
console.log(JSON.stringify({...summary,checkedLocalDocumentationLinks},null,2));

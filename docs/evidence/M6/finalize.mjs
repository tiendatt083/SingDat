// Evidence verifier, not product code. Run from repository root; no providers/deployment.
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {resolve,dirname} from 'node:path';
const root='docs/evidence/M6',json=async name=>JSON.parse((await readFile(`${root}/${name}.json`,'utf8')).replace(/^\uFEFF/,'')),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const inventory=await json('inventory'),baseline=await json('baseline-M5-inventory');
assert.equal(sha(await readFile(`${root}/baseline-M5-inventory.json`)),sha(await readFile('docs/evidence/M5/inventory.json')),'M5 baseline preserved');
const before=new Map(baseline.source.map(file=>[file.path,file])),current=new Map(inventory.source.map(file=>[file.path,file]));
for(const file of [...inventory.source,...inventory.artifacts])assert.equal(sha(await readFile(file.path)),file.sha256,`Hash drift: ${file.path}`);
for(const [name,version] of Object.entries(baseline.versions))assert.equal(inventory.versions[name],version,`Existing external pin changed: ${name}`);
assert.equal(inventory.versions['electron-builder'],'26.18.0');assert.equal(inventory.versions.tar,'8.0.2');
assert.equal(baseline.source.filter(file=>!current.has(file.path)).length,0,'Removed source file');
const reasons={
 './.github/workflows/ci.yml':'M6 evidence destination and packaging source check; remote CI not run.',
 './.github/workflows/windows.yml':'Owner-triggered Windows official runtime/native smoke/real NSIS build workflow, not dispatched.',
 './apps/desktop/package.json':'Declare local contracts/platform workspace dependencies for the actual host.',
 './apps/desktop/resources/icon.ico':'Deterministic original256px launcher icon derived from repository artwork.',
 './apps/desktop/src/broker.ts':'Production main-process API allowlist, private bearer/enrollment, DTO/key validation, timeout/size/pending/cancel bounds.',
 './apps/desktop/src/electron-main.ts':'Independent local host, exact IPC sender, secure window/session/navigation, public origin config, OS fullscreen and main-only safeStorage.',
 './apps/desktop/src/local-assets.ts':'Contained local protocol assets, strict runtime CSP with official YouTube sources, exact local trusted frame URL.',
 './apps/desktop/src/main.tsx':'Replace scaffold with native setup and shared full host UI; fail closed without native bridge/encryption.',
 './apps/desktop/src/preload.ts':'Main-frame-only frozen typed bridge, no token reader or raw IPC API.',
 './apps/desktop/src/vault.ts':'OS-encrypted origin-bound credential, atomic disk writes, reject corruption/symlinks/no plaintext fallback.',
 './apps/worker/src/index.ts':'Host-authenticated exact native WS origin binding; guest/HTTP CSRF/CORS restrictions unchanged.',
 './docs/09_TRACEABILITY.md':'Append M6 modules/API/test links and explicit local-versus-native acceptance limits.',
 './docs/ADR-0007-M6-WINDOWS.md':'Record local native security/transport/build decisions and unresolved M0 YouTube identity.',
 './docs/IMPLEMENTATION_STATUS.md':'Update current M6 checks and BLOCKED gate; preserve prior milestone snapshots.',
 './docs/M6_COMPATIBILITY.md':'Separate renderer/source/DO evidence from absent EXE/DPAPI/clean-install/video/device evidence.',
 './docs/M6_REPORT.md':'Mandatory file/reason/command/exit/test/screenshot/blocker report; stop before M7.',
 './docs/M6_SETUP.md':'Reproduction and owner protocol for binary/build/hash/unsigned/security/install/restart/update/uninstall.',
 './electron-builder.json':'Real per-user NSISx64/asInvoker config with stable ID, bundled local UI, no publish or auto launch.',
 './package-lock.json':'Pin electron-builder and transitive graph/tar8.0.2; retain all existing direct external versions.',
 './package.json':'M6 version and actual native/packaging/test commands, pinned builder and tar security override.',
 './packages/api-client/src/host.ts':'Explicit injected native host transport with main auth; existing TV bearer path retained.',
 './packages/api-client/src/room.ts':'Use explicit native host fetch without requiring renderer token; standard Web/TV auth retained.',
 './packages/contracts/src/desktop.ts':'Runtime validation of narrow desktop bridge/config/IPC requests/responses and exact origins.',
 './packages/contracts/src/index.ts':'Export shared desktop IPC contract.',
 './packages/core/src/index.ts':'Current health/build version2.2.0-m6.',
 './packages/host-ui/package.json':'Export desktop stylesheet for shared host UI.',
 './packages/host-ui/src/desktop.css':'Fluid Windows window/fullscreen H09 layout, controls outside iframe, minimum-window scrolling.',
 './packages/host-ui/src/playback.tsx':'Report local initialization identity failure honestly; distinguish local error from observed IFrame153.',
 './packages/host-ui/src/tv.tsx':'Reuse real host screens with native main auth/fullscreen/exit, Windows copy and mouse/keyboard; retain TV branch.',
 './packages/platform/package.json':'Export dedicated desktop adapter subpath.',
 './packages/platform/src/desktop.ts':'Narrow IPC fetch/lifecycle/fullscreen adapter with no renderer bearer or arbitrary service URLs.',
 './packages/platform/src/index.ts':'Optional native host capabilities while retaining TV credential adapter.',
 './README.md':'Current M6 outcome, exact scripts, native identity/installer/audit blockers and no M7/deployment claim.',
 './scripts/build.mjs':'Bundle native main/preload/local renderer/icon/app metadata and correctly label output limits.',
 './scripts/desktop-audit.mjs':'Fresh all/runtime dependency audit with actual npm exits; PARTIAL for remaining moderate advisories.',
 './scripts/desktop-e2e.mjs':'Six real built-renderer/broker/local-DO scenarios with clearly labeled test-only IPC/vault/media/transport fixtures.',
 './scripts/desktop-icon.mjs':'Reproduce Windows ICO from original repository PNG without external assets.',
 './scripts/desktop-integration.mjs':'Five production-broker/local-DO cross-platform/origin/role/quota scenarios; no actual upstream.',
 './scripts/desktop-native.mjs':'Actual Electron smoke only when official binary and safe empty owner profile available; otherwise BLOCKED.',
 './scripts/desktop-package-test.mjs':'Validate real builder config schema/icon/local bundles/security source, not NSIS execution proof.',
 './scripts/desktop-preflight.ps1':'Read-only Windows/runtime/profile/clean-machine availability evidence, no private certificate scan.',
 './scripts/dev-smoke.mjs':'Keep actual dev Worker health/assets smoke and owned-process cleanup, write M6 evidence.',
 './scripts/e2e.mjs':'Replace obsolete Desktop shell case with full6 host cases; retain Web/player/TV regressions.',
 './scripts/integration.mjs':'Append five M6 scenarios to89 existing schema/auth/search/playback regressions.',
 './scripts/inventory.mjs':'M6 source/product hashes and actual installed builder/tar versions, no fabricated Git SHA.',
 './scripts/local-worker.mjs':'Current health readiness version and M6 owned-worker logs.',
 './scripts/m6-test-runtime.mjs':'Test-only compiled production broker/fixture DO harness; never imported by product.',
 './scripts/package-win.mjs':'Invoke electron-builder NSIS for real, hash only actual EXE; exit2/artifact null when runtime absent.',
 './scripts/platform-gate.mjs':'Forward legacy Windows packaging entry to actual M6 packager instead of permanent scaffold gate.',
 './scripts/playback-e2e.mjs':'Keep four player assertions and actual153/no-drain semantics with accurate new error copy selector; output M6.',
 './scripts/playback-integration.mjs':'Retain22 authoritative playback regression assertions, output M6.',
 './scripts/record.ps1':'Record actual command exits/timestamps/args/logs under M6, preserve historic logs.',
 './scripts/room-integration.mjs':'Retain28 lifecycle/auth/clock/concurrency regression assertions, output M6.',
 './scripts/scaffold-integration.mjs':'Retain13 SQLite DO/migration/FTS/security scenarios, current version/output M6.',
 './scripts/search-integration.mjs':'Retain26 hard-TTL/quota/cache/provenance regression assertions, output M6.',
 './scripts/security.mjs':'M6 source/bundle/secret/IPC/native-fixture heuristic scan; dependency/native runtime approval separate.',
 './scripts/tv-e2e.mjs':'Retain seven TV scenarios, use accurate identity error selector, output M6 without rewriting M5 history.',
 './scripts/tv-package-test.mjs':'Retain five TV packaging source checks, output M6.',
 './scripts/tv-preflight.ps1':'Future preflight output destination M6, no historical M5 output overwrite.',
 './tests/unit/desktop.test.ts':'Eight meaningful broker/enrollment/vault/assetCSP/transport/identity fail-closed tests, fixture crypto explicitly not DPAPI.',
 './vitest.config.ts':'Write current unit JSON to M6.'
};
const changes=inventory.source.filter(file=>before.get(file.path)?.sha256!==file.sha256).map(file=>{assert.ok(reasons[file.path],`Missing reason: ${file.path}`);return{path:file.path,change:before.has(file.path)?'modified':'created',beforeSha256:before.get(file.path)?.sha256??null,afterSha256:file.sha256,reason:reasons[file.path]};});
const protectedFiles=baseline.source.filter(file=>/^(?:\.\/(?:AGENTS\.md|MASTER_PROMPT\.md|contracts\/schema-reference\.sql|contracts\/config\.example\.json)$|\.\/(?:seed|prompts|docs\/ui)\/|\.\/docs\/0[1-8][^/]*\.md$|\.\/apps\/worker\/migrations\/|\.\/docs\/(?:M[1-5]_|ADR-000[2-6]))/.test(file.path));
for(const file of protectedFiles)assert.equal(current.get(file.path)?.sha256,file.sha256,`Protected source changed: ${file.path}`);
const historicManifest=JSON.parse(await readFile('docs/evidence/M5/evidence-manifest.json','utf8'));let historicM5EvidenceVerified=0;
for(const record of historicManifest.records)if(record.path.startsWith('docs/evidence/M5/')){assert.equal(sha(await readFile(record.path)),record.sha256,`M5 evidence drift ${record.path}`);historicM5EvidenceVerified++;}
const unit=await json('unit-results');assert.equal(unit.success,true);assert.equal(unit.numPassedTests,59);assert.equal(unit.numFailedTests,0);
const expected={'scaffold-regression-results':13,'room-integration-results':28,'search-integration-results':26,'playback-integration-results':22,'desktop-integration-results':5,'e2e-results':2,'playback-e2e-results':4,'tv-e2e-results':7,'desktop-e2e-results':6,'package-tests':5,'desktop-package-tests':5};
for(const [name,count] of Object.entries(expected)){const value=await json(name);assert.equal(value.results.length,count,name);assert.ok(value.results.every(item=>item.status==='PASS'),name);}
assert.equal((await json('desktop-package-tests')).mainBundleSha256,sha(await readFile('dist/desktop/main.cjs')));
for(const name of ['desktop-integration-results','desktop-e2e-results']){const result=await json(name);assert.equal(result.actualProviderCalls,0);assert.equal(result.fixtureUpstreamCounts.unexpected,0);}
assert.equal((await json('tv-e2e-results')).actualUpstreamCalls,0);assert.equal((await json('tv-e2e-results')).fixtureUpstreamCounts.unexpected,0);
assert.equal((await json('security-results')).status,'PASS');assert.equal((await json('dev-smoke')).status,'PASS');
const audit=await json('dependency-audit-summary');assert.equal(audit.status,'PARTIAL');assert.equal(audit.reports[0].counts.moderate,11);assert.equal(audit.reports[0].counts.high,0);assert.equal(audit.reports[0].counts.critical,0);assert.equal(audit.reports[1].counts.total,0);
const installer=await json('installer');assert.equal(installer.status,'BLOCKED');assert.equal(installer.artifact,null);assert.equal(installer.sha256,null);assert.equal((await json('desktop-native-results')).status,'BLOCKED');
await assert.rejects(access('node_modules/electron/dist/electron.exe'));await assert.rejects(access('dist/installers/Karaoke-Setup.exe'));
const commands=(await readFile(`${root}/commands.jsonl`,'utf8')).trim().split(/\r?\n/).map(line=>JSON.parse(line.replace(/^\uFEFF/,'')));
for(const command of commands)await access(command.log);
for(const label of ['install-builder','tar-security-fix','lockfile','npm-ci','desktop-icon','preflight','migrations-final','unit-sealed','build-sealed','lint-sealed','typecheck-sealed','integration-final','e2e-sealed','package-source-sealed','tv-package-final','dev-smoke-final','dependency-audit','security-sealed','inventory-sealed'])assert.equal(commands.findLast(command=>command.label===label)?.exitCode,0,`Required command: ${label}`);
for(const label of ['package-blocked','desktop-native-blocked'])assert.equal(commands.findLast(command=>command.label===label)?.exitCode,2,label);assert.equal(commands.findLast(command=>command.label==='electron-binary')?.exitCode,1);
const probe=createServer();await new Promise((res,rej)=>{probe.once('error',rej);probe.listen(8877,'127.0.0.1',res);});await new Promise((res,rej)=>probe.close(error=>error?rej(error):res()));
const screenshots=(await readdir(`${root}/screenshots`)).filter(name=>name.endsWith('.png')&&!name.includes('-failure')).map(name=>`${root}/screenshots/${name}`);
assert.equal(screenshots.length,52);assert.equal(screenshots.filter(path=>path.includes('/windows-')).length,15);assert.equal(screenshots.filter(path=>/\/H\d/.test(path)).length,29);
await writeFile(`${root}/changed-files.json`,JSON.stringify({atUTC:new Date().toISOString(),comparison:'SHA256 vs preserved M5 inventory; source pack has no Git commit',changes,removed:[],protectedSourceFilesVerified:protectedFiles.length,historicM5EvidenceVerified,sourceFiles:inventory.source.length,productArtifacts:inventory.artifacts.length,evidenceScope:'Generated M6 logs/results/screenshots/finalizer separate from source changes; historical failure evidence retained.'},null,2));
const records=[];
for(const path of [...screenshots,...Object.keys(expected).map(name=>`${root}/${name}.json`),...['unit-results','security-results','dev-smoke','desktop-preflight','desktop-native-results','installer','dependency-audit-summary','audit-all','audit-runtime'].map(name=>`${root}/${name}.json`),'.test-dist/m6-worker.mjs','.test-dist/m6-broker.mjs']){const bytes=await readFile(path);records.push({path,bytes:bytes.length,sha256:sha(bytes),scope:path.startsWith('.test-dist/')?'Test-only compiled harness, not product distribution':'Final local evidence; fixture screenshots labeled, not native hardware'});}
await writeFile(`${root}/evidence-manifest.json`,JSON.stringify({atUTC:new Date().toISOString(),records,note:'Failure screenshots/logs retained; only final screenshots counted. Source/product hashes in inventory. No native installer or native screenshot.'},null,2));
const summary={atUTC:new Date().toISOString(),clientDate:'2026-12-09',timezone:'Asia/Saigon',milestone:'M6 only',gitSHA:null,localChecks:'PASS within test/source scope',gate:'PARTIAL / BLOCKED: no Electron binary/EXE/clean-machine/native identity/playback proof',unitPassed:59,doIntegrationPassed:94,browserPassed:19,windowsBrowserPassed:6,packageSourceChecksPassed:10,sourceFiles:inventory.source.length,productArtifacts:inventory.artifacts.length,changedSourceFiles:changes.length,createdSourceFiles:changes.filter(file=>file.change==='created').length,modifiedSourceFiles:changes.filter(file=>file.change==='modified').length,protectedSourceFilesVerified:protectedFiles.length,historicM5EvidenceVerified,finalScreenshots:52,windowsBrowserScreenshots:15,tvBrowserScreenshots:29,nativeScreenshots:0,visualInspection:'Representative Windows setup/Home/QR/min-window results/window and fullscreen player/terminal images opened. Browser assertions separate. Not all images manually reviewed; no native or actual video screenshots.',sourceSecretScan:{status:'PASS within heuristic scope',scannedFiles:(await json('security-results')).scannedFiles},dependencyAudit:{status:'PARTIAL',moderateBuildGraph:11,high:0,critical:0,runtime:0},installer:{status:'BLOCKED',artifact:null,sha256:null,signed:false,cleanInstallWithoutNode:'NOT RUN',uninstall:'NOT RUN'},actualElectronRuntime:false,actualDpapi:false,actualOsFullscreen:false,actualWindowsRestartUpdate:false,actualYouTubeDataApiCalls:0,actualVideoAudio:false,nativeSurface:'PENDING M0; karaoke/file identity rejected before YouTube; adding keys/cloud alone cannot solve',actualTvExeSimultaneousRooms:false,localTvWindowsRooms:'PASS fixture/local DO only; shared quota/cache/cross-room auth',T29:'BLOCKED installer/native/clean no-Node',T30:'PARTIAL local DO PASS; physical BLOCKED',T36Windows:'PARTIAL browser recovery PASS; native/reboot/update BLOCKED',G0:'PARTIAL/BLOCKED',G1:'local checks PASS, remote CI NOT RUN',G3:'TV/Windows browser portion only; native/Web-controller pending',G4:'BLOCKED',M7:'NOT STARTED',nextPrompt:'prompts/07_M7_WEB_CONTROLLER.md only after separate owner request',cloudDeployed:false,remoteCI:'NOT RUN',pushed:false,paidUpgrade:false,newServiceRegistered:false,ownedProcessesStopped:true};
await writeFile(`${root}/summary.json`,JSON.stringify(summary,null,2));
let checkedLocalDocumentationLinks=0;
for(const path of ['README.md','docs/M6_REPORT.md','docs/M6_SETUP.md','docs/M6_COMPATIBILITY.md','docs/ADR-0007-M6-WINDOWS.md','docs/IMPLEMENTATION_STATUS.md','docs/09_TRACEABILITY.md'])for(const match of (await readFile(path,'utf8')).matchAll(/\]\(([^)]+)\)/g)){const href=match[1];if(/^(?:https?:|#|mailto:)/.test(href))continue;await access(resolve(dirname(path),href.split('#')[0]));checkedLocalDocumentationLinks++;}
console.log(JSON.stringify({...summary,checkedLocalDocumentationLinks},null,2));

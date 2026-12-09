import assert from 'node:assert/strict';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
const files=[];
async function walk(directory) {
  for(const entry of await readdir(directory,{withFileTypes:true})) {
    if(['node_modules','.state','.wrangler','.test-dist','.git','spikes'].includes(entry.name)||entry.name.startsWith('.dev.vars')&&entry.name!=='.dev.vars.example'||entry.name.startsWith('.env')&&entry.name!=='.env.example')continue;
    const path=`${directory}/${entry.name}`;
    if(entry.isDirectory())await walk(path);
    else if(/\.(?:[cm]?[jt]sx?|jsonc?|jsonl|md|ps1|html|css|sql|csv|log|ya?ml)$/.test(entry.name))files.push(path);
  }
}
await walk('.');
const findings=[];
for(const path of files) {
  const bytes=await readFile(path);
  const source=bytes[0]===255&&bytes[1]===254?bytes.toString('utf16le'):bytes.toString('utf8');
  if([/AIza[0-9A-Za-z_-]{35}/,/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/(?:ghp|github_pat)_[0-9A-Za-z_]{30,}/].some(pattern=>pattern.test(source)))findings.push({path,reason:'Credential-shaped content; value redacted'});
}
const inputs=JSON.parse(await readFile('dist/worker/build-inputs.json','utf8'));
assert.ok(!inputs.some(path=>path.startsWith('tests/')||path.startsWith('spikes/')),'Test entrypoint in production graph');
const worker=await readFile('dist/worker/index.mjs','utf8');
assert.ok(!worker.includes('MigrationHarness')&&!worker.includes('FixtureYouTube')&&!worker.includes('TEST FIXTURE ONLY')&&!worker.includes('TestDirectoryDO')&&!worker.includes('TestRoomDO')&&!worker.includes('TestSearchQuotaDO')&&!worker.includes('TEST_UPSTREAM')&&!worker.includes('_test_clock')&&!worker.includes('_test_limits')&&!worker.includes('M7DirectoryDO')&&!worker.includes('M7RoomDO')&&!worker.includes('M7SearchQuotaDO'),'Test fixture leaked to production');
for(const kind of ['web','tv','desktop']){
  const html=await readFile(`apps/${kind}/dist/index.html`,'utf8');
  if(kind==='web')assert.ok(html.includes("frame-src 'none'")&&html.includes("media-src 'none'")&&!html.includes('script-src https://www.youtube.com'),'Web Controller must forbid player/media');
  else assert.ok(html.includes('frame-src https://www.youtube.com')&&html.includes('https://s.ytimg.com'),'Host CSP must explicitly allow the official player');
  assert.ok(!html.includes('unsafe-inline')&&!html.includes('unsafe-eval'),'Production CSP relaxed');
  for(const file of await readdir(`apps/${kind}/dist/assets`))if(file.endsWith('.js')){
    const source=await readFile(`apps/${kind}/dist/assets/${file}`,'utf8');
    for(const marker of ['FakePlayerAdapter','__YT_FIXTURE__','__TV_PLAYER_FIXTURE__','__M6_FIXTURE_IPC__','m4Harness','TEST_UPSTREAM','_test_clock'])assert.ok(!source.includes(marker),`Fixture in ${kind} bundle`);
  }
}
const web=await readFile('apps/web/src/web.tsx','utf8');assert.ok(!web.includes('localStorage')&&!web.includes('sessionStorage')&&!web.includes('dangerouslySetInnerHTML')&&!web.includes('@karaoke/player')&&!web.includes('@karaoke/host-ui'),'No browser secret storage, raw HTML or host/player UI import');
const official=await readFile('packages/player/src/official.ts','utf8');
const tvManifest=await readFile('apps/tv/tizen/config.xml.template','utf8');
assert.ok(!tvManifest.includes('origin="*"')&&!tvManifest.includes('unsafe-inline')&&!tvManifest.includes('unsafe-eval'),'Tizen least privilege/CSP');
assert.equal((tvManifest.match(/tizen:privilege name=/g)??[]).length,1,'No unsolicited TV privileges');
const tvStore=await readFile('packages/platform/src/tv.ts','utf8');
assert.ok(!tvStore.includes('localStorage')&&tvStore.includes("generateKey({name:'AES-GCM',length:256},false"),'TV credential must not be plaintext localStorage or exportable encryption key');
for(const forbidden of ['getInternalPlayer','setVolume(','mute(','loadVideoByUrl','loadPlaylist','yt-dlp','adblock'])assert.ok(!official.includes(forbidden),'Undocumented player/ad/media modification');
const desktop=await readFile('apps/desktop/src/electron-main.ts','utf8');
for(const setting of ['nodeIntegration:false','contextIsolation:true','sandbox:true','webSecurity:true'])assert.ok(desktop.includes(setting));
const preload=await readFile('apps/desktop/src/preload.ts','utf8');
assert.ok(preload.includes('if(process.isMainFrame)')&&!preload.includes('hostToken')&&!preload.includes('readCredential'),'No renderer long-lived credential API');
assert.ok(desktop.includes('trustedDesktopFrame(event.senderFrame.url)')&&desktop.includes('event.senderFrame===window.webContents.mainFrame'),'IPC sender must be the local main frame');
const nativeBundle=await readFile('dist/desktop/main.cjs','utf8');assert.ok(!nativeBundle.includes('TEST_UPSTREAM')&&!nativeBundle.includes('__M6_FIXTURE_IPC__')&&!nativeBundle.includes('createServer('),'No mock/HTTP server in native app');
const dependencies=JSON.parse(await readFile('package-lock.json','utf8'));
for(const prohibited of ['node_modules/express','node_modules/socket.io','node_modules/redis','node_modules/better-sqlite3','node_modules/sqlite3'])assert.ok(!dependencies.packages[prohibited],`Prohibited dependency ${prohibited}`);
const result={atUTC:new Date().toISOString(),status:findings.length?'FAIL':'PASS',scope:'M8 repository text, archived baseline text, production Worker/client bundles, Tizen manifest privilege/CSP and TV storage source; excludes local secrets, dependencies, binary storage and isolated M0 tree',scannedFiles:files.length,findings,productionFixtureImports:0,policyT33:'source scan only, no platform or legal approval claimed',nativeTvSecurityRuntime:'BLOCKED',nativeElectronSecurityRuntime:'NOT TESTED',acceptanceT34:'PARTIAL only'};
await mkdir('docs/evidence/M8',{recursive:true});
await writeFile('docs/evidence/M8/security-results.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));assert.equal(findings.length,0);

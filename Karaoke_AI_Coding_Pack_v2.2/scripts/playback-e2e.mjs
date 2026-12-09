import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {chromium} from '@playwright/test';
await mkdir('.test-dist',{recursive:true});await mkdir('docs/evidence/M8/screenshots',{recursive:true});
await build({entryPoints:['tests/browser/m4-harness.tsx'],outfile:'.test-dist/m4-harness.js',bundle:true,format:'esm',platform:'browser',target:'chrome69',jsx:'automatic'});
await build({entryPoints:['packages/core/src/index.ts'],outfile:'.test-dist/m4-core.mjs',bundle:true,format:'esm',platform:'node'});
const{reduceQueue}=await import(pathToFileURL(resolve('.test-dist/m4-core.mjs')).href);
const script=await readFile('.test-dist/m4-harness.js'),css=await readFile('.test-dist/m4-harness.css');
const server=createServer((request,response)=>{
 response.setHeader('Referrer-Policy','strict-origin-when-cross-origin');response.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; connect-src 'self' ws://127.0.0.1:*; frame-src https://www.youtube.com; style-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'");
 if(request.url==='/m4-harness.js'){response.setHeader('Content-Type','text/javascript');response.end(script);}else if(request.url==='/m4-harness.css'){response.setHeader('Content-Type','text/css');response.end(css);}else{response.setHeader('Content-Type','text/html');response.end('<!doctype html><html lang="vi"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>M4 fixture only</title><link rel="stylesheet" href="/m4-harness.css"><body><div id="root"></div><script type="module" src="/m4-harness.js"></script></body></html>');}
});
await new Promise((resolvePromise,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolvePromise);});const base=`http://127.0.0.1:${server.address().port}`;
const stub=`/* TEST ONLY substituted IFrame API; no actual YouTube audio/video. */
window.__YT_FIXTURE__={players:0,cues:0,plays:0,pauses:0,blocked:0,gesturePlays:0,trustedInputCount:0,current:null};
for(const type of ['pointerdown','keydown'])document.addEventListener(type,event=>{if(event.isTrusted)window.__YT_FIXTURE__.trustedInputCount++;},true);
window.YT={Player:class{constructor(element,options){this.options=options;this.state=-1;this.position=0;this.videoId='';this.allowed=false;this.iframe=document.createElement('iframe');this.iframe.src='https://www.youtube.com/embed/TEST_FIXTURE_ONLY';element.replaceWith(this.iframe);window.__YT_FIXTURE__.players++;window.__YT_FIXTURE__.current=this;window.__YT_FIXTURE__.vars=options.playerVars;queueMicrotask(()=>options.events.onReady());}
cueVideoById(value){this.videoId=value.videoId;this.position=value.startSeconds;this.state=5;window.__YT_FIXTURE__.cues++;queueMicrotask(()=>this.options.events.onStateChange({data:5}));}
playVideo(){window.__YT_FIXTURE__.plays++;if(window.__YT_FIXTURE__.trustedInputCount>0){this.allowed=true;window.__YT_FIXTURE__.gesturePlays++;}if(!this.allowed){window.__YT_FIXTURE__.blocked++;queueMicrotask(()=>this.options.events.onAutoplayBlocked());return;}this.state=1;queueMicrotask(()=>this.options.events.onStateChange({data:1}));}
pauseVideo(){window.__YT_FIXTURE__.pauses++;if(this.state===2)return;this.state=2;queueMicrotask(()=>this.options.events.onStateChange({data:2}));}
stopVideo(){this.state=-1;}getPlayerState(){return this.state;}getCurrentTime(){return this.position;}getDuration(){return 300;}getVideoData(){return{video_id:this.videoId};}getIframe(){return this.iframe;}destroy(){this.iframe.remove();window.__YT_FIXTURE__.players--;}
fail(code){this.options.events.onError({data:code});}emitState(state){this.state=state;this.options.events.onStateChange({data:state});}}
};window.onYouTubeIframeAPIReady();`;
const results=[];let browser;
function initial(){const video=index=>({videoId:`B${String(index).padStart(10,'0')}`,title:`TEST ONLY · Bài fixture ${index}`,channel:'Fixture channel',thumbnailUrl:`https://i.ytimg.com/vi/B${String(index).padStart(10,'0')}/hqdefault.jpg`,durationMs:300000,embeddable:true,fetchedAt:1000});const item=index=>({itemId:`browser-item-${index}`,video:video(index),addedByLabel:'TEST ONLY',position:Math.max(0,index-1)});return{roomId:'browser-fixture-room',roomCode:'000123',version:1,status:'active',serverNow:1000,idleExpiresAt:3601000,hostOnline:true,joinLocked:false,webCount:1,current:item(0),waiting:[item(1),item(2)],playback:{playbackId:'browser-playback-0',generation:1,instructionId:'browser-instruction-0',desired:'playing',observed:'loading',positionMs:0,observedAt:null,errorCode:null}};}
async function fixture({height=720}={}){
 const page=await browser.newPage({viewport:{width:1280,height}}),errors=[],requests=[],sockets=new Set();let snapshot=initial(),offline=false;const reports=[],commands=[];
 page.setDefaultTimeout(10000);
 await page.addInitScript(()=>{window.__M4_INPUT_TRACE__=[];for(const type of ['pointerdown','mousedown','click','keydown'])window.addEventListener(type,event=>window.__M4_INPUT_TRACE__.push({type,trusted:event.isTrusted,target:event.target.tagName}),true);});
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());requests.push({origin:url.origin,path:url.pathname});
  if(url.href==='https://www.youtube.com/iframe_api')return route.fulfill({contentType:'text/javascript',body:stub});
  if(url.origin==='https://www.youtube.com'&&url.pathname.startsWith('/embed/'))return route.fulfill({contentType:'text/html',body:'<!doctype html><html><meta charset="UTF-8"><body style="margin:0;background:#101827;color:#ffd383;display:grid;place-items:center;height:100vh;font:24px Arial">TEST FIXTURE IFRAME — KHÔNG CÓ VIDEO / ÂM THANH THẬT</body></html>'});
  if(url.origin!==base)return route.abort('blockedbyclient');
  if(!url.pathname.startsWith('/api/'))return route.continue();
  if(offline)return route.abort('internetdisconnected');
  const op=url.pathname.split('/').at(-1),body=route.request().postDataJSON();
  let data;
  if(op==='ws-ticket')data={ticket:'A'.repeat(43),expiresAt:Date.now()+30000};
  else if(op==='state')data=snapshot;
  else if(op==='player-report'){
   reports.push(body);const material=snapshot.playback.observed!==body.observed||snapshot.playback.errorCode!==(body.errorCode??null);
   snapshot={...snapshot,serverNow:snapshot.serverNow+1,version:snapshot.version+(material?1:0),playback:{...snapshot.playback,observed:body.observed,positionMs:body.positionMs,observedAt:snapshot.serverNow+1,errorCode:body.errorCode??null,desired:body.observed==='error'||!body.visible?'paused':snapshot.playback.desired}};
   data={commandId:body.reportId,version:snapshot.version,accepted:true};broadcast();
  }else if(op==='commands'){
   commands.push(body);const state=reduceQueue({...snapshot,autoSkipStreak:0},body,{id:randomUUID,actorLabel:'TEST ONLY'});snapshot={...snapshot,...state,version:snapshot.version+1,serverNow:snapshot.serverNow+1};delete snapshot.autoSkipStreak;
   data={commandId:body.commandId,version:snapshot.version,accepted:true};broadcast();
  }else throw new Error('Unexpected fixture API');
  return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,data})});
 });
 function broadcast(){for(const socket of sockets)socket.send(JSON.stringify({type:'room.snapshot',version:snapshot.version,serverNow:snapshot.serverNow,data:snapshot}));}
 await page.routeWebSocket('**/ws/rooms/*',socket=>{
  if(sockets.size){snapshot={...snapshot,version:snapshot.version+1,playback:{...snapshot.playback,generation:snapshot.playback.generation+1}};}
  sockets.add(socket);socket.onMessage(()=>socket.send(JSON.stringify({type:'room.snapshot',version:snapshot.version,serverNow:snapshot.serverNow,data:snapshot})));socket.onClose(()=>sockets.delete(socket));socket.send(JSON.stringify({type:'room.snapshot',version:snapshot.version,serverNow:snapshot.serverNow,data:snapshot}));
 });
 page.testStep='navigation';await page.goto(base);await page.getByRole('button',{name:'OK · Cho phép phát'}).waitFor();
 page.testStep='wait blocked';try{await page.waitForFunction(()=>window.__YT_FIXTURE__?.blocked>0,{},{timeout:10000,polling:50});}catch{
  const debug=await page.evaluate(()=>({connection:window.m4Harness?.connection.state,player:window.__YT_FIXTURE__?{players:window.__YT_FIXTURE__.players,cues:window.__YT_FIXTURE__.cues,plays:window.__YT_FIXTURE__.plays,blocked:window.__YT_FIXTURE__.blocked}:null,text:document.body.innerText}));
  await page.screenshot({path:'docs/evidence/M8/screenshots/player-fixture-startup-failure.png',fullPage:true});throw new Error(JSON.stringify({reason:'Fixture did not reach blocked',debug,errors}));
 }
 await page.frameLocator('iframe').getByText('TEST FIXTURE IFRAME',{exact:false}).waitFor();
 page.testStep='fixture-ready';page.fixtureDebug=()=>({reports:reports.slice(-6),commands:commands.slice(-3),errors});
 return{page,errors,requests,reports,commands,snapshot:()=>snapshot,setOffline:value=>{offline=value;},disconnect:()=>{for(const socket of sockets)socket.close({code:1012,reason:'TEST ONLY simulated network reset'});sockets.clear();}};
}
async function check(id,work){const selected=process.argv.find(value=>value.startsWith('--case='))?.slice(7);if(selected&&!id.startsWith(selected))return;try{const observed=await work();results.push({id,status:'PASS',observed});console.log(`PASS ${id}: ${JSON.stringify(observed)}`);}catch(error){
 const diagnostics=[];for(const context of browser.contexts())for(const page of context.pages()){
  const observation=await page.evaluate(()=>({inputTrace:window.__M4_INPUT_TRACE__,phase:window.m4Harness?.connection.state.phase,playback:window.m4Harness?.connection.state.snapshot?.playback,player:window.__YT_FIXTURE__?{cued:window.__YT_FIXTURE__.cues,plays:window.__YT_FIXTURE__.plays,blocked:window.__YT_FIXTURE__.blocked,trustedInputCount:window.__YT_FIXTURE__.trustedInputCount,gesturePlays:window.__YT_FIXTURE__.gesturePlays,state:window.__YT_FIXTURE__.current?.state}:null,text:document.body.innerText})).catch(()=>null);
  diagnostics.push({step:page.testStep,observation,fixture:page.fixtureDebug?.()});await page.screenshot({path:`docs/evidence/M8/screenshots/${id.split(' ')[0]}-failure.png`,fullPage:true}).catch(()=>undefined);
 }
 results.push({id,status:'FAIL',error:error.message,diagnostics});console.error(`FAIL ${id}: ${error.stack} ${JSON.stringify(diagnostics)}`);process.exitCode=1;
}}
try{
 browser=await chromium.launch({...(process.env.PLAYWRIGHT_CHANNEL==='chromium'?{}:{channel:'chrome'}),headless:true});
 await check('M4-E01 official adapter creation, autoplay blocked and actual browser OK gesture',async()=>{
  const f=await fixture({height:1100}),{page}=f;assert.equal(await page.locator('iframe').count(),1);await page.waitForTimeout(100);assert.equal((await page.evaluate(()=>window.__YT_FIXTURE__)).plays,1);assert.equal(f.reports.some(report=>report.observed==='playing'),false);
  await page.getByRole('button',{name:'OK · Cho phép phát'}).click();await page.waitForFunction(()=>window.m4Harness.connection.state.snapshot?.playback.observed==='playing');assert.ok(f.reports.some(report=>report.observed==='playing'));const metrics=await page.evaluate(()=>({players:window.__YT_FIXTURE__.players,gesturePlays:window.__YT_FIXTURE__.gesturePlays,vars:window.__YT_FIXTURE__.vars,mouse:window.__M4_INPUT_TRACE__.some(event=>event.type==='click'&&event.trusted)}));assert.equal(metrics.mouse,true);assert.equal(metrics.players,1);assert.equal(metrics.gesturePlays,1);assert.equal(metrics.vars.origin,base);assert.equal(metrics.vars.controls,1);assert.equal(metrics.vars.autoplay,0);
  for(const [width,height] of [[1280,720],[1920,1080]]){await page.setViewportSize({width,height});await page.evaluate(()=>window.scrollTo(0,0));await page.frameLocator('iframe').getByText('TEST FIXTURE IFRAME',{exact:false}).waitFor();await page.waitForTimeout(100);const frame=await page.locator('iframe').boundingBox();const strip=await page.locator('.playback-strip').boundingBox();const controls=await page.locator('.playback-controls').boundingBox();assert.ok(strip.y+strip.height<=frame.y);assert.ok(controls.y>=frame.y+frame.height);assert.ok(frame.width>=200&&frame.height>=200);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:`docs/evidence/M8/screenshots/player-fixture-${width}.png`,fullPage:true});}
  assert.deepEqual(f.errors,[]);await page.close();return{officialAdapterUnderInterceptedScript:true,realTrustedBrowserMouse:true,noRepeatedAutoplay:true,oneIframe:true,controlsAndTickerOutsidePlayer:true,actualYouTubePlayback:false};
 });
 await check('M4-E02 pause/resume desired vs observed, hidden surface pauses and skip updates ticker',async()=>{
  const f=await fixture(),{page}=f;await page.getByRole('button',{name:'OK · Cho phép phát'}).focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>window.m4Harness.connection.state.snapshot?.playback.observed==='playing');await page.getByRole('button',{name:'Tạm dừng',exact:true}).click();await page.waitForFunction(()=>window.m4Harness.connection.state.snapshot?.playback.observed==='paused');assert.equal(f.commands.at(-1).type,'player.pause');await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();await page.waitForFunction(()=>window.m4Harness.connection.state.snapshot?.playback.observed==='playing');
  await page.evaluate(()=>window.m4Harness.setVisible(false));await page.waitForFunction(()=>window.m4Harness.connection.state.snapshot?.playback.observed==='paused');assert.equal(f.reports.at(-1).visible,false);await page.evaluate(()=>window.m4Harness.setVisible(true));const old=f.snapshot().current.itemId;await page.getByRole('button',{name:'Chuyển bài',exact:true}).click();await page.waitForFunction(old=>window.m4Harness.connection.state.snapshot?.current?.itemId!==old,old);assert.equal(f.snapshot().waiting.length,1);assert.ok((await page.locator('.playback-strip').innerText()).includes('fixture 2'));assert.deepEqual(f.errors,[]);await page.close();return{canonicalHttpControls:true,observationsViaAdapter:true,explicitLifecycleVisibilityPauses:true,manualSkipOne:true};
 });
 await check('M4-E03 error153 and network failure preserve current/queue; explicit retry only',async()=>{
  const f=await fixture(),{page}=f;const before=f.snapshot();await page.evaluate(()=>window.__YT_FIXTURE__.current.fail(153));await page.getByText(/danh tính\/referrer/).waitFor();assert.equal(f.snapshot().current.itemId,before.current.itemId);assert.deepEqual(f.snapshot().waiting,before.waiting);const cues=await page.evaluate(()=>window.__YT_FIXTURE__.cues);await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>window.__YT_FIXTURE__.cues),cues);await page.screenshot({path:'docs/evidence/M8/screenshots/player-fixture-153.png',fullPage:true});
  await page.getByRole('button',{name:'Thử lại trên host'}).focus();await page.keyboard.press('Enter');await page.waitForFunction(cues=>window.__YT_FIXTURE__.cues>cues,cues);await page.evaluate(()=>window.__YT_FIXTURE__.current.fail(5));await page.waitForFunction(()=>window.m4Harness.connection.state.snapshot?.playback.errorCode==='YOUTUBE_UNAVAILABLE');assert.equal(f.snapshot().current.itemId,before.current.itemId);assert.deepEqual(f.snapshot().waiting,before.waiting);assert.deepEqual(f.errors,[]);await page.close();return{identity153NoAutoSkip:true,noAutomaticRecueLoop:true,explicitRetry:true,transient5NoDrain:true};
 });
 await check('M4-E04 network resync rejects offline actions and discards stale ENDED',async()=>{
  const f=await fixture(),{page}=f;await page.getByRole('button',{name:'OK · Cho phép phát'}).focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>window.m4Harness.connection.state.snapshot?.playback.observed==='playing');const before=f.snapshot(),ended=f.reports.filter(report=>report.observed==='ended').length;
  f.setOffline(true);f.disconnect();await page.waitForFunction(()=>window.m4Harness.connection.state.phase==='offline');assert.equal(await page.getByRole('button',{name:'Chuyển bài'}).isDisabled(),true);await page.evaluate(()=>window.__YT_FIXTURE__.current.emitState(0));await page.screenshot({path:'docs/evidence/M8/screenshots/player-fixture-offline.png',fullPage:true});f.setOffline(false);await page.waitForFunction(()=>window.m4Harness.connection.state.phase==='online');assert.equal(f.snapshot().current.itemId,before.current.itemId);assert.deepEqual(f.snapshot().waiting,before.waiting);assert.equal(f.reports.filter(report=>report.observed==='ended').length,ended);assert.deepEqual(f.errors,[]);await page.close();return{offlineDisabled:true,noStaleEndedReplay:true,reconnectedAuthoritativeSnapshot:true,queuePreserved:true};
 });
}finally{await browser?.close();await new Promise(resolvePromise=>server.close(resolvePromise));await writeFile('docs/evidence/M8/playback-e2e-results.json',JSON.stringify({atUTC:new Date().toISOString(),scope:'Actual browser + production IFrame adapter/HTTP/realtime/host surface, intercepted official script/embed and API/WS fixtures only; no real media/key/cloud/device',actualYouTubePlayback:false,results},null,2));}

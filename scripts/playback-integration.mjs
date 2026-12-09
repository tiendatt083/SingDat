import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {build} from 'esbuild';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
await mkdir('.test-dist',{recursive:true});await mkdir('docs/evidence/M8',{recursive:true});
await build({entryPoints:['tests/integration/m4-worker.ts'],outfile:'.test-dist/m4-worker.mjs',bundle:true,format:'esm',platform:'browser',target:'es2022',external:['cloudflare:workers'],loader:{'.sql':'text'}});
const BASE=1900000000000,origin='https://karaoke.test',persistence=`.state/m4-integration-${Date.now()}`;
const keys={HOST_OPERATOR_SECRET:randomBytes(32).toString('base64url'),QR_ENCRYPTION_KEY:randomBytes(32).toString('base64url'),RATE_KEY_SECRET:randomBytes(32).toString('base64url'),YOUTUBE_API_KEY:'TEST_ONLY_NOT_A_VALID_API_KEY'};
let counts={search:0,videos:0,unexpected:0},mode='normal',released,holding;
const omitted=new Set();
async function upstream(request){
 const url=new URL(request.url),endpoint=url.pathname.split('/').at(-1);
 if(url.origin!=='https://youtube.googleapis.com'||!['videos','search'].includes(endpoint)){counts.unexpected++;return new Response('External denied',{status:503});}
 counts[endpoint]++;assert.equal(url.searchParams.has('key'),false);assert.equal(request.headers.get('X-Goog-Api-Key'),keys.YOUTUBE_API_KEY);
 if(mode==='held'){holding?.();await new Promise(resolve=>{released=resolve;});}
 if(mode==='http')return new Response('TEST ONLY unavailable',{status:502});
 if(endpoint==='search')return Response.json({items:[]});
 return Response.json({items:url.searchParams.get('id').split(',').filter(id=>!omitted.has(id)).map(id=>({id,snippet:{title:`TEST ONLY Original ${id} &amp; title`,channelTitle:'Fixture original channel',thumbnails:{high:{url:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}}},contentDetails:{duration:'PT3H'},status:{embeddable:true,privacyStatus:'public'}}))});
}
const options=()=>convertV4MiniflareOptions({name:'m4-integration',modules:true,scriptPath:'.test-dist/m4-worker.mjs',compatibilityDate:'2026-12-03',unsafeInspectDurableObjects:true,resourcePersistencePath:persistence,durableObjects:{DIRECTORY:{className:'TestDirectoryDO',useSQLite:true},ROOM:{className:'TestRoomDO',useSQLite:true},SEARCH_QUOTA:{className:'TestSearchQuotaDO',useSQLite:true}},bindings:{ENVIRONMENT:'production',...keys},outboundService:()=>{throw new Error('EXTERNAL_NETWORK_FORBIDDEN_M4');},serviceBindings:{TEST_UPSTREAM:upstream,ASSETS:()=>new Response('Fixture asset missing',{status:404})}});
let mf=new Miniflare(options());const results=[],sockets=[];let sequence=0,videoSequence=0;
const video=()=>`F${String(++videoSequence).padStart(10,'0')}`;
async function api(path,{host,session,body,headers={},expected=200}={}){
 const response=await mf.dispatchFetch(origin+path,{method:body===undefined?'GET':'POST',headers:{...(host?{Authorization:`Bearer ${host}`}:{Cookie:session??''}),...(body===undefined?{}:{'Content-Type':'application/json',Origin:origin,'X-Karaoke-Request':'1'}),'CF-Connecting-IP':`192.0.2.${++sequence%250+1}`,...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const json=await response.json();if(expected!==null)assert.equal(response.status,expected,`API ${path.split('/').at(-1)}: ${json.error?.code??'ok'}`);return{...json,status:response.status,response,session:response.headers.get('Set-Cookie')?.split(';')[0]};
}
const roomSql=room=>mf.unsafeGetDurableObjectStorage('m4-integration','TestRoomDO',{name:room.roomId});
async function time(room,value){room.now=value;await(await roomSql(room)).exec('INSERT INTO _test_clock VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET value=excluded.value',value);}
async function state(room,session){return(await api(`/api/v1/rooms/${room.roomId}/state`,session?{session}:{host:room.host})).data;}
async function ws(room,session){
 const ticket=(await api(`/api/v1/rooms/${room.roomId}/ws-ticket`,{...(session?{session}:{host:room.host}),body:{}})).data;
 const response=await mf.dispatchFetch(`${origin}/ws/rooms/${room.roomId}`,{headers:{Origin:origin,Upgrade:'websocket','Sec-WebSocket-Protocol':`karaoke.v1,ticket.${ticket.ticket}`}});assert.equal(response.status,101);
 const socket=response.webSocket;socket.events=[];socket.closed=false;socket.addEventListener('close',()=>{socket.closed=true;try{socket.close(1000);}catch{/* Close handshake already complete. */}});socket.addEventListener('message',event=>socket.events.push(JSON.parse(String(event.data))));socket.accept();sockets.push(socket);await until(()=>socket.events.length>=2);const initial=socket.events.length;socket.send('{"type":"ping"}');await until(()=>socket.events.length>initial);return socket;
}
async function until(condition){const deadline=Date.now()+4000;while(!condition()){if(Date.now()>deadline)throw new Error('Timed out waiting for fixture condition');await new Promise(resolve=>setTimeout(resolve,10));}}
async function debugSockets(room){const namespace=await mf.getDurableObjectNamespace('ROOM');return(await namespace.get(namespace.idFromName(room.roomId)).fetch('https://test.invalid/__test/sockets')).json();}
async function directoryTime(value){const sql=await mf.unsafeGetDurableObjectStorage('m4-integration','TestDirectoryDO',{name:'directory'});await sql.exec('INSERT INTO _test_clock VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET value=excluded.value',value);}
async function fixture(add=0){
 const secret=randomBytes(32).toString('base64url');await api('/api/v1/operator/enrollments',{host:keys.HOST_OPERATOR_SECRET,body:{enrollmentId:randomUUID(),secret,platform:'tv'}});
 const host=(await api('/api/v1/hosts/enroll',{body:{secret,platform:'tv'}})).data;
 const room={...(await api('/api/v1/rooms',{host:host.hostToken,body:{},headers:{'Idempotency-Key':randomUUID()}})).data,host:host.hostToken,now:BASE};room.socket=await ws(room);
 for(let i=0;i<add;i++)await command(room,'queue.add',{videoId:video()});return room;
}
async function join(room,name='TEST ONLY guest'){return api('/api/v1/join',{body:{code:room.code,requestId:randomUUID(),displayName:name}});}
async function command(room,type,payload,{session,expected=200,commandId=randomUUID(),expectedVersion,headers={}}={}){
 await time(room,room.now+120);return api(`/api/v1/rooms/${room.roomId}/commands`,{...(session?{session}:{host:room.host}),body:{commandId,type,payload,...(expectedVersion===undefined?{}:{expectedVersion})},headers,expected});
}
async function report(room,observed,extra={},expected=200){
 await time(room,room.now+260); // Valid reports are paced below the real 4/s guard; abuse is covered separately.
 const snapshot=await state(room);return api(`/api/v1/rooms/${room.roomId}/player-report`,{host:room.host,body:{reportId:randomUUID(),generation:snapshot.playback.generation,playbackId:snapshot.playback.playbackId,instructionId:snapshot.playback.instructionId,observed,positionMs:snapshot.playback.positionMs,durationMs:snapshot.current?.video.durationMs??null,visible:true,...extra},expected});
}
async function check(id,work){counts={search:0,videos:0,unexpected:0};mode='normal';try{const observed=await work();assert.equal(counts.unexpected,0);results.push({id,status:'PASS',observed,fixtureUpstreamCounts:{...counts}});console.log(`PASS ${id}: ${JSON.stringify(observed)} counts=${JSON.stringify(counts)}`);}catch(error){const message=String(error.message).replace(/[A-Za-z0-9_-]{43,}/g,'[redacted]');results.push({id,status:'FAIL',error:message,fixtureUpstreamCounts:{...counts}});console.error(`FAIL ${id}: ${message}`);process.exitCode=1;}}
try{
 await check('M4-T20 first add, duplicate video items and Web remove/reorder/priority converge on all sockets',async()=>{
  const room=await fixture(),a=await join(room,'Guest A'),b=await join(room,'Guest B');const aWs=await ws(room,a.session),bWs=await ws(room,b.session);const id=video();
  await command(room,'queue.add',{videoId:id},{session:a.session});await command(room,'queue.add',{videoId:id},{session:b.session});await command(room,'queue.add',{videoId:video()},{session:a.session});await command(room,'queue.add',{videoId:video()});
  let snapshot=await state(room);assert.equal(snapshot.current.video.videoId,id);assert.equal(snapshot.playback.desired,'playing');assert.equal(snapshot.playback.observed,'loading');assert.notEqual(snapshot.current.itemId,snapshot.waiting[0].itemId);assert.equal(snapshot.current.video.embeddable,true);assert.ok(snapshot.current.video.title.startsWith('TEST ONLY Original'));
  await command(room,'queue.priority',{itemId:snapshot.waiting[2].itemId},{session:b.session});snapshot=await state(room);
  await command(room,'queue.move',{itemId:snapshot.waiting[0].itemId,beforeItemId:null},{session:a.session,expectedVersion:snapshot.version});snapshot=await state(room);
  const removed=snapshot.waiting[1].itemId;await command(room,'queue.remove',{itemId:removed},{session:b.session,expectedVersion:snapshot.version});snapshot=await state(room);
  assert.equal(snapshot.waiting.length,2);assert.ok(!snapshot.waiting.some(item=>item.itemId===removed));
  for(const socket of [room.socket,aWs,bWs])await until(()=>socket.events.some(event=>event.type==='room.snapshot'&&event.version===snapshot.version));
  const final=socket=>socket.events.findLast(event=>event.type==='room.snapshot').data;
  assert.deepEqual(final(room.socket).waiting,final(aWs).waiting);assert.deepEqual(final(aWs).waiting,final(bWs).waiting);
  assert.equal(counts.search,0);assert.equal(counts.videos,3);return{firstStartsLoading:true,originalMetadata:true,repeatedVideoDistinctItems:true,allGuestsFullQueueRights:true,threeSocketSnapshotsMatch:true,snapshotUtf8Bytes:Buffer.byteLength(JSON.stringify(snapshot),'utf8')};
 });
 await check('M4-T20-VERSION stale remove/move includes fresh safe snapshot and never removes current',async()=>{
  const room=await fixture(3),before=await state(room);
  const conflict=await command(room,'queue.remove',{itemId:before.waiting[0].itemId},{expectedVersion:before.version-1,expected:409});assert.equal(conflict.error.code,'VERSION_CONFLICT');assert.equal(conflict.error.snapshot.version,before.version);assert.equal(JSON.stringify(conflict.error.snapshot).includes('qrToken'),false);
  await command(room,'queue.remove',{itemId:before.current.itemId},{expectedVersion:before.version,expected:422});await command(room,'queue.move',{itemId:before.waiting[0].itemId,beforeItemId:'missing-item'},{expectedVersion:before.version,expected:422});assert.deepEqual((await state(room)).waiting,before.waiting);return{staleConflictSnapshot:true,currentProtected:true,unknownTargetRollback:true};
 });
 await check('M4-IDEMPOTENCY parallel add same key once; changed payload rejected; replay after eviction',async()=>{
  const room=await fixture(),id=video(),commandId=randomUUID();const path=`/api/v1/rooms/${room.roomId}/commands`,body={commandId,type:'queue.add',payload:{videoId:id}};
  const answers=await Promise.all(Array.from({length:5},()=>api(path,{host:room.host,body})));assert.ok(answers.every(answer=>answer.data.version===answers[0].data.version));assert.equal((await state(room)).waiting.length,0);assert.equal(counts.videos,1);
  await command(room,'queue.add',{videoId:video()},{commandId,expected:409});assert.equal(counts.videos,1);
  await mf.unsafeEvictDurableObject('m4-integration','TestRoomDO',{name:room.roomId});const replay=await api(path,{host:room.host,body});assert.deepEqual(replay.data,answers[0].data);assert.equal((await state(room)).waiting.length,0);
  await api(path,{host:room.host,body,headers:{'Idempotency-Key':randomUUID()},expected:422});return{fiveCallsOneItemOneMetadataAttempt:true,payloadBound:true,evictionReplaySameAck:true,headerMismatchRejected:true};
 });
 await check('M4-IDEMPOTENCY-HELD pending UUID is bound before metadata and cross-route mutation',async()=>{
  const room=await fixture();mode='held';const commandId=randomUUID(),id=video();const entered=new Promise(resolve=>{holding=resolve;});
  const first=api(`/api/v1/rooms/${room.roomId}/commands`,{host:room.host,body:{commandId,type:'queue.add',payload:{videoId:id}}});await entered;
  try{await command(room,'queue.add',{videoId:video()},{commandId,expected:409});await api(`/api/v1/rooms/${room.roomId}/admin`,{host:room.host,body:{commandId,type:'lock'},expected:409});assert.equal(counts.videos,1);}finally{mode='normal';released();}
  await first;assert.equal((await state(room)).waiting.length,0);return{differentPayload409BeforeSecondFetch:true,crossRouteKeyConflict:true};
 });
 await check('M4-T20-LIMIT 100 waiting plus current; concurrent final-slot adds atomic',async()=>{
  const room=await fixture(1),id=video();for(let i=0;i<99;i++){if(i%5===0)await time(room,room.now+1100);await command(room,'queue.add',{videoId:id});}
  const answers=await Promise.all([video(),video()].map(videoId=>api(`/api/v1/rooms/${room.roomId}/commands`,{host:room.host,body:{commandId:randomUUID(),type:'queue.add',payload:{videoId}},expected:null})));assert.deepEqual(answers.map(answer=>answer.status).sort(),[200,409]);assert.equal(answers.find(answer=>answer.status===409).error.code,'QUEUE_FULL');
  const snapshot=await state(room);assert.equal(snapshot.waiting.length,100);assert.ok(snapshot.current);assert.equal(new Set(snapshot.waiting.map(item=>item.position)).size,100);return{waitingLimit:100,currentSeparate:true,concurrentLastSlotOneWinner:true,snapshotUtf8Bytes:Buffer.byteLength(JSON.stringify(snapshot),'utf8')};
 });
 await check('M4-T21 simultaneous skip and ENDED advance once; stale and duplicate report cannot skip next',async()=>{
  const room=await fixture(4);await report(room,'playing');const before=await state(room),reportId=randomUUID();
  const ended={reportId,generation:before.playback.generation,playbackId:before.playback.playbackId,instructionId:before.playback.instructionId,observed:'ended',positionMs:before.current.video.durationMs,durationMs:before.current.video.durationMs,visible:true};
  const answers=await Promise.all([api(`/api/v1/rooms/${room.roomId}/commands`,{host:room.host,body:{commandId:randomUUID(),type:'player.skip',payload:{expectedPlaybackId:before.playback.playbackId}},expected:null}),api(`/api/v1/rooms/${room.roomId}/player-report`,{host:room.host,body:ended,expected:null})]);
  assert.deepEqual(answers.map(answer=>answer.status).sort(),[200,409]);const after=await state(room);assert.equal(after.current.itemId,before.waiting[0].itemId);assert.equal(after.waiting.length,2);
  await api(`/api/v1/rooms/${room.roomId}/player-report`,{host:room.host,body:{...ended,reportId:randomUUID()},expected:409});
  if(answers[1].status===200)await api(`/api/v1/rooms/${room.roomId}/player-report`,{host:room.host,body:ended});assert.equal((await state(room)).current.itemId,after.current.itemId);
  const rows=await(await roomSql(room)).exec('SELECT id FROM queue_items WHERE id=?',before.current.itemId);assert.equal(rows.length,0);return{advanceWinners:1,staleEndedRejected:true,noPlayedHistoryRow:true};
 });
 await check('M4-T21-DUPLICATE repeated skip ACK and concurrent reorder expectedVersion',async()=>{
  const room=await fixture(4),snapshot=await state(room),commandId=randomUUID();const body={commandId,type:'player.skip',payload:{expectedPlaybackId:snapshot.playback.playbackId}};
  const answers=await Promise.all([0,1].map(()=>api(`/api/v1/rooms/${room.roomId}/commands`,{host:room.host,body})));assert.deepEqual(answers[0].data,answers[1].data);
  const after=await state(room),version=after.version;
  const moves=await Promise.all(after.waiting.map(item=>api(`/api/v1/rooms/${room.roomId}/commands`,{host:room.host,body:{commandId:randomUUID(),type:'queue.move',expectedVersion:version,payload:{itemId:item.itemId,beforeItemId:null}},expected:null})));assert.deepEqual(moves.map(answer=>answer.status).sort(),[200,409]);return{duplicateSkipOneAdvance:true,concurrentReorderOneVersionWinner:true};
 });
 await check('M4-PLAYNOW confirmation compare-and-replace discards prior current without history',async()=>{
  const room=await fixture(3),before=await state(room),itemId=before.waiting[1].itemId;
  await command(room,'player.playNow',{itemId,expectedPlaybackId:before.playback.playbackId,confirmInterrupt:false},{expected:422});await command(room,'player.playNow',{itemId,expectedPlaybackId:'stale',confirmInterrupt:true},{expected:409});
  await command(room,'player.playNow',{itemId,expectedPlaybackId:before.playback.playbackId,confirmInterrupt:true});const after=await state(room);assert.equal(after.current.itemId,itemId);assert.notEqual(after.playback.playbackId,before.playback.playbackId);assert.equal(after.waiting.length,1);assert.equal((await(await roomSql(room)).exec('SELECT id FROM queue_items WHERE id=?',before.current.itemId)).length,0);return{interruptConfirmationRequired:true,newPlaybackAndInstruction:true,oldCurrentDeleted:true};
 });
 await check('M4-T22 desired pause/resume separate observed, old instruction and generation rejected',async()=>{
  const room=await fixture(1);await report(room,'playing');const before=await state(room);await command(room,'player.pause',{expectedPlaybackId:before.playback.playbackId});let snapshot=await state(room);assert.equal(snapshot.playback.desired,'paused');assert.equal(snapshot.playback.observed,'playing');
  await report(room,'playing',{instructionId:before.playback.instructionId},409);await report(room,'paused');snapshot=await state(room);assert.equal(snapshot.playback.observed,'paused');await command(room,'player.resume',{expectedPlaybackId:snapshot.playback.playbackId});assert.equal((await state(room)).playback.observed,'paused');
  const socketBefore=await debugSockets(room);const takeover=await ws(room);try{await until(()=>room.socket.closed);}catch{throw new Error(JSON.stringify({reason:'Old socket not closed',socketBefore,socketAfter:await debugSockets(room),oldReadyState:room.socket.readyState,oldEvents:room.socket.events.map(event=>({type:event.type,version:event.version}))}));}room.socket=takeover;await report(room,'playing',{generation:before.playback.generation},409);assert.equal((await state(room)).playback.generation,before.playback.generation+1);return{ackNotObserved:true,staleInstructionRejected:true,takeoverGenerationRejected:true};
 });
 await check('M4-T07 actual HTTP host progress fixtures keep room >60min; duplicate and implausible progress do not',async()=>{
  const room=await fixture(1);await report(room,'playing',{positionMs:0});const start=room.now;
  try{for(let i=1;i<=122;i++){await time(room,start+i*30000);await directoryTime(room.now);await report(room,'playing',{positionMs:i*30000});}}finally{await directoryTime(BASE);}
  const snapshot=await state(room);assert.ok(snapshot.idleExpiresAt>room.now+3500000);const expires=snapshot.idleExpiresAt;
  await report(room,'playing',{positionMs:snapshot.playback.positionMs+999999},422);assert.equal((await state(room)).idleExpiresAt,expires);
  await report(room,'playing',{visible:false},422);await report(room,'paused',{visible:false});assert.equal((await state(room)).idleExpiresAt,expires);
  await time(room,expires-1);assert.equal((await state(room)).status,'active');await time(room,expires);await api(`/api/v1/rooms/${room.roomId}/state`,{host:room.host,expected:410});return{fixtureProgressMinutes:61,realHttpReportRoute:true,noActualVideoClaim:true,implausibleHiddenProgressRejected:true,pausedExactIdleDeadline:true};
 });
 await check('M4-T07-HEARTBEAT same position/WS ping/blocked do not extend idle',async()=>{
  const room=await fixture(1);await report(room,'playing',{positionMs:0});const before=await state(room);
  await time(room,room.now+30000);await report(room,'playing',{positionMs:0});room.socket.send('{"type":"ping"}');await until(()=>room.socket.events.some(event=>event.serverNow===room.now));assert.equal((await state(room)).idleExpiresAt,before.idleExpiresAt);
  await report(room,'blocked',{errorCode:'PLAYER_BLOCKED'});assert.equal((await state(room)).idleExpiresAt,before.idleExpiresAt);return{stalePlayingNoActivity:true,pingNoActivity:true,blockedNoActivity:true};
 });
 await check('M4-T23 definite100/101/150 only two auto advances; third stops and invalidates metadata',async()=>{
  const room=await fixture(5),initial=await state(room);for(const code of [100,101])await report(room,'error',{iframeErrorCode:code,errorCode:'VIDEO_UNAVAILABLE'});
  const beforeThird=await state(room);await report(room,'error',{iframeErrorCode:150,errorCode:'VIDEO_UNAVAILABLE'});let after=await state(room);assert.equal(after.current.itemId,beforeThird.current.itemId);assert.equal(after.waiting.length,2);assert.equal(after.playback.desired,'paused');assert.equal(after.playback.observed,'error');await report(room,'error',{iframeErrorCode:150,errorCode:'VIDEO_UNAVAILABLE'});assert.equal((await state(room)).current.itemId,after.current.itemId);
  const namespace=await mf.getDurableObjectNamespace('SEARCH_QUOTA');let invalidated=false;for(let i=0;i<30&&!invalidated;i++){const response=await namespace.get(namespace.idFromName('project')).fetch('https://internal.invalid/verified-video',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({roomId:room.roomId,actorScope:'a'.repeat(64),videoId:initial.current.video.videoId})});invalidated=response.status===422;await response.text();if(!invalidated)await new Promise(resolve=>setTimeout(resolve,10));}assert.ok(invalidated);
  await command(room,'player.skip',{expectedPlaybackId:after.playback.playbackId});after=await state(room);assert.equal(after.waiting.length,1);return{autoAdvanceMaximum:2,thirdRequiresHostAction:true,repeatedErrorNoDrain:true,sharedMetadataInvalidated:true,manualSkipWorks:true};
 });
 await check('M4-T23 transient5/153/network/autoplay never advance; invalid report mapping rejected',async()=>{
  const room=await fixture(3),before=await state(room);await report(room,'error',{iframeErrorCode:5,errorCode:'YOUTUBE_UNAVAILABLE'});await report(room,'error',{iframeErrorCode:153,errorCode:'PLAYER_IDENTITY'});await report(room,'paused');assert.equal((await state(room)).playback.errorCode,'PLAYER_IDENTITY');await report(room,'blocked',{errorCode:'PLAYER_BLOCKED'});await report(room,'error',{errorCode:'YOUTUBE_UNAVAILABLE'});
  const after=await state(room);assert.equal(after.current.itemId,before.current.itemId);assert.deepEqual(after.waiting,before.waiting);await report(room,'error',{iframeErrorCode:100,errorCode:'YOUTUBE_UNAVAILABLE'},422);await report(room,'ended',{},422);return{transientAndIdentityPreserveEntireQueue:true,blockedRequiresGesture:true,endedAfterErrorRejected:true};
 });
 await check('M4-PROGRESS-THROTTLE sub30s reports do not rewrite position or broadcast each tick',async()=>{
  const room=await fixture(1);await report(room,'playing',{positionMs:0});const before=await state(room);await until(()=>room.socket.events.some(event=>event.type==='room.snapshot'&&event.version===before.version));const events=room.socket.events.length;
  for(let i=0;i<3;i++)await report(room,'playing',{positionMs:1000});const held=await state(room);assert.equal(held.playback.observedAt,before.playback.observedAt);assert.equal(held.playback.positionMs,0);assert.equal(held.idleExpiresAt,before.idleExpiresAt);assert.equal(room.socket.events.length,events);
  await time(room,room.now+30000);await report(room,'playing',{positionMs:30000});const progressed=await state(room);await until(()=>room.socket.events.length>events);assert.equal(progressed.version,before.version);assert.ok(progressed.playback.observedAt>before.playback.observedAt);assert.ok(progressed.idleExpiresAt>before.idleExpiresAt);return{noSub30sPositionWrite:true,noPerTickBroadcast:true,progressSameVersionNewObservedAt:true};
 });
 await check('M4-ASYNC-REVOKE guest removed while metadata awaits cannot mutate queue',async()=>{
  const room=await fixture(1),guest=await join(room);const devices=(await api(`/api/v1/rooms/${room.roomId}/devices`,{host:room.host})).data;mode='held';const entered=new Promise(resolve=>{holding=resolve;});
  const pending=command(room,'queue.add',{videoId:video()},{session:guest.session,expected:403});await entered;
  try{await api(`/api/v1/rooms/${room.roomId}/admin`,{host:room.host,body:{commandId:randomUUID(),type:'revoke',sessionId:devices[0].sessionId}});}finally{mode='normal';released();}
  const denied=await pending;assert.equal(denied.error.code,'SESSION_REVOKED');assert.equal((await state(room)).waiting.length,0);return{recheckedSessionAfterMetadata:true,noLateGuestMutation:true};
 });
 await check('M4-METADATA server rejects forged title/unknown/unembeddable; upstream failure preserves queue',async()=>{
  const room=await fixture(1),before=await state(room),missing=video();omitted.add(missing);await command(room,'queue.add',{videoId:missing},{expected:422});await command(room,'queue.add',{videoId:video(),title:'FORGED'},{expected:422});mode='http';const commandId=randomUUID(),id=video();await command(room,'queue.add',{videoId:id},{commandId,expected:503});const calls=counts.videos;mode='normal';await command(room,'queue.add',{videoId:id},{commandId,expected:503});assert.equal(counts.videos,calls);assert.deepEqual((await state(room)).current,before.current);assert.deepEqual((await state(room)).waiting,before.waiting);return{missingRejected:true,clientMetadataRejected:true,failedOutcomeReplayedNoRetry:true,queuePreserved:true};
 });
 await check('M4-INVALIDATION shared cache failure cannot discard current or lose report retry',async()=>{
  const room=await fixture(3),before=await state(room),sql=await mf.unsafeGetDurableObjectStorage('m4-integration','TestSearchQuotaDO',{name:'project'});
  await sql.exec('CREATE TABLE IF NOT EXISTS _test_fault(value TEXT PRIMARY KEY)');await sql.exec("INSERT INTO _test_fault VALUES('invalidate')");
  const body={reportId:randomUUID(),generation:before.playback.generation,playbackId:before.playback.playbackId,instructionId:before.playback.instructionId,observed:'error',positionMs:0,durationMs:before.current.video.durationMs,visible:true,iframeErrorCode:100,errorCode:'VIDEO_UNAVAILABLE'};
  try{await api(`/api/v1/rooms/${room.roomId}/player-report`,{host:room.host,body,expected:503});assert.equal((await state(room)).current.itemId,before.current.itemId);assert.equal((await(await roomSql(room)).exec('SELECT report_id FROM player_reports WHERE report_id=?',body.reportId)).length,0);}finally{await sql.exec("DELETE FROM _test_fault WHERE value='invalidate'");}
  await api(`/api/v1/rooms/${room.roomId}/player-report`,{host:room.host,body});assert.equal((await state(room)).current.itemId,before.waiting[0].itemId);return{invalidationFailurePreservesCurrent:true,noLostAcceptedReceipt:true,explicitSameReportRetryAdvancesOnce:true};
 });
 await check('M4-AUTH host-only reports, CSRF, cross-room and WS mutation denied',async()=>{
  const a=await fixture(1),b=await fixture(),guest=await join(a);await api(`/api/v1/rooms/${a.roomId}/player-report`,{session:guest.session,body:{},expected:403});await api(`/api/v1/rooms/${b.roomId}/commands`,{session:guest.session,body:{},expected:403});await api(`/api/v1/rooms/${a.roomId}/commands`,{body:{},expected:401});await api(`/api/v1/rooms/${a.roomId}/commands`,{session:guest.session,body:{},headers:{Origin:'https://attacker.invalid'},expected:403});
  const socket=await ws(a,guest.session);socket.send(JSON.stringify({type:'player.skip'}));await until(()=>socket.closed);assert.equal((await state(a)).waiting.length,0);assert.ok((await state(a)).current);return{hostOnlyObserved:true,crossRoomAndCSRFBlocked:true,httpMutationOnly:true};
 });
 await check('M4-T24 hibernation ping and offline grace preserve queue; reconnect takes fresh snapshot',async()=>{
  const room=await fixture(3),guest=await join(room),before=await state(room);await mf.unsafeEvictDurableObject('m4-integration','TestRoomDO',{name:room.roomId,webSockets:'hibernate'});const previousEvents=room.socket.events.length;room.socket.send('{"type":"ping"}');await until(()=>room.socket.events.length>previousEvents);
  await time(room,BASE+120000);await command(room,'player.skip',{expectedPlaybackId:before.playback.playbackId},{session:guest.session,expected:403});assert.deepEqual((await state(room)).waiting,before.waiting);
  const resumed=await ws(room);room.socket=resumed;const after=await state(room);assert.equal(after.playback.generation,before.playback.generation+1);assert.deepEqual(after.waiting,before.waiting);assert.equal(after.idleExpiresAt,before.idleExpiresAt);return{forcedHibernationSameSocket:true,graceBlocksWebMutation:true,reconnectNewGeneration:true,queueAndIdleRetained:true};
 });
 await check('M4-T25 close while sockets and metadata request open cannot resurrect room',async()=>{
  const room=await fixture(2),guest=await join(room),guestSocket=await ws(room,guest.session);mode='held';const entered=new Promise(resolve=>{holding=resolve;});
  const add=command(room,'queue.add',{videoId:video()},{expected:410});await entered;
  try{await api(`/api/v1/rooms/${room.roomId}/admin`,{host:room.host,body:{commandId:randomUUID(),type:'close'}});try{await until(()=>guestSocket.closed&&room.socket.closed);}catch{throw new Error(JSON.stringify({reason:'Close sockets missing',server:await debugSockets(room),guestEvents:guestSocket.events.map(event=>event.type),hostEvents:room.socket.events.map(event=>event.type),guestClosed:guestSocket.closed,hostClosed:room.socket.closed}));}}finally{mode='normal';released();}
  await add;const sql=await roomSql(room);for(const table of ['room','queue_items','playback','commands','command_intents','player_reports','web_sessions','ws_tickets'])assert.equal((await sql.exec(`SELECT COUNT(*) AS n FROM ${table}`))[0].n,0);return{allSocketsClosed:true,lateMetadataCannotRevive:true,queueAndCredentialAndReceiptRowsCleared:true};
 });
 await check('M4-METADATA-TTL exact20d queue data is deleted before snapshot without auto drain',async()=>{
  const room=await fixture(3),snapshot=await state(room),cutoff=room.now-1728000000;const sql=await roomSql(room);await sql.exec('UPDATE queue_items SET metadata_fetched_at=? WHERE id=?',cutoff,snapshot.waiting[0].itemId);const after=await state(room);assert.equal(after.waiting.length,1);assert.equal(after.current.itemId,snapshot.current.itemId);assert.equal((await sql.exec('SELECT id FROM queue_items WHERE metadata_fetched_at<=?',cutoff)).length,0);return{expiredMetadataNotReturned:true,expiredRowDeleted:true,currentNotAdvanced:true,unsafeSqlOnlyToReachBoundary:true};
 });
 await check('M4-RESTART durable queue/desired/receipts survive actual runtime restart',async()=>{
  const room=await fixture(3),before=await state(room),commandId=randomUUID();await command(room,'player.pause',{expectedPlaybackId:before.playback.playbackId},{commandId});const paused=await state(room);await mf.dispose();mf=new Miniflare(options());const after=await state(room);assert.deepEqual(after.waiting,paused.waiting);assert.equal(after.playback.desired,'paused');await command(room,'player.pause',{expectedPlaybackId:before.playback.playbackId},{commandId});const columns=await(await roomSql(room)).exec("SELECT name FROM sqlite_master WHERE type='table'");assert.ok(!columns.some(row=>/history|favorite/i.test(row.name)));return{runtimeRestartSamePersistence:true,desiredAndQueueRetained:true,idempotentReceiptRetained:true,noHistoryTables:true};
 });
}finally{
 for(const socket of sockets)try{socket.close();}catch{/* Disposed fixture runtime. */}
 await mf.dispose();await writeFile('docs/evidence/M8/playback-integration-results.json',JSON.stringify({atUTC:new Date().toISOString(),runtime:'local workerd SQLite DO, explicit provider fixtures/fake clock, real HTTP and native WS hibernation',actualYouTubePlayback:false,actualCloudflareDeployment:false,persistence,results},null,2));
}

import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import QRCode from 'qrcode';
import jsQR from 'jsqr';

const evidence = 'docs/evidence/M8';
await mkdir(evidence, { recursive: true }); await mkdir('.test-dist', { recursive: true });
await build({ entryPoints: ['tests/integration/m2-worker.ts'], outfile: '.test-dist/m2-worker.mjs', bundle: true, platform: 'browser', format: 'esm', target: 'es2022', external: ['cloudflare:workers'], loader: { '.sql': 'text' } });
const base = 'https://karaoke.test'; const epoch = 1900000000000;
const token = () => randomBytes(32).toString('base64url');
const operator = token(); const qrKey = token(); const rateKey = token();
let upstreamCalls = 0;
const persistence = `.state/m2-integration-${Date.now()}`;
const options = () => convertV4MiniflareOptions({ name: 'm2-integration', modules: true, scriptPath: '.test-dist/m2-worker.mjs', compatibilityDate: '2026-12-03', unsafeInspectDurableObjects: true, resourcePersistencePath: persistence,
  durableObjects: { DIRECTORY: { className: 'TestDirectoryDO', useSQLite: true }, ROOM: { className: 'TestRoomDO', useSQLite: true }, SEARCH_QUOTA: { className: 'SearchQuotaDO', useSQLite: true } },
  bindings: { ENVIRONMENT: 'production', HOST_OPERATOR_SECRET: operator, QR_ENCRYPTION_KEY: qrKey, RATE_KEY_SECRET: rateKey },
  outboundService: () => { upstreamCalls++; return new Response('External network disabled in M2 integration', {status:503}); },
  serviceBindings: { ASSETS: () => new Response('M2 API integration asset fixture', { status: 404 }) }
});
let mf = new Miniflare(options());
const results = []; const sockets = []; let sequence = 0;
async function request(path, { method = 'GET', host, session, body, headers = {}, ip = `192.0.2.${++sequence % 250 + 1}`, expected = 200 } = {}) {
  const response = await mf.dispatchFetch(base + path, { method, headers: { ...(host ? { Authorization: `Bearer ${host.hostToken}` } : {}), ...(session ? { Cookie: session } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json', Origin: base, 'X-Karaoke-Request': '1' }), 'CF-Connecting-IP': ip, ...headers }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
  assert.equal(response.status, expected, `${method} ${path.replace(/[A-Za-z0-9_-]{30,}/g,'[id]')} status`);
  const json = await response.json();
  if (expected === 200) assert.equal(json.ok, true); else assert.equal(json.ok, false);
  return { data: json.data, error: json.error, response, session: response.headers.get('Set-Cookie')?.split(';')[0] };
}
const storage = (binding, className, name) => mf.unsafeGetDurableObjectStorage('m2-integration', className, { name });
const dirSql = () => storage('DIRECTORY', 'TestDirectoryDO', 'directory');
const roomSql = roomId => storage('ROOM', 'TestRoomDO', roomId);
async function setTime(time, roomId) {
  const sql = roomId ? await roomSql(roomId) : await dirSql();
  await sql.exec('INSERT INTO _test_clock VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET value=excluded.value', time);
}
async function control(roomId, operation, body = {}) {
  const namespace = await mf.getDurableObjectNamespace(roomId ? 'ROOM' : 'DIRECTORY');
  const response = await namespace.get(namespace.idFromName(roomId ?? 'directory')).fetch('https://test.invalid/__test/' + operation, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal(response.status, 200, `test-only ${operation} hook`); return response.json();
}
async function enroll(platform = 'tv') {
  const secret = token(); const enrollmentId = randomUUID();
  await request('/api/v1/operator/enrollments', { method: 'POST', host: { hostToken: operator }, body: { secret, enrollmentId, platform } });
  const enrolled = await request('/api/v1/hosts/enroll', { method: 'POST', body: { secret, platform } }); return enrolled.data;
}
async function create(host, key = randomUUID(), expected = 200) { return request('/api/v1/rooms', { method: 'POST', host, headers: { 'Idempotency-Key': key }, body: {}, expected }); }
async function fixture(platform = 'tv') { const host = await enroll(platform); const created = await create(host); return { host, ...created.data }; }
async function join(room, extra = {}) { return request('/api/v1/join', { method: 'POST', body: { code: room.code, requestId: randomUUID() }, ...extra }); }
async function admin(room, type, extra = {}) { return request(`/api/v1/rooms/${room.roomId}/admin`, { method: 'POST', host: room.host, body: { commandId: randomUUID(), type, ...extra } }); }
async function state(room, extra = {}) { return (await request(`/api/v1/rooms/${room.roomId}/state`, { host: room.host, ...extra })).data; }
async function ticket(room, credential = { host: room.host }) { return (await request(`/api/v1/rooms/${room.roomId}/ws-ticket`, { method: 'POST', ...credential, body: {} })).data; }
async function socket(room, issued, expected = 101, extra = {}) {
  const response = await mf.dispatchFetch(base + `/ws/rooms/${room.roomId}`, { headers: { Origin: base, Upgrade: 'websocket', 'Sec-WebSocket-Protocol': `karaoke.v1,ticket.${issued.ticket}`, ...extra } });
  assert.equal(response.status, expected, 'WebSocket handshake status');
  if (expected !== 101) return;
  assert.equal(response.headers.get('Sec-WebSocket-Protocol'), 'karaoke.v1');
  const ws = response.webSocket; ws.accept(); sockets.push(ws); return ws;
}
function exchange(ws, message = '{"type":"ping"}') {
  return new Promise((resolve,reject) => {
    const timer=setTimeout(()=>{ ws.removeEventListener('message',handler); reject(new Error('WS message timeout')); },5000);
    const handler=event=>{ clearTimeout(timer); ws.removeEventListener('message',handler); resolve(JSON.parse(String(event.data))); };
    ws.addEventListener('message',handler); ws.send(message);
  });
}
function closed(ws) { return new Promise((resolve,reject)=> { if (ws.readyState >= 2) return resolve(true); const timer=setTimeout(()=>reject(new Error('WS close timeout')),5000); ws.addEventListener('close',()=>{clearTimeout(timer);resolve(true);},{once:true}); }); }
async function check(id, work) {
  try { const observed=await work(); results.push({ id,status:'PASS',observed }); console.log(`PASS ${id}: ${JSON.stringify(observed)}`); }
  catch(error) { const message=String(error.message).replace(/[A-Za-z0-9_-]{43,}/g,'[redacted]'); results.push({id,status:'FAIL',error:message}); console.error(`FAIL ${id}: ${message}`); process.exitCode=1; }
}
let basic;
try {
 await check('M2-T01 home/active lookup does not create a room',async()=>{
   const host=await enroll(); const active=await request('/api/v1/hosts/me/active-room',{host}); assert.equal(active.data,null);
   const sql=await dirSql(); assert.equal((await sql.exec('SELECT COUNT(*) AS count FROM rooms_index'))[0].count,0); return {active:null,roomCount:0,upstreamCalls:0};
 });
 await check('M2-ENROLL one-use, platform, expiry and operator access',async()=>{
   await request('/api/v1/operator/enrollments',{method:'POST',body:{secret:token(),enrollmentId:randomUUID(),platform:'tv'},expected:401});
   const secret=token(),enrollmentId=randomUUID();
   await request('/api/v1/operator/enrollments',{method:'POST',host:{hostToken:operator},body:{secret,enrollmentId,platform:'tv'}});
   await request('/api/v1/hosts/enroll',{method:'POST',body:{secret,platform:'windows'},expected:401});
   const outcomes=await Promise.all([0,1].map(async()=>{const response=await mf.dispatchFetch(base+'/api/v1/hosts/enroll',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret,platform:'tv'})});await response.text();return response.status;}));
   assert.deepEqual(outcomes.sort(),[200,401]);
   const stale=token();await request('/api/v1/operator/enrollments',{method:'POST',host:{hostToken:operator},body:{secret:stale,enrollmentId:randomUUID(),platform:'tv'}});
   await setTime(epoch+600000);await request('/api/v1/hosts/enroll',{method:'POST',body:{secret:stale,platform:'tv'},expected:401});await setTime(epoch);
   return {concurrentConsumeStatuses:outcomes,expiredAt10Minutes:true,platformBound:true,noPublicHostMint:true};
 });
 await check('M2-T02 leading zero, concurrent retries, collision and one-room-per-host',async()=>{
   const sql=await dirSql();await sql.exec('CREATE TABLE IF NOT EXISTS _test_codes(value TEXT NOT NULL)');await sql.exec("INSERT INTO _test_codes VALUES('000123'),('000123'),('000124')");
   const host=await enroll(); const key=randomUUID();
   const created=await Promise.all(Array.from({length:5},()=>create(host,key)));basic={host,...created[0].data};
   assert.ok(created.every(value=>value.data.roomId===basic.roomId && value.data.joinUrl===basic.joinUrl),'same key must preserve room and QR');assert.equal(basic.code,'000123');
   const second=await fixture('windows');assert.equal(second.code,'000124');
   await create(host,randomUUID(),409);const count=await sql.exec("SELECT COUNT(*) AS count FROM rooms_index WHERE host_id=? AND state IN ('pending','active')",host.hostId);assert.equal(count[0].count,1);
   return {retryCount:5,uniqueRoomCount:1,leadingZeroPreserved:true,collisionRetried:true,independentHostRoom:true};
 });
 await check('M2-T02-SAGA crash after Room init reconciles on retry',async()=>{
   const host=await enroll();const key=randomUUID();const sql=await dirSql();await sql.exec('CREATE TABLE IF NOT EXISTS _test_fault(value TEXT PRIMARY KEY)');await sql.exec("INSERT INTO _test_fault VALUES('after-init')");
   await create(host,key,503);const pending=await sql.exec('SELECT room_id,state FROM rooms_index WHERE host_id=?',host.hostId);assert.equal(pending[0].state,'pending');
   await mf.unsafeEvictDurableObject('m2-integration','TestDirectoryDO',{name:'directory'});
   const retried=await create(host,key);assert.equal(retried.data.roomId,pending[0].room_id);const rows=await sql.exec('SELECT state FROM rooms_index WHERE host_id=?',host.hostId);assert.deepEqual(rows,[{state:'active'}]);return {injectedFailureBoundary:'after durable Room init/before Directory active',sameReservationAfterEviction:true};
 });
 await check('M2-T03 six concurrent joins reserve exactly five slots',async()=>{
   const fresh=await fixture(); const responses=await Promise.all(Array.from({length:6},async()=>{const body={code:fresh.code,requestId:randomUUID()};const response=await mf.dispatchFetch(base+'/api/v1/join',{method:'POST',headers:{'Content-Type':'application/json',Origin:base,'X-Karaoke-Request':'1','CF-Connecting-IP':`198.51.100.${++sequence}`},body:JSON.stringify(body)});const data=await response.json();return {status:response.status,code:data.error?.code};}));
   assert.equal(responses.filter(value=>value.status===200).length,5);assert.equal(responses.filter(value=>value.status===409&&value.code==='ROOM_FULL').length,1);assert.equal((await state(fresh)).webCount,5);return {successes:5,roomFull:1,validStoredSessions:5};
 });
 await check('M2-T04 manual/real QR decode, cookie reuse and lost-response retry',async()=>{
   const fresh=await fixture();const joined=await join(fresh);const setCookie=joined.response.headers.get('Set-Cookie');for(const flag of ['HttpOnly','Secure','SameSite=Strict','Path=/'])assert.ok(setCookie.includes(flag));assert.ok(!setCookie.includes('Max-Age='));
   const repeat=await join(fresh,{session:joined.session});assert.ok(repeat.session===joined.session,'cookie stable across tabs');assert.equal(repeat.data.snapshot.webCount,1);
   const matrix=QRCode.create(fresh.joinUrl,{errorCorrectionLevel:'M'}).modules;const scale=6,margin=4,width=(matrix.size+margin*2)*scale;const pixels=new Uint8ClampedArray(width*width*4);pixels.fill(255);
   for(let y=0;y<matrix.size;y++)for(let x=0;x<matrix.size;x++)if(matrix.data[y*matrix.size+x])for(let dy=0;dy<scale;dy++)for(let dx=0;dx<scale;dx++){const index=(((y+margin)*scale+dy)*width+(x+margin)*scale+dx)*4;pixels[index]=pixels[index+1]=pixels[index+2]=0;}
   const decoded=jsQR(pixels,width,width);assert.ok(decoded?.data===fresh.joinUrl,'real QR round trip');
   const qrToken=new URL(decoded.data).hash.slice('#token='.length);const requestId=randomUUID();const qrJoin=await join(fresh,{body:{qrToken,requestId}});const retry=await join(fresh,{body:{qrToken,requestId}});assert.ok(qrJoin.session===retry.session,'lost-response retry reissues same cookie');assert.equal(retry.data.snapshot.webCount,2);
   assert.equal(JSON.stringify(qrJoin.data).includes('qrToken'),false);assert.equal(JSON.stringify(qrJoin.data).includes('cookieToken'),false);
   return {realQrLibraries:'qrcode + jsqr, generated/decoded in memory; secret not written',decodedUrlMatches:true,cookieFlags:true,reusedSlot:true,idempotentLostResponse:true};
 });
 await check('M2-CSRF cross-origin, missing custom header, media type and body cap',async()=>{
   const fresh=await fixture();const joined=await join(fresh);
   await request('/api/v1/join',{method:'POST',body:{code:fresh.code,requestId:randomUUID()},headers:{Origin:'https://evil.invalid'},expected:403});
   await request('/api/v1/join',{method:'POST',body:{code:fresh.code,requestId:randomUUID()},headers:{'X-Karaoke-Request':''},expected:403});
   await request(`/api/v1/rooms/${fresh.roomId}/ws-ticket`,{method:'POST',session:joined.session,body:{},headers:{Origin:''},expected:403});
   await request('/api/v1/join',{method:'POST',body:'{}',headers:{'Content-Type':'text/plain'},expected:403});
   await request('/api/v1/join',{method:'POST',body:JSON.stringify({padding:'x'.repeat(9000)}),expected:422});
   return {foreignOriginDenied:true,customHeaderRequired:true,jsonRequired:true,maxBodyBytes:8192};
 });
 await check('M2-T10 host-only admin/report, cross-room and unauthenticated commands',async()=>{
   const a=await fixture(),b=await fixture();const guest=await join(a);const body={commandId:randomUUID(),type:'close'};
   for(const path of ['admin','player-report'])await request(`/api/v1/rooms/${a.roomId}/${path}`,{method:'POST',session:guest.session,body:path==='admin'?body:{},expected:403});
   await request(`/api/v1/rooms/${b.roomId}/state`,{session:guest.session,expected:403});await request(`/api/v1/rooms/${b.roomId}/state`,{host:a.host,expected:403});
   for(const path of ['commands','search','player-report'])await request(`/api/v1/rooms/${a.roomId}/${path}`,{method:'POST',body:{},expected:401});
   const snapshot=await state(a,{host:undefined,session:guest.session});assert.ok(!('qrToken'in snapshot)&&!('devices'in snapshot));
   await request(`/api/v1/rooms/${a.roomId}/commands`,{method:'POST',session:guest.session,body:{commandId:randomUUID(),type:'player.skip',payload:{expectedPlaybackId:'fixture'}},expected:409});
   return {hostOnlyDenied:true,crossRoomDenied:true,unauthenticatedCommandsDenied:true,authorizedStalePlayback409:true};
 });
 await check('M2-T09 revoke locks admissions, invalidates WS and preserves immutable QR',async()=>{
   const fresh=await fixture();const guest=await join(fresh);const devices=(await request(`/api/v1/rooms/${fresh.roomId}/devices`,{host:fresh.host})).data;
   const ws=await socket(fresh,await ticket(fresh,{session:guest.session}));await exchange(ws);const closedPromise=closed(ws);
   await admin(fresh,'revoke',{sessionId:devices[0].sessionId});await closedPromise;
   await request(`/api/v1/rooms/${fresh.roomId}/state`,{session:guest.session,expected:403});await join(fresh,{expected:403});
   await admin(fresh,'unlock');const old=await join(fresh,{session:guest.session,expected:403});assert.equal(old.error.code,'SESSION_REVOKED');
   await join(fresh);const info=(await request(`/api/v1/rooms/${fresh.roomId}/join-info`,{host:fresh.host})).data;assert.ok(info.joinUrl===fresh.joinUrl,'QR must remain immutable');return {revokedSocketClosed:true,admissionLocked:true,oldSessionNotReused:true,explicitUnlockAllowsNewSession:true,qrStable:true};
 });
 await check('M2-LEAVE self leave frees slot without changing other guests',async()=>{
   const fresh=await fixture();const a=await join(fresh),b=await join(fresh);const left=await request(`/api/v1/rooms/${fresh.roomId}/leave`,{method:'POST',session:a.session,body:{commandId:randomUUID()}});assert.ok(left.response.headers.get('Set-Cookie').includes('Max-Age=0'));
   assert.equal((await state(fresh)).webCount,1);await state(fresh,{host:undefined,session:b.session});await state(fresh,{host:undefined,session:a.session,expected:403});return {validSessionsAfterLeave:1,cookieCleared:true,otherGuestUnaffected:true};
 });
 await check('M2-T24 host grace boundary blocks join/mutation, retains queue and resumes',async()=>{
   const fresh=await fixture();const guest=await join(fresh);const sql=await roomSql(fresh.roomId);
   await sql.exec("INSERT INTO queue_items(id,video_id,title,channel,thumbnail_url,duration_ms,metadata_fetched_at,added_by,position,status,created_at) VALUES('fixture-item','M7lc1UVf-VE','TEST ONLY','fixture','https://i.ytimg.com/vi/M7lc1UVf-VE/default.jpg',100000,?,'Khách',0,'waiting',?)",epoch,epoch);
   const deadline=(await state(fresh)).idleExpiresAt;await setTime(epoch+119999,fresh.roomId);assert.equal((await state(fresh)).hostOnline,true);
   await setTime(epoch+120000,fresh.roomId);assert.equal((await state(fresh)).hostOnline,false);
   const fail=await join(fresh,{expected:403});assert.equal(fail.error.code,'HOST_OFFLINE');
   const blocked=await request(`/api/v1/rooms/${fresh.roomId}/commands`,{method:'POST',session:guest.session,body:{commandId:randomUUID(),type:'player.skip',payload:{expectedPlaybackId:'p'}},expected:403});assert.equal(blocked.error.code,'HOST_OFFLINE');
   const ws=await socket(fresh,await ticket(fresh));const resumed=await exchange(ws);assert.equal(resumed.data.hostOnline,true);assert.equal(resumed.data.waiting.length,1);assert.equal(resumed.data.idleExpiresAt,deadline);return {onlineAt119999:true,offlineAt120000:true,webMutationDenied:true,queueRetained:true,resumeDoesNotExtendIdle:true};
 });
 await check('M2-T25 one-use ticket replay, expiry, Origin and WS mutation rejected',async()=>{
   const fresh=await fixture();const issued=await ticket(fresh);const ws=await socket(fresh,issued);await exchange(ws);await socket(fresh,issued,401);
   const expiry=await ticket(fresh);await setTime(epoch+30000,fresh.roomId);await socket(fresh,expiry,401);
   const foreign=await ticket(fresh);await socket(fresh,foreign,403,{Origin:'https://evil.invalid'});
   const invalidMessage=await exchange(ws,JSON.stringify({type:'queue.add',payload:{videoId:'M7lc1UVf-VE'}}));assert.equal(invalidMessage.type,'error');
   const serialized=JSON.stringify(invalidMessage);assert.ok(!serialized.includes('ticket.')&&!serialized.includes(fresh.host.hostToken));return {ticketReplay401:true,expiryAt30Seconds:true,foreignOrigin403:true,wsMutationRejected:true};
 });
 await check('M2-T05 >4h activity keeps same QR/code; guests have no idle TTL',async()=>{
   const fresh=await fixture();const guest=await join(fresh);const sql=await roomSql(fresh.roomId);
   for(let step=1;step<=10;step++){await setTime(epoch+step*30*60000,fresh.roomId);await sql.exec('UPDATE room SET host_last_seen=?',epoch+step*30*60000);await control(fresh.roomId,'activity');}
   const info=(await request(`/api/v1/rooms/${fresh.roomId}/join-info`,{host:fresh.host})).data;assert.ok(info.joinUrl===fresh.joinUrl,'no fixed QR TTL');assert.equal(info.code,fresh.code);assert.equal((await state(fresh,{host:undefined,session:guest.session})).webCount,1);
   return {elapsedHours:5,sameQr:true,sameCode:true,guestSlotStillValid:true,activitySource:'test-only accepted-business-action witness; real search/queue belongs to M3/M4'};
 });
 await check('M2-T06 59:59 vs 60:00 with delayed alarm and read-time expiry',async()=>{
   const fresh=await fixture();const guest=await join(fresh);
   await setTime(epoch+3599000,fresh.roomId);assert.equal((await state(fresh)).status,'active');
   await setTime(epoch+3600000,fresh.roomId);await state(fresh,{expected:410});await state(fresh,{host:undefined,session:guest.session,expected:410});
   const sql=await roomSql(fresh.roomId);for(const table of ['room','web_sessions','queue_items','playback','commands','ws_tickets','join_receipts'])assert.equal((await sql.exec(`SELECT COUNT(*) AS count FROM ${table}`))[0].count,0);
   assert.equal((await sql.exec('SELECT COUNT(*) AS count FROM closed_room_tombstone'))[0].count,1);return {activeAt3599000:true,closedAt3600000:true,alarmDeliveryRequired:false,sensitiveRowsDeleted:true};
 });
 await check('M2-T07 activity witness rejects stale/paused/hidden/implausible reports',async()=>{
   const fresh=await fixture();const sql=await roomSql(fresh.roomId);const before=(await state(fresh)).idleExpiresAt;
   await sql.exec("INSERT INTO playback(singleton,playback_id,desired,observed,pos_ms,observed_at,generation) VALUES(1,'fixture-p','playing','playing',1000,?,0)",epoch);
   await setTime(epoch+30000,fresh.roomId);const report={reportId:randomUUID(),playbackId:'fixture-p',generation:0,observed:'playing',positionMs:31000,durationMs:300000,visible:true};
   for(const changed of [{generation:99},{playbackId:'old'},{visible:false},{observed:'paused'},{positionMs:1000},{positionMs:999999}])assert.equal((await control(fresh.roomId,'progress',{...report,...changed})).valid,false);
   assert.equal((await state(fresh)).idleExpiresAt,before);assert.equal((await control(fresh.roomId,'progress',report)).valid,true);assert.equal((await state(fresh)).idleExpiresAt,epoch+30000+3600000);
   return {rejectedStaleOrNoProgress:6,validWitnessExtendsIdle:true,scope:'lifecycle primitive + synthetic playback row; actual official player T07 remains NOT TESTED'};
 });
 await check('M2-T08 close/new removes secrets/queue/tickets, rejects old QR and WS',async()=>{
   const fresh=await fixture();const guest=await join(fresh);const sql=await roomSql(fresh.roomId);await sql.exec("INSERT INTO queue_items(id,video_id,title,channel,thumbnail_url,duration_ms,metadata_fetched_at,added_by,position,status,created_at) VALUES('close-fixture','M7lc1UVf-VE','TEST ONLY','fixture','https://i.ytimg.com/vi/M7lc1UVf-VE/default.jpg',100000,?,'Khách',0,'waiting',?)",epoch,epoch);await sql.exec("INSERT INTO playback(singleton,desired,observed,generation) VALUES(1,'idle','idle',0)");const ws=await socket(fresh,await ticket(fresh,{session:guest.session}));await exchange(ws);const closeWait=closed(ws);
   await admin(fresh,'close');await closeWait;await join(fresh,{body:{qrToken:new URL(fresh.joinUrl).hash.slice(7),requestId:randomUUID()},expected:422});
   const next=await create(fresh.host);assert.ok(next.data.roomId!==fresh.roomId&&next.data.joinUrl!==fresh.joinUrl,'new room must have new credential');await request(`/api/v1/rooms/${next.data.roomId}/state`,{session:guest.session,expected:403});
   for(const table of ['room','web_sessions','queue_items','playback','commands','ws_tickets','ws_ticket_context','join_receipts'])assert.equal((await sql.exec(`SELECT COUNT(*) AS count FROM ${table}`))[0].count,0);return {oldQrRejected:true,oldSocketClosed:true,newRoomIndependent:true,nonEmptyQueueAndPlayerDeleted:true,noSensitiveOldRows:true};
 });
 await check('M2-HOST-REVOKE credential revoke closes authority and rejects subsequent use',async()=>{
   const fresh=await fixture();const guest=await join(fresh);await request(`/api/v1/operator/hosts/${fresh.host.hostId}/revoke`,{method:'POST',host:{hostToken:operator},body:{commandId:randomUUID()}});
   await request('/api/v1/hosts/me/active-room',{host:fresh.host,expected:401});await state(fresh,{host:undefined,session:guest.session,expected:410});await create(fresh.host,randomUUID(),401);return {oldBearer401:true,guestRoomClosed:true,newCreateDenied:true};
 });
 await check('M2-RATE public invalid join rate cap and typed Retry-After',async()=>{
   for(let i=0;i<10;i++)await request('/api/v1/join',{method:'POST',ip:'203.0.113.250',body:{code:'999999',requestId:randomUUID()},expected:422});
   const limited=await request('/api/v1/join',{method:'POST',ip:'203.0.113.250',body:{code:'999999',requestId:randomUUID()},expected:429});assert.equal(limited.error.code,'RATE_LIMITED');assert.ok(Number(limited.response.headers.get('Retry-After'))>0);const buckets=await (await dirSql()).exec('SELECT scope FROM directory_rate_buckets');assert.ok(!JSON.stringify(buckets).includes('203.0.113.250'));return {invalidAttempts:10,nextStatus:429,retryAfterPresent:true,noRawIpStored:true};
 });
 await check('M2-RESTART persistent session/QR and same WS across hibernation',async()=>{
   const fresh=await fixture();const guest=await join(fresh);const ws=await socket(fresh,await ticket(fresh));await exchange(ws);
   await mf.unsafeEvictDurableObject('m2-integration','TestRoomDO',{name:fresh.roomId,webSockets:'hibernate'});const after=await exchange(ws);assert.equal(after.type,'room.snapshot');
   for(const socket of sockets.splice(0))try{socket.close();}catch{/* Already closed. */}
   await mf.dispose();mf=new Miniflare(options());const info=(await request(`/api/v1/rooms/${fresh.roomId}/join-info`,{host:fresh.host})).data;assert.ok(info.joinUrl===fresh.joinUrl,'encrypted QR survives restart');await state(fresh,{host:undefined,session:guest.session});
   await setTime(epoch+3600000,fresh.roomId);await state(fresh,{expected:410});return {sameSocketAfterForcedHibernate:true,sessionAfterRuntimeRestart:true,stableEncryptedQr:true,deadlineStillEnforced:true};
 });
 await check('M2-CLEANUP stale index/tombstone deletion never resurrects Room',async()=>{
   const fresh=await fixture();await admin(fresh,'close');await control(fresh.roomId,'alarm');const sql=await dirSql();assert.equal((await sql.exec('SELECT state FROM rooms_index WHERE room_id=?',fresh.roomId))[0].state,'closed');
   await setTime(epoch+604800000,fresh.roomId);await control(fresh.roomId,'alarm');assert.equal((await (await roomSql(fresh.roomId)).exec('SELECT COUNT(*) AS count FROM closed_room_tombstone'))[0].count,0);
   const namespace=await mf.getDurableObjectNamespace('ROOM');const init=await namespace.get(namespace.idFromName(fresh.roomId)).fetch('https://internal.invalid/initialize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({roomId:fresh.roomId,hostId:fresh.host.hostId,code:fresh.code,createdAt:epoch})});assert.equal(init.status,410);return {directoryReleased:true,tombstoneRemovedAt7Days:true,terminalMarkerPreventsReinit:true};
 });
 await check('M2-IDEMPOTENCY admin/close/leave retries and changed-payload rejection',async()=>{
   const fresh=await fixture();const key=randomUUID();const body={commandId:key,type:'lock'};
   const first=await request(`/api/v1/rooms/${fresh.roomId}/admin`,{method:'POST',host:fresh.host,body});const repeat=await request(`/api/v1/rooms/${fresh.roomId}/admin`,{method:'POST',host:fresh.host,body});assert.equal(first.data.version,repeat.data.version);
   await request(`/api/v1/rooms/${fresh.roomId}/admin`,{method:'POST',host:fresh.host,body:{commandId:key,type:'unlock'},expected:409});
   await admin(fresh,'unlock');const guest=await join(fresh);const leave={commandId:randomUUID()};const left=await request(`/api/v1/rooms/${fresh.roomId}/leave`,{method:'POST',session:guest.session,body:leave});const again=await request(`/api/v1/rooms/${fresh.roomId}/leave`,{method:'POST',session:guest.session,body:leave});assert.equal(left.data.version,again.data.version);
   const close={commandId:randomUUID(),type:'close'};const closed=await request(`/api/v1/rooms/${fresh.roomId}/admin`,{method:'POST',host:fresh.host,body:close});const closedAgain=await request(`/api/v1/rooms/${fresh.roomId}/admin`,{method:'POST',host:fresh.host,body:close});assert.equal(closed.data.version,closedAgain.data.version);
   return {sameAckVersions:true,changedPayload409:true,leaveRetry:true,closeRetryAfterDeletion:true};
 });
 await check('M2-JOIN-RETRY concurrent same request reserves one encrypted receipt/session',async()=>{
   const fresh=await fixture();const requestId=randomUUID();const responses=await Promise.all(Array.from({length:5},()=>join(fresh,{body:{code:fresh.code,requestId}})));assert.ok(responses.every(value=>value.session===responses[0].session),'same join retry cookie');assert.equal((await state(fresh)).webCount,1);
   const sql=await roomSql(fresh.roomId);const rows=await sql.exec('SELECT qr_hash,qr_cipher FROM room');const secret=new URL(fresh.joinUrl).hash.split('.')[1];assert.ok(!JSON.stringify(rows).includes(secret),'no plaintext QR in SQL');const hosts=await (await dirSql()).exec('SELECT credential_hash FROM hosts WHERE id=?',fresh.host.hostId);assert.ok(hosts[0].credential_hash!==fresh.host.hostToken);
   return {concurrentRetries:5,validSlots:1,noPlaintextQrOrBearerInSql:true};
 });
 await check('M2-WS-GENERATION simultaneous ticket consume and stale host takeover',async()=>{
   const fresh=await fixture();const issued=await ticket(fresh);const headers={Origin:base,Upgrade:'websocket','Sec-WebSocket-Protocol':`karaoke.v1,ticket.${issued.ticket}`};const responses=await Promise.all([0,1].map(()=>mf.dispatchFetch(base+`/ws/rooms/${fresh.roomId}`,{headers})));assert.deepEqual(responses.map(value=>value.status).sort(),[101,401]);for(const response of responses)if(response.webSocket){response.webSocket.accept();sockets.push(response.webSocket);}
   const a=await ticket(fresh),b=await ticket(fresh);await socket(fresh,a);await socket(fresh,b,409);return {oneConcurrentUpgrade:true,replay401:true,staleGeneration409:true};
 });
 await check('M2-HEARTBEAT snapshot/pings never extend idle or accept expired room',async()=>{
   const fresh=await fixture();const initial=(await state(fresh)).idleExpiresAt;const ws=await socket(fresh,await ticket(fresh));await exchange(ws);
   for(const elapsed of [30000,60000,90000]){await setTime(epoch+elapsed,fresh.roomId);const observed=await exchange(ws);assert.equal(observed.data.idleExpiresAt,initial);}
   await setTime(initial,fresh.roomId);const wait=closed(ws);try{ws.send('{"type":"ping"}');}catch{/* Lifecycle may already have closed. */}await wait;
   const sql=await roomSql(fresh.roomId);assert.equal((await sql.exec('SELECT COUNT(*) AS count FROM room'))[0].count,0);return {pingAndReadDoNotExtend:true,expiredSocketClosed:true};
 });
 await check('M2-ALARM actual local alarm delivery closes without client access',async()=>{
   const fresh=await fixture();await setTime(epoch+3599000,fresh.roomId);await control(fresh.roomId,'alarm');await setTime(epoch+3600000,fresh.roomId);
   const sql=await roomSql(fresh.roomId);const until=Date.now()+5000;let count=1;
   while(Date.now()<until){count=(await sql.exec('SELECT COUNT(*) AS count FROM room'))[0].count;if(!count)break;await new Promise(resolve=>setTimeout(resolve,100));}
   assert.equal(count,0);assert.equal((await sql.exec('SELECT COUNT(*) AS count FROM closed_room_tombstone'))[0].count,1);return {alarmDeliveredByLocalWorkerd:true,noReadEndpointTriggeredExpiry:true,fakeClock:true};
 });
 await check('M2-REVOKEALL frees every guest and preserves host-only controls',async()=>{
   const fresh=await fixture();const guests=await Promise.all([join(fresh),join(fresh)]);await admin(fresh,'revokeAll');assert.equal((await state(fresh)).webCount,0);for(const guest of guests){const denied=await request(`/api/v1/rooms/${fresh.roomId}/state`,{session:guest.session,expected:403});assert.ok(denied.response.headers.get('Set-Cookie').includes('Max-Age=0'));}const locked=await join(fresh,{expected:403});assert.equal(locked.error.code,'JOIN_LOCKED');return {remainingGuests:0,allCookiesInvalidated:true,admissionsLocked:true};
 });
 await check('M2-OUTBOUND no provider request from room/auth/lifecycle operations',async()=>{assert.equal(upstreamCalls,0);return{observedExternalFetches:upstreamCalls,externalNetworkDeniedByTestBinding:true};});
 await check('M2-SAGA-TERMINAL compensation before init cannot create orphan room',async()=>{
   const host=await enroll();const roomId=randomUUID();const namespace=await mf.getDurableObjectNamespace('ROOM');const stub=namespace.get(namespace.idFromName(roomId));
   let response=await stub.fetch('https://internal.invalid/system-close',{method:'POST',body:JSON.stringify({reason:'host_revoked',roomId})});assert.equal(response.status,200);
   response=await stub.fetch('https://internal.invalid/initialize',{method:'POST',body:JSON.stringify({roomId,hostId:host.hostId,code:'123456',createdAt:epoch})});assert.equal(response.status,410);const sql=await roomSql(roomId);assert.equal((await sql.exec('SELECT COUNT(*) AS count FROM room'))[0].count,0);return {closeBeforeInitTerminal:true,noOrphanCredentialsOrRoom:true};
 });
} finally {
 for(const ws of sockets)try{ws.close();}catch{/* Already closed. */}
 await mf.dispose();
 await writeFile(`${evidence}/room-integration-results.json`,JSON.stringify({atUTC:new Date().toISOString(),environment:'Windows/local workerd SQLite-backed DO; fake clock, explicit action/playback fixtures, no cloud or upstream',gitSHA:null,persistence,results},null,2));
}
// Assert the production graph never includes the test-clock or crash classes, checked again by security runner.
const production=await readFile('apps/worker/src/index.ts','utf8');assert.ok(!production.includes('TestDirectoryDO'));

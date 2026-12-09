import { Hono } from 'hono';
import {DESKTOP_ORIGIN} from '@karaoke/contracts';
import { healthResponseSchema, joinSchema, createRoomSchema, joinInfoSchema, enrolledHostSchema, issuedEnrollmentSchema, issueEnrollmentSchema, activeRoomSchema, joinResultSchema, deviceSchema, commandAckSchema, revokeHostSchema, leaveSchema, uuidSchema, z, WS_APPLICATION_PROTOCOL, WS_TICKET_PREFIX } from '@karaoke/contracts';
import type { Snapshot } from '@karaoke/contracts';
import { BUILD_VERSION } from '@karaoke/core';
import { failure } from './http';
import type { Env } from './env';
import { ApiFault, directory, errorResponse, room, searchAuthority, success } from './service';
import { ipScope } from './security/crypto';
import { cookie, csrf, hostActor, jsonBody, operator, roomCredentials, sessionCookie, validId } from './security/request';
export { DirectoryDO, RoomDO, SearchQuotaDO } from './durable-objects';

const app = new Hono<{ Bindings: Env }>();
app.use('*', async (context, next) => {
  await next();
  if (context.res.status === 101) return; // Do not rebuild the platform's WebSocket response in Hono header middleware.
  context.header('X-Content-Type-Options', 'nosniff');
  context.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  const url=new URL(context.req.url),hostSurface=/^\/(?:tv|desktop)\//.test(url.pathname);
  context.header('Content-Security-Policy', `default-src 'self'; script-src 'self'${hostSurface?' https://www.youtube.com https://s.ytimg.com':''}; style-src 'self'; connect-src 'self' ${url.origin.replace(/^http/,'ws')}; img-src 'self'${hostSurface?' data:':''} https://i.ytimg.com https://img.youtube.com https://*.ytimg.com; ${hostSurface?'frame-src https://www.youtube.com;':"frame-src 'none'; media-src 'none';"} object-src 'none'; base-uri 'none'; frame-ancestors 'none'`);
});
app.onError((error, context) => {
  const response = errorResponse(error instanceof z.ZodError ? new ApiFault(422, 'INVALID_COMMAND') : error);
  if (error instanceof ApiFault && ['SESSION_REVOKED', 'ROOM_CLOSED', 'UNAUTHENTICATED'].includes(error.code) && !context.req.header('Authorization')) response.headers.set('Set-Cookie', cookie('', true));
  return response;
});
app.use('/api/*', async (context, next) => {
  const origin = context.req.header('Origin');
  const url = new URL(context.req.url);
  if (url.protocol !== 'https:' && !(context.env.ENVIRONMENT === 'development' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname))) return failure(403, 'FORBIDDEN', 'Yêu cầu kết nối HTTPS.');
  if (origin && origin !== new URL(context.req.url).origin) return failure(403, 'FORBIDDEN', 'Origin không được phép.');
  context.header('Cache-Control', 'no-store');
  await next();
});
app.get('/api/v1/health', context => {
  if (!['development', 'staging', 'production'].includes(context.env.ENVIRONMENT)) return failure(503, 'SERVICE_UNAVAILABLE', 'Môi trường dịch vụ chưa được cấu hình.');
  return context.json(healthResponseSchema.parse({ ok: true, data: { status: 'ok', version: BUILD_VERSION } }));
});
app.post('/api/v1/operator/enrollments', async context => {
  await operator(context.env, context.req.raw);
  return success(issuedEnrollmentSchema.parse(await directory(context.env, 'issue', issueEnrollmentSchema.parse(await jsonBody(context.req.raw)))));
});
app.post('/api/v1/operator/hosts/:id/revoke', async context => {
  await operator(context.env, context.req.raw);
  const body = revokeHostSchema.parse(await jsonBody(context.req.raw));
  return success(await directory(context.env, 'revoke-host', { hostId: validId(context.req.param('id')), commandId: body.commandId }));
});
app.post('/api/v1/operator/catalog/:operation',async context=>{
  await operator(context.env,context.req.raw);const operation=context.req.param('operation');
  if(!['begin','batch','commit'].includes(operation))throw new ApiFault(422,'INVALID_COMMAND');
  return success(await searchAuthority(context.env,`catalog/${operation}`,await jsonBody(context.req.raw)));
});
app.post('/api/v1/operator/playlists',async context=>{
  await operator(context.env,context.req.raw);return success(await searchAuthority(context.env,'playlist-config',await jsonBody(context.req.raw)));
});
app.get('/api/v1/operator/search/status',async context=>{
  await operator(context.env,context.req.raw);return success(await searchAuthority(context.env,'status'));
});
app.post('/api/v1/hosts/enroll', async context => {
  const body = await jsonBody(context.req.raw);
  const scope = await ipScope(context.env.RATE_KEY_SECRET, context.req.header('CF-Connecting-IP') ?? 'unavailable');
  return success(enrolledHostSchema.parse(await directory(context.env, 'enroll', { body, scope })));
});
app.get('/api/v1/hosts/me/active-room', async context => {
  const actor = await hostActor(context.env, context.req.raw);
  return success(activeRoomSchema.parse(await directory(context.env, 'active-room', { hostId: actor.hostId })));
});
app.post('/api/v1/rooms', async context => {
  const actor = await hostActor(context.env, context.req.raw);
  z.strictObject({}).parse(await jsonBody(context.req.raw));
  const requestId = uuidSchema.parse(context.req.header('Idempotency-Key'));
  const reserved = await directory<{ roomId: string; code: string }>(context.env, 'create', { hostId: actor.hostId, requestId });
  const info = await room<{ code: string; qrToken: string }>(context.env, reserved.roomId, 'join-info', { actor });
  const state = await room<Snapshot>(context.env, reserved.roomId, 'state', { actor });
  const origin = new URL(context.req.url).origin;
  return success(createRoomSchema.parse({ ...reserved, joinUrl: `${origin}/join#token=${info.qrToken}`, controllerUrl: `${origin}/join`, state }));
});
app.post('/api/v1/join', async context => {
  csrf(context.req.raw);
  const body = joinSchema.parse(await jsonBody(context.req.raw));
  const session = sessionCookie(context.req.raw);
  const scope = await ipScope(context.env.RATE_KEY_SECRET, context.req.header('CF-Connecting-IP') ?? 'unavailable');
  let roomId: string | null;
  if ('code' in body) roomId = (await directory<{ roomId: string | null }>(context.env, 'join-resolve', { code: body.code, scope })).roomId;
  else roomId = (await directory<{ roomId: string | null }>(context.env, 'join-resolve', { roomId: body.qrToken.split('.')[0], scope })).roomId;
  if (!roomId) throw new ApiFault(422, 'JOIN_INVALID');
  const joined = await room<{ roomId: string; snapshot: Snapshot; cookieToken: string }>(context.env, roomId, 'join', { body, ...('qrToken' in body ? { qrSecret: body.qrToken.split('.')[1] } : {}), ...(session ? { cookieRoomId: session.roomId, cookieToken: session.token } : {}) });
  await directory(context.env, 'join-refund', { scope });
  const response = success(joinResultSchema.parse({ roomId: joined.roomId, snapshot: joined.snapshot }));
  response.headers.set('Set-Cookie', cookie(`${joined.roomId}.${joined.cookieToken}`)); return response;
});
app.all('/api/v1/rooms/:id/*', async context => {
  const roomId = validId(context.req.param('id'));
  const credentials = await roomCredentials(context.env, context.req.raw, roomId);
  const route = await directory<{ exists: boolean }>(context.env, 'route', { roomId });
  if (!route.exists) throw new ApiFault(410, 'ROOM_CLOSED');
  const path = new URL(context.req.url).pathname.split('/').slice(5).join('/');
  const allowed = new Map([['state','GET'],['join-info','GET'],['devices','GET'],['admin','POST'],['leave','POST'],['commands','POST'],['player-report','POST'],['ws-ticket','POST'],['search','POST'],['search/suggest','POST'],['playlists','GET'],['quota','GET']]);
  const expectedMethod = allowed.get(path) ?? (/^playlists\/[^/]+\/items$/.test(path) ? 'POST' : undefined);
  if (!expectedMethod || context.req.method !== expectedMethod) throw new ApiFault(422, 'INVALID_COMMAND');
  const body = context.req.method === 'POST' ? await jsonBody(context.req.raw) : undefined;
  if(path==='commands'&&context.req.header('Idempotency-Key')!==undefined){
    const key=uuidSchema.parse(context.req.header('Idempotency-Key'));
    if(!body||typeof body!=='object'||!('commandId' in body)||body.commandId!==key)throw new ApiFault(422,'INVALID_COMMAND');
  }
  const nativeOrigin=context.req.header('X-Karaoke-Native-Origin');
  if(nativeOrigin&&(path!=='ws-ticket'||nativeOrigin!==DESKTOP_ORIGIN||!('actor' in credentials)||credentials.actor.role!=='host'))throw new ApiFault(403,'FORBIDDEN');
  const data: unknown = await room(context.env, roomId, path, { ...credentials, body, ...(path === 'leave' ? leaveSchema.parse(body) : {}), ...(path==='search'?{requestId:uuidSchema.parse(context.req.header('Idempotency-Key'))}:{}), origin: nativeOrigin??new URL(context.req.url).origin });
  if (path === 'join-info') {
    const info = data as Record<string, unknown>;
    const origin = new URL(context.req.url).origin;
    return success(joinInfoSchema.parse({ code: info['code'], joinUrl: `${origin}/join#token=${String(info['qrToken'])}`, controllerUrl: `${origin}/join`, joinLocked: info['joinLocked'], count: info['count'] }));
  }
  const response = success(path === 'devices' ? z.array(deviceSchema).max(5).parse(data) : path === 'admin' || path === 'leave' ? commandAckSchema.parse(data) : data); if (path === 'leave') response.headers.set('Set-Cookie', cookie('', true)); return response;
});
app.get('/ws/rooms/:id', async context => {
  const url = new URL(context.req.url);
  if (url.protocol !== 'https:' && !(context.env.ENVIRONMENT === 'development' && ['127.0.0.1','localhost'].includes(url.hostname))) throw new ApiFault(403, 'FORBIDDEN');
  const socketOrigin=context.req.header('Origin');
  if ((socketOrigin!==url.origin&&socketOrigin!==DESKTOP_ORIGIN) || url.search || context.req.header('Upgrade')?.toLowerCase() !== 'websocket') throw new ApiFault(403, 'FORBIDDEN');
  const protocols = context.req.header('Sec-WebSocket-Protocol')?.split(',').map(value => value.trim()) ?? [];
  if (protocols.length !== 2 || protocols[0] !== WS_APPLICATION_PROTOCOL || !protocols[1]?.startsWith(WS_TICKET_PREFIX) || !/^[A-Za-z0-9_-]{43}$/.test(protocols[1].slice(WS_TICKET_PREFIX.length))) throw new ApiFault(401, 'UNAUTHENTICATED');
  const name = validId(context.req.param('id'));
  const scope = await ipScope(context.env.RATE_KEY_SECRET, context.req.header('CF-Connecting-IP') ?? 'unavailable');
  const route = await directory<{ active: boolean }>(context.env, 'route', { roomId: name, scope });
  if (!route.active) throw new ApiFault(401, 'UNAUTHENTICATED');
  return context.env.ROOM.get(context.env.ROOM.idFromName(name)).fetch(new Request('https://internal.invalid/socket', { headers: { Origin: socketOrigin!, Upgrade: 'websocket', 'Sec-WebSocket-Protocol': protocols.join(',') } }));
});
app.all('/api/*', () => failure(503, 'SERVICE_UNAVAILABLE', 'API chưa được triển khai.'));
app.all('/ws/*', () => failure(401, 'UNAUTHENTICATED', 'Kết nối chưa được xác thực.'));
app.all('/__*', () => failure(404, 'FORBIDDEN', 'Không có endpoint chẩn đoán công khai.'));
app.get('*', async context => {
  const response = await context.env.ASSETS.fetch(context.req.raw);
  if (response.status !== 404) return response;
  const path = new URL(context.req.url).pathname;
  const navigation = context.req.header('Accept')?.includes('text/html');
  const spaRoute = path === '/join' || path.startsWith('/room/');
  if (navigation && spaRoute && !path.split('/').at(-1)?.includes('.')) {
    return context.env.ASSETS.fetch(new Request(new URL('/index.html', context.req.url), { headers: { Accept: 'text/html' } }));
  }
  return new Response('Không tìm thấy tài nguyên.', { status: 404 });
});
app.notFound(() => failure(404, 'INVALID_COMMAND', 'Đường dẫn hoặc phương thức không hợp lệ.'));
export default app;

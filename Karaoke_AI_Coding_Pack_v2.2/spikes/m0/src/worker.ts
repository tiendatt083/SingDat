import { DurableObject } from 'cloudflare:workers';
import { Hono } from 'hono';
import directorySql from '../generated/directory.sql';
import roomSql from '../generated/room.sql';
import searchSql from '../generated/search.sql';

interface Env {
  DIRECTORY: DurableObjectNamespace;
  ROOM: DurableObjectNamespace;
  SEARCH_QUOTA: DurableObjectNamespace;
  ASSETS: Fetcher;
  M0_LOCAL_ONLY: string;
}
const localHost = (host: string): boolean => host === '127.0.0.1' || host === 'localhost';

// Isolated diagnostic fixture; no application room, credentials or real catalog.
class Probe extends DurableObject<Env> {
  private readonly instanceId = crypto.randomUUID();
  constructor(ctx: DurableObjectState, env: Env, schema: string) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.transactionSync(() => {
        ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS m0_migrations(version INTEGER PRIMARY KEY)');
        const exists = ctx.storage.sql.exec('SELECT version FROM m0_migrations WHERE version=1').toArray();
        if (!exists.length) {
          ctx.storage.sql.exec(schema);
          ctx.storage.sql.exec('CREATE TABLE m0_probe(key TEXT PRIMARY KEY,value INTEGER NOT NULL)');
          ctx.storage.sql.exec('INSERT INTO m0_migrations VALUES(1)');
        }
      });
    });
  }
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const sql = this.ctx.storage.sql;
    if (url.pathname.endsWith('/ws')) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response(null, { status: 426 });
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);
      pair[1].serializeAttachment({ scope: 'm0-fixture', sequence: 0 });
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
      return new Response(null, { status: 101, webSocket: pair[0] });
    }
    if (url.pathname.endsWith('/alarm') && request.method === 'POST') {
      sql.exec("DELETE FROM m0_probe WHERE key='alarm'");
      await this.ctx.storage.setAlarm(Date.now() + 250);
      return Response.json({ scheduled: true });
    }
    if (url.pathname.endsWith('/increment') && request.method === 'POST') {
      const value = this.ctx.storage.transactionSync(() => {
        sql.exec("INSERT INTO m0_probe VALUES('counter',1) ON CONFLICT(key) DO UPDATE SET value=value+1");
        return sql.exec("SELECT value FROM m0_probe WHERE key='counter'").one();
      });
      return Response.json(value);
    }
    if (url.pathname.endsWith('/rollback') && request.method === 'POST') {
      try {
        this.ctx.storage.transactionSync(() => {
          sql.exec("INSERT OR REPLACE INTO m0_probe VALUES('must-rollback',1)");
          throw new Error('intentional rollback fixture');
        });
      } catch (error) {
        if (!(error instanceof Error) || error.message !== 'intentional rollback fixture') throw error;
      }
      return Response.json({ rows: sql.exec("SELECT * FROM m0_probe WHERE key='must-rollback'").toArray() });
    }
    let sqliteVersion: object;
    try { sqliteVersion = sql.exec('SELECT sqlite_version() AS version').one(); }
    catch { sqliteVersion = { supported: false, reason: 'sqlite_version function restricted by workerd; runtime version recorded via npm lockfile' }; }
    return Response.json({
      schemaVersion: sql.exec('SELECT version FROM m0_migrations').toArray(),
      tables: sql.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").toArray(),
      probe: sql.exec('SELECT * FROM m0_probe ORDER BY key').toArray(),
      sockets: this.ctx.getWebSockets().length,
      instanceId: this.instanceId,
      sqliteVersion
    });
  }
  async alarm(): Promise<void> {
    this.ctx.storage.sql.exec("INSERT INTO m0_probe VALUES('alarm',1) ON CONFLICT(key) DO UPDATE SET value=value+1");
  }
  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== 'string' || message !== 'probe') { socket.close(1008, 'diagnostic messages only'); return; }
    const attachment = socket.deserializeAttachment() as { scope: string; sequence: number };
    attachment.sequence++;
    socket.serializeAttachment(attachment);
    socket.send(JSON.stringify({ ...attachment, instanceId: this.instanceId }));
  }
  webSocketClose(socket: WebSocket, code: number): void {
    if (code >= 1000 && code < 5000 && ![1004,1005,1006,1015].includes(code)) socket.close(code);
    else socket.close();
  }
  webSocketError(socket: WebSocket): void { socket.close(1011, 'socket error'); }
}
export class DirectorySpike extends Probe {
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env, directorySql); }
}
export class RoomSpike extends Probe {
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env, roomSql); }
}
export class SearchQuotaSpike extends Probe {
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env, searchSql); }
  async fetch(request: Request): Promise<Response> {
    if (!new URL(request.url).pathname.endsWith('/fts')) return super.fetch(request);
    const sql = this.ctx.storage.sql;
    const result = this.ctx.storage.transactionSync(() => {
      sql.exec('DELETE FROM catalog_fts');
      sql.exec('DELETE FROM catalog_songs');
      sql.exec('INSERT INTO catalog_songs VALUES(?,?,?,?,?,?)', 'm0-fixture', 'M0 fixture', 'Test', 'cat doi fixture', 'test', 'synthetic compatibility fixture only');
      sql.exec('INSERT INTO catalog_fts VALUES(?,?,?)', 'm0-fixture', 'cat doi fixture', 'test');
      const fts = sql.exec('SELECT song_id FROM catalog_fts WHERE catalog_fts MATCH ? LIMIT 100', '"cat"*').toArray();
      // Force alternative path even though this runtime has FTS; never full-scan catalog.
      const fallback = sql.exec('SELECT id FROM catalog_songs WHERE normalized_title >= ? AND normalized_title < ? ORDER BY normalized_title,id LIMIT 100', 'cat', 'cau').toArray();
      const plan = sql.exec('EXPLAIN QUERY PLAN SELECT id FROM catalog_songs WHERE normalized_title >= ? AND normalized_title < ? LIMIT 100', 'cat', 'cau').toArray();
      sql.exec('DELETE FROM catalog_fts');
      sql.exec('DELETE FROM catalog_songs');
      return { fts, fallback, plan, candidatesBound: 100, fixtureDeleted: true };
    });
    return Response.json(result);
  }
}

const app = new Hono<{ Bindings: Env }>();
app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  if (c.env.M0_LOCAL_ONLY !== 'true' || !localHost(url.hostname)) return c.text('M0 local only', 403);
  const origin = c.req.header('Origin');
  if ((origin && origin !== url.origin) || (c.req.path.startsWith('/probe/') && !origin)) return c.text('Origin denied', 403);
  if (c.req.method !== 'GET' && c.req.header('X-M0-Probe') !== '1') return c.text('Diagnostic header required', 403);
  await next();
  c.header('Cache-Control', 'no-store');
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Content-Security-Policy', "default-src 'self'; script-src 'self' https://www.youtube.com https://s.ytimg.com; style-src 'self'; frame-src https://www.youtube.com; connect-src 'self'; img-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
});
app.get('/health', c => c.json({ scope: 'M0_LOCAL_SPIKE', status: 'ok', production: false }));
app.all('/probe/:kind/*', c => {
  const kind = c.req.param('kind');
  const binding = kind === 'directory' ? c.env.DIRECTORY : kind === 'room' ? c.env.ROOM : kind === 'search' ? c.env.SEARCH_QUOTA : null;
  if (!binding) return c.notFound();
  return binding.get(binding.idFromName('m0-isolated-fixture')).fetch(c.req.raw);
});
app.get('*', c => c.env.ASSETS.fetch(c.req.raw));
export default app;

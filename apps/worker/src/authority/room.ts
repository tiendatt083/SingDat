import { DurableObject } from 'cloudflare:workers';
import { adminSchema, commandSchema, defaultConfig, errorCodeSchema, joinSchema, playerReportSchema, searchRequestSchema, searchResultSchema, serverEventSchema, snapshotSchema, videoSchema, wsClientMessageSchema, z } from '@karaoke/contracts';
import type { Command, Snapshot, PlayerReport, Video } from '@karaoke/contracts';
import type { Env } from '../env';
import { ApiFault, directory, errorResponse, searchAuthority, success } from '../service';
import { advanceQueue, canonicalQuery, QueueFault, reduceQueue } from '@karaoke/core';
import type { QueueState } from '@karaoke/core';
import type { Actor } from '../service';
import { applyMigrations, migrationsFor } from '../storage/migrations';
import { decryptQr, digest, encryptQr, randomToken, sameHash } from '../security/crypto';
import { charge } from '../security/rate';
import { provesProgress } from './activity';

type RoomRow = { id: string; host_id: string; code: string; qr_hash: string; qr_cipher: string; created_at: number; idle_expires_at: number; host_last_seen: number | null; host_generation: number; version: number; join_locked: number };
type Session = { id: string; token_hash: string; display_name: string; last_seen_at: number | null; revoked_at: number | null; revoked_reason: string | null };
type PlaybackRow = { playback_id: string | null; generation: number; pos_ms: number; observed_at: number | null; desired: 'idle' | 'playing' | 'paused'; observed: Snapshot['playback']['observed']; instruction_id: string | null; error_code: Snapshot['playback']['errorCode'] };
type QueueRow = { id: string; video_id: string; title: string; channel: string; thumbnail_url: string; duration_ms: number | null; metadata_fetched_at: number; metadata_embeddable: number | null; added_by: string; position: number; status: string };
type Attachment = { actorId: string; role: 'host' | 'web'; roomId: string; generation: number };
type JoinInput = { body: unknown; qrSecret?: string; cookieRoomId?: string; cookieToken?: string };
export class RoomDO extends DurableObject<Env> {
  private readonly commandFlights = new Map<string, Promise<Response>>();
  protected now(): number { return Date.now(); }
  protected responseForError(error: unknown): Response { return errorResponse(error instanceof z.ZodError ? new ApiFault(422, 'INVALID_COMMAND') : error); }
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      applyMigrations(ctx.storage, migrationsFor('room'), this.now());
      this.expire();
      await this.schedule();
    });
  }
  protected get sql(): SqlStorage { return this.ctx.storage.sql; }
  protected tx<T>(callback: () => T): T { return this.ctx.storage.transactionSync(callback); }
  private row(): RoomRow | undefined { return this.sql.exec<RoomRow>('SELECT * FROM room LIMIT 1').toArray()[0]; }
  private hostOnline(row: RoomRow): boolean { return row.host_last_seen !== null && this.now() - row.host_last_seen < defaultConfig.hostOfflineGraceMs; }
  protected requireActive(): RoomRow {
    const row = this.row();
    // This guard is safe inside a transaction: close/notify runs at the event boundary after rollback.
    if (!row || this.now() >= row.idle_expires_at) throw new ApiFault(410, 'ROOM_CLOSED');
    return row;
  }
  private expire(): void {
    const row = this.row();
    if (row && this.now() >= row.idle_expires_at) this.close('idle');
    else if (row) this.purgeExpiredQueueMetadata();
  }
  private close(reason: string, receipt?: { commandId: string; actorId: string; hash: string }): void {
    const row = this.row();
    if (!row) return;
    this.tx(() => {
      this.sql.exec('INSERT OR IGNORE INTO closed_room_tombstone VALUES(?,?,?)', row.id, this.now(), reason);
      for (const table of ['room', 'web_sessions', 'queue_items', 'playback', 'commands', 'command_intents', 'player_reports', 'ws_tickets', 'ws_ticket_context', 'join_receipts', 'room_rate_buckets']) this.sql.exec(`DELETE FROM ${table}`);
      this.sql.exec('UPDATE playback_runtime SET auto_skip_streak=0 WHERE singleton=1');
      this.sql.exec('UPDATE room_runtime SET directory_cleanup_pending=1 WHERE singleton=1');
      if (receipt) this.sql.exec('INSERT INTO closed_admin_receipt VALUES(?,?,?,?,?)', receipt.commandId, receipt.actorId, receipt.hash, row.version + 1, this.now() + defaultConfig.closedTombstoneMs);
    });
    this.closeSockets('room.closed', reason, row.version + 1);
    // Alarm is a durable retry path if Directory notification fails or this isolate exits.
    this.ctx.waitUntil(this.schedule());
  }
  private async liveHost(row: RoomRow): Promise<void> {
    try { await directory(this.env, 'host-live', { hostId: row.host_id }); }
    catch (error) {
      if (error instanceof ApiFault && error.code === 'UNAUTHENTICATED') { this.close('host_revoked'); throw new ApiFault(410, 'ROOM_CLOSED'); }
      throw error;
    }
    this.requireActive(); // Deadline may have crossed while the other authority was awaited.
  }
  private authorize(actor: Actor, hostOnly = false, mutation = false): RoomRow {
    const row = this.requireActive();
    if (actor.role === 'host') { if (actor.hostId !== row.host_id || actor.actorId !== row.host_id) throw new ApiFault(403, 'FORBIDDEN'); }
    else {
      if (hostOnly || actor.roomId !== row.id) throw new ApiFault(403, 'FORBIDDEN');
      const session = this.sql.exec<Session>('SELECT * FROM web_sessions WHERE id=? AND token_hash=?', actor.actorId, actor.tokenHash).toArray()[0];
      if (!session) throw new ApiFault(401, 'UNAUTHENTICATED');
      if (session.revoked_at !== null) throw new ApiFault(403, 'SESSION_REVOKED');
      if (mutation && !this.hostOnline(row)) throw new ApiFault(403, 'HOST_OFFLINE');
    }
    return row;
  }
  private actorForToken(hash: string): Actor {
    const row = this.requireActive();
    const session = this.sql.exec<Session>('SELECT * FROM web_sessions WHERE token_hash=?', hash).toArray()[0];
    if (!session) throw new ApiFault(401, 'UNAUTHENTICATED');
    return { role: 'web', actorId: session.id, roomId: row.id, tokenHash: hash };
  }
  private snapshot(): Snapshot {
    const row = this.requireActive();
    const queue = this.sql.exec<QueueRow>('SELECT * FROM queue_items ORDER BY position,id LIMIT 101').toArray();
    const item = (value: QueueRow): Snapshot['waiting'][number] => ({ itemId: value.id, video: { videoId: value.video_id, title: value.title, channel: value.channel, thumbnailUrl: value.thumbnail_url, durationMs: value.duration_ms, embeddable: value.metadata_embeddable === null ? null : Boolean(value.metadata_embeddable), fetchedAt: value.metadata_fetched_at }, addedByLabel: value.added_by, position: value.position });
    const playback = this.sql.exec<PlaybackRow>('SELECT * FROM playback WHERE singleton=1').toArray()[0];
    return snapshotSchema.parse({ roomId: row.id, roomCode: row.code, version: row.version, status: 'active', serverNow: this.now(), idleExpiresAt: row.idle_expires_at, hostOnline: this.hostOnline(row), joinLocked: Boolean(row.join_locked), webCount: this.sql.exec<{ count: number }>('SELECT COUNT(*) AS count FROM web_sessions WHERE revoked_at IS NULL').one().count, current: queue.find(value => value.status === 'current') ? item(queue.find(value => value.status === 'current')!) : null, waiting: queue.filter(value => value.status === 'waiting').map(item), playback: playback ? { playbackId: playback.playback_id, generation: playback.generation, instructionId: playback.instruction_id, desired: playback.desired, observed: playback.observed, positionMs: playback.pos_ms, observedAt: playback.observed_at, errorCode: playback.error_code } : { playbackId: null, generation: row.host_generation, instructionId: null, desired: 'idle', observed: 'idle', positionMs: 0, observedAt: null, errorCode: null } });
  }
  async fetch(request: Request): Promise<Response> {
    try {
      this.expire();
      const op = new URL(request.url).pathname.slice(1);
      if (op === 'socket') {
        if (request.method !== 'GET' || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new ApiFault(401, 'UNAUTHENTICATED');
        const protocols = request.headers.get('Sec-WebSocket-Protocol')?.split(',').map(value => value.trim()) ?? [];
        if (protocols.length !== 2 || protocols[0] !== 'karaoke.v1' || !/^ticket\.[A-Za-z0-9_-]{43}$/.test(protocols[1] ?? '')) throw new ApiFault(401, 'UNAUTHENTICATED');
        return await this.upgrade({ ticket: protocols[1]!.slice(7), origin: request.headers.get('Origin') });
      }
      if (request.method !== 'POST') throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
      const input = await request.json() as Record<string, unknown>;
      if (op === 'initialize') {
        const roomId = String(input.roomId); const hostId = String(input.hostId); const code = String(input.code); const createdAt = Number(input.createdAt);
        const identity = this.sql.exec<{ room_id: string }>('SELECT room_id FROM room_runtime WHERE singleton=1').toArray()[0];
        if (identity) {
          const row = this.requireActive();
          if (row.id !== roomId || row.host_id !== hostId || row.code !== code) throw new ApiFault(409, 'VERSION_CONFLICT');
          return success({ initialized: true });
        }
        const qr = randomToken(); const hash = await digest(qr); const cipher = await encryptQr(this.env.QR_ENCRYPTION_KEY, roomId, qr);
        this.tx(() => {
          if (this.sql.exec('SELECT room_id FROM room_runtime WHERE singleton=1').toArray().length) { this.requireActive(); return; }
          if (this.now() >= createdAt + defaultConfig.roomIdleMs) {
            this.sql.exec('INSERT INTO room_runtime VALUES(1,?,1)', roomId);
            this.sql.exec('INSERT INTO closed_room_tombstone VALUES(?,?,?)', roomId, this.now(), 'pending_expired');
            return;
          }
          this.sql.exec('INSERT INTO room_runtime VALUES(1,?,0)', roomId);
          this.sql.exec('INSERT INTO room(id,host_id,code,qr_hash,qr_cipher,status,created_at,last_activity_at,idle_expires_at,host_last_seen) VALUES(?,?,?,?,?,\'active\',?,?,?,?)', roomId, hostId, code, hash, cipher, createdAt, createdAt, createdAt + defaultConfig.roomIdleMs, this.now());
        });
        await this.schedule(); this.requireActive(); return success({ initialized: true });
      }
      if (op === 'inspect') { this.expire(); await this.schedule(); return success({ active: Boolean(this.row()) }); }
      if (op === 'system-close') {
        if (!this.sql.exec('SELECT room_id FROM room_runtime WHERE singleton=1').toArray().length) this.tx(() => { this.sql.exec('INSERT INTO room_runtime VALUES(1,?,1)', String(input.roomId)); this.sql.exec('INSERT INTO closed_room_tombstone VALUES(?,?,?)', String(input.roomId), this.now(), String(input.reason)); });
        this.close(String(input.reason)); await this.schedule(); return success({ accepted: true });
      }
      if (op === 'join') return await this.join(input as unknown as JoinInput);
      if (op === 'admin' && !this.row() && (input.actor as Actor | undefined)?.role === 'host') {
        const actor = input.actor as Actor; const body = adminSchema.parse(input.body); const hash = await digest(JSON.stringify(body));
        const prior = this.sql.exec<{ actor_id: string; payload_hash: string; result_version: number; expires_at: number }>('SELECT * FROM closed_admin_receipt WHERE command_id=?', body.commandId).toArray()[0];
        if (prior && prior.expires_at > this.now() && prior.actor_id === actor.actorId) {
          if (prior.payload_hash !== hash) throw new ApiFault(409, 'VERSION_CONFLICT');
          return success({ commandId: body.commandId, version: prior.result_version, accepted: true });
        }
      }
      const row = this.requireActive(); await this.liveHost(row);
      const actor = input.tokenHash ? this.actorForToken(String(input.tokenHash)) : input.actor as Actor;
      if (!actor) throw new ApiFault(401, 'UNAUTHENTICATED');
      if (op === 'leave' && actor.role === 'web') {
        const commandId = z.uuid().parse(input.commandId);
        const receipt = this.sql.exec<{ result_version: number; payload_hash: string }>('SELECT result_version,payload_hash FROM commands WHERE actor_id=? AND command_id=?', actor.actorId, commandId).toArray()[0];
        if (receipt) { if (receipt.payload_hash !== 'leave') throw new ApiFault(409, 'VERSION_CONFLICT'); return success({ commandId, version: receipt.result_version, accepted: true }); }
      }
      const hostOnly = ['join-info', 'devices', 'admin', 'player-report'].includes(op);
      const playlistMatch = /^playlists\/([A-Za-z0-9_-]{10,128})\/items$/.exec(op);
      const mutation = ['commands', 'search', 'search/suggest', 'ws-ticket'].includes(op) || Boolean(playlistMatch);
      this.authorize(actor, hostOnly, mutation);
      if (['search','search/suggest','playlists','quota'].includes(op) || playlistMatch) {
        const context = { roomId: row.id, actorScope: await digest(`${row.id}:${actor.actorId}`), body: input.body };
        let requestId: string | undefined; let hash: string | undefined;
        if(op==='search') {
          const body=searchRequestSchema.parse(input.body);requestId=z.uuid().parse(input.requestId);
          this.assertNoQueueIntent(actor,requestId);
          hash='search:'+await digest(JSON.stringify({q:canonicalQuery(body.q),variant:body.variant??'all',mode:body.mode,pageToken:body.pageToken??null}));
          const previous=this.sql.exec<{payload_hash:string}>('SELECT payload_hash FROM commands WHERE actor_id=? AND command_id=?',actor.actorId,requestId).toArray()[0];
          if(previous&&previous.payload_hash!==hash)throw new ApiFault(409,'VERSION_CONFLICT');
        }
        this.authorize(actor,false,mutation);
        const result=await searchAuthority(this.env,playlistMatch?'playlist-items':op==='search/suggest'?'suggest':op,{...context,...(requestId?{requestId}:{}),...(playlistMatch?{playlistId:playlistMatch[1]}:{})});
        await this.liveHost(this.requireActive());this.authorize(actor,false,mutation);
        let changed=false;
        const searchResult=op==='search'?searchResultSchema.parse(result):undefined;
        if(op==='search'&&!(searchResult?.partial&&searchResult.items.length===0)) this.tx(()=>{
          this.authorize(actor,false,true);
          this.assertNoQueueIntent(actor,requestId!);
          const previous=this.sql.exec<{payload_hash:string}>('SELECT payload_hash FROM commands WHERE actor_id=? AND command_id=?',actor.actorId,requestId!).toArray()[0];
          if(previous){if(previous.payload_hash!==hash)throw new ApiFault(409,'VERSION_CONFLICT');return;}
          this.recordActivity();this.sql.exec('UPDATE room SET version=version+1');
          this.sql.exec('INSERT INTO commands VALUES(?,?,?,?,?,?)',actor.actorId,requestId!,hash!,'search_accepted',this.requireActive().version,this.now());changed=true;
        });
        if(changed)this.broadcast();return success(result);
      }
      if (op === 'state') { this.rate(actor, 'state', 60000, 120); return success(this.snapshot()); }
      if (op === 'join-info') {
        const current = this.authorize(actor, true); const qr = await decryptQr(this.env.QR_ENCRYPTION_KEY, current.id, current.qr_cipher); this.authorize(actor, true);
        return success({ code: current.code, qrToken: `${current.id}.${qr}`, joinLocked: Boolean(current.join_locked), count: this.snapshot().webCount });
      }
      if (op === 'devices') return success(this.sql.exec<Session>('SELECT id,display_name,last_seen_at FROM web_sessions WHERE revoked_at IS NULL ORDER BY created_at,id LIMIT 5').toArray().map(session => ({ sessionId: session.id, name: session.display_name, online: session.last_seen_at !== null && this.now() - session.last_seen_at < defaultConfig.hostOfflineGraceMs, lastSeenAt: session.last_seen_at })));
      if (op === 'admin') return await this.admin(actor, input.body);
      if (op === 'leave') {
        if (actor.role !== 'web') throw new ApiFault(403, 'FORBIDDEN');
        const commandId = z.uuid().parse(input.commandId);
        this.assertNoQueueIntent(actor,commandId);
        this.tx(() => { this.authorize(actor); this.sql.exec('UPDATE web_sessions SET revoked_at=?,revoked_reason=\'leave\' WHERE id=?', this.now(), actor.actorId); this.sql.exec('UPDATE room SET version=version+1'); this.invalidateActor(actor.actorId); this.sql.exec('INSERT INTO commands VALUES(?,?,?,?,?,?)', actor.actorId, commandId, 'leave', 'accepted', this.requireActive().version, this.now()); });
        this.closeSockets('session.revoked', 'leave', this.row()!.version, actor.actorId); this.broadcast(); await this.schedule();
        return success({ commandId, version: this.row()!.version, accepted: true });
      }
      if (op === 'ws-ticket') {
        this.rate(actor, 'ticket', 60000, 20);
        const ticket = randomToken(); const hash = await digest(ticket);
        this.tx(() => { const current = this.authorize(actor, false, true); this.sql.exec('INSERT INTO ws_tickets VALUES(?,?,?,?,NULL)', hash, actor.actorId, actor.role, this.now() + defaultConfig.wsTicketTtlMs); this.sql.exec('INSERT INTO ws_ticket_context VALUES(?,?,?)', hash, current.host_generation, String(input.origin)); });
        await this.schedule(); return success({ ticket, expiresAt: this.now() + defaultConfig.wsTicketTtlMs });
      }
      if (op === 'commands') { this.rate(actor, 'command', 1000, 10); return await this.command(actor, commandSchema.parse(input.body)); }
      else if (op === 'player-report') { this.rate(actor, 'report', 1000, 4); return await this.playerReport(actor, playerReportSchema.parse(input.body)); }
      else this.rate(actor, 'deferred', 60000, 60);
      throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
    } catch (error) { this.expire(); return this.responseForError(error); }
    finally { await this.schedule(); }
  }
  private rate(actor: Actor, kind: string, window: number, limit: number): void { this.tx(() => charge(this.sql, 'room_rate_buckets', `${kind}:${actor.actorId}`, this.now(), window, limit)); }
  private conflict(code: 'VERSION_CONFLICT' | 'STALE_PLAYBACK'): ApiFault { return new ApiFault(409,code,undefined,undefined,this.snapshot()); }
  private assertNoQueueIntent(actor:Actor,commandId:string):void {
    if(this.sql.exec('SELECT command_id FROM command_intents WHERE actor_id=? AND command_id=? AND created_at>?',actor.actorId,commandId,this.now()-86400000).toArray().length)throw this.conflict('VERSION_CONFLICT');
  }
  private queueState(): QueueState {
    const snapshot=this.snapshot();
    return { current:snapshot.current,waiting:snapshot.waiting,playback:snapshot.playback,
      autoSkipStreak:this.sql.exec<{auto_skip_streak:number}>('SELECT auto_skip_streak FROM playback_runtime WHERE singleton=1').one().auto_skip_streak };
  }
  private persistQueue(previous: QueueState, state: QueueState): void {
    const items=[...(state.current?[{item:state.current,status:'current'}]:[]),...state.waiting.map(item=>({item,status:'waiting'}))];
    const old=[...(previous.current?[previous.current]:[]),...previous.waiting];
    const changed=previous.current?.itemId!==state.current?.itemId || previous.waiting.map(item=>item.itemId).join(',')!==state.waiting.map(item=>item.itemId).join(',');
    if(changed){
      // Offset all waiting positions before reindexing under the partial UNIQUE index.
      this.sql.exec("UPDATE queue_items SET position=position+1000 WHERE status='waiting'");
      for(const item of old)if(!items.some(value=>value.item.itemId===item.itemId))this.sql.exec('DELETE FROM queue_items WHERE id=?',item.itemId);
      for(const {item,status} of items){
        if(old.some(value=>value.itemId===item.itemId))this.sql.exec('UPDATE queue_items SET position=?,status=? WHERE id=?',item.position,status,item.itemId);
        else this.sql.exec('INSERT INTO queue_items(id,video_id,title,channel,thumbnail_url,duration_ms,metadata_fetched_at,added_by,position,status,created_at,metadata_embeddable) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',item.itemId,item.video.videoId,item.video.title,item.video.channel,item.video.thumbnailUrl,item.video.durationMs,item.video.fetchedAt,item.addedByLabel,item.position,status,this.now(),item.video.embeddable===null?null:item.video.embeddable?1:0);
      }
    }
    const p=state.playback;
    this.sql.exec('INSERT INTO playback(singleton,current_item_id,playback_id,desired,observed,pos_ms,duration_ms,observed_at,instruction_id,generation,error_code) VALUES(1,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(singleton) DO UPDATE SET current_item_id=excluded.current_item_id,playback_id=excluded.playback_id,desired=excluded.desired,observed=excluded.observed,pos_ms=excluded.pos_ms,duration_ms=excluded.duration_ms,observed_at=excluded.observed_at,instruction_id=excluded.instruction_id,generation=excluded.generation,error_code=excluded.error_code',state.current?.itemId??null,p.playbackId,p.desired,p.observed,p.positionMs,state.current?.video.durationMs??null,p.observedAt,p.instructionId,p.generation,p.errorCode);
    if(previous.autoSkipStreak!==state.autoSkipStreak)this.sql.exec('UPDATE playback_runtime SET auto_skip_streak=? WHERE singleton=1',state.autoSkipStreak);
  }
  private purgeExpiredQueueMetadata(): void {
    const expired=this.sql.exec<QueueRow>('SELECT * FROM queue_items WHERE metadata_fetched_at<=? LIMIT 101',this.now()-defaultConfig.persistentCacheTtlMs).toArray();
    if(!expired.length)return;
    this.tx(()=>{
      for(const item of expired)this.sql.exec('DELETE FROM queue_items WHERE id=?',item.id);
      if(expired.some(item=>item.status==='current'))this.sql.exec("UPDATE playback SET current_item_id=NULL,playback_id=NULL,instruction_id=NULL,desired='idle',observed='error',error_code='CACHE_EXPIRED',pos_ms=0,observed_at=? WHERE singleton=1",this.now());
      this.sql.exec('UPDATE room SET version=version+1');
    });
    this.broadcast();
  }
  private async command(actor: Actor, body: Command): Promise<Response> {
    const hash='command:'+await digest(JSON.stringify(body));
    this.authorize(actor,false,true);
    const prior=this.sql.exec<{payload_hash:string;result_version:number}>('SELECT * FROM commands WHERE actor_id=? AND command_id=? AND created_at>?',actor.actorId,body.commandId,this.now()-86400000).toArray()[0];
    if(prior){if(prior.payload_hash!==hash)throw this.conflict('VERSION_CONFLICT');return success({commandId:body.commandId,version:prior.result_version,accepted:true});}
    const intent=this.sql.exec<{payload_hash:string;state:string;error_code:string|null;error_status:number|null}>('SELECT * FROM command_intents WHERE actor_id=? AND command_id=? AND created_at>?',actor.actorId,body.commandId,this.now()-86400000).toArray()[0];
    if(intent&&intent.payload_hash!==hash)throw this.conflict('VERSION_CONFLICT');
    if(intent?.state==='failed')throw new ApiFault(intent.error_status??503,errorCodeSchema.parse(intent.error_code),undefined,undefined,intent.error_status===409?this.snapshot():undefined);
    const flightKey=`${actor.actorId}:${body.commandId}`;
    const active=this.commandFlights.get(flightKey);if(active)return(await active).clone();
    this.tx(()=>{
      this.authorize(actor,false,true);
      this.sql.exec('DELETE FROM commands WHERE actor_id=? AND command_id=? AND created_at<=?',actor.actorId,body.commandId,this.now()-86400000);
      this.sql.exec('DELETE FROM command_intents WHERE actor_id=? AND command_id=? AND created_at<=?',actor.actorId,body.commandId,this.now()-86400000);
      if(this.sql.exec<{count:number}>('SELECT (SELECT COUNT(*) FROM commands)+(SELECT COUNT(*) FROM command_intents) AS count').one().count>=10000)throw new ApiFault(429,'RATE_LIMITED',60000);
      this.sql.exec("INSERT OR IGNORE INTO command_intents VALUES(?,?,?,'pending',NULL,NULL,?)",actor.actorId,body.commandId,hash,this.now());
    });
    const work=Promise.resolve().then(async()=>{
      try{
        let video: Video | undefined;
        if(body.type==='queue.add'){
          if(this.snapshot().waiting.length>=defaultConfig.queueMaxWaiting)throw new ApiFault(409,'QUEUE_FULL');
          video=videoSchema.parse(await searchAuthority(this.env,'verified-video',{roomId:this.requireActive().id,actorScope:await digest(`${this.requireActive().id}:${actor.actorId}`),videoId:body.payload.videoId}));
          if(video.videoId!==body.payload.videoId||video.embeddable!==true||video.fetchedAt>this.now()||this.now()>=video.fetchedAt+defaultConfig.persistentCacheTtlMs)throw new ApiFault(422,'VIDEO_UNAVAILABLE');
          await this.liveHost(this.requireActive());
        }
        this.expire();
        const ack=this.tx(()=>{
          const row=this.authorize(actor,false,true);
          if(body.expectedVersion!==undefined&&body.expectedVersion!==row.version)throw this.conflict('VERSION_CONFLICT');
          const previous=this.queueState();
          const label=actor.role==='host'?'Chủ phòng':this.sql.exec<{display_name:string}>('SELECT display_name FROM web_sessions WHERE id=?',actor.actorId).one().display_name;
          const state=reduceQueue(previous,body,{id:()=>crypto.randomUUID(),actorLabel:label,...(video?{video}:{})});
          this.persistQueue(previous,state);this.recordActivity();this.sql.exec('UPDATE room SET version=version+1');
          this.sql.exec('INSERT INTO commands VALUES(?,?,?,?,?,?)',actor.actorId,body.commandId,hash,'accepted',row.version+1,this.now());
          this.sql.exec('DELETE FROM command_intents WHERE actor_id=? AND command_id=?',actor.actorId,body.commandId);
          return{commandId:body.commandId,version:row.version+1,accepted:true};
        });
        this.broadcast();return success(ack);
      }catch(error){
        const fault=error instanceof QueueFault?new ApiFault(error.status,error.code):error instanceof ApiFault?error:new ApiFault(503,'SERVICE_UNAVAILABLE');
        if(this.row())this.sql.exec("UPDATE command_intents SET state='failed',error_code=?,error_status=? WHERE actor_id=? AND command_id=? AND payload_hash=?",fault.code,fault.status,actor.actorId,body.commandId,hash);
        if(fault.code==='VERSION_CONFLICT'||fault.code==='STALE_PLAYBACK'){this.authorize(actor,false,true);throw this.conflict(fault.code);}
        throw fault;
      }finally{this.commandFlights.delete(flightKey);}
    });
    this.commandFlights.set(flightKey,work);return(await work).clone();
  }
  private async playerReport(actor: Actor, body: PlayerReport): Promise<Response> {
    const hash=await digest(JSON.stringify(body));let broadcastNeeded=false;
    this.expire();
    if(body.iframeErrorCode===100||body.iframeErrorCode===101||body.iframeErrorCode===150){
      const row=this.authorize(actor,true);
      if(body.generation!==row.host_generation||row.host_generation===0)throw this.conflict('STALE_PLAYBACK');
      const previous=this.sql.exec<{payload_hash:string;result_version:number}>('SELECT * FROM player_reports WHERE report_id=? AND created_at>?',body.reportId,this.now()-86400000).toArray()[0];
      if(previous){if(previous.payload_hash!==hash)throw this.conflict('VERSION_CONFLICT');return success({commandId:body.reportId,version:previous.result_version,accepted:true});}
      const state=this.queueState();
      if(!state.current||body.playbackId!==state.playback.playbackId||body.instructionId!==undefined&&body.instructionId!==state.playback.instructionId)throw this.conflict('STALE_PLAYBACK');
      if(!this.hostOnline(row))throw new ApiFault(403,'HOST_OFFLINE');
      // Shared cache must acknowledge definitive invalidation before a destructive advance; no network inside SQL.
      await searchAuthority(this.env,'video-unavailable',{roomId:row.id,actorScope:await digest(`${row.id}:${actor.actorId}`),videoId:state.current.video.videoId});
      this.expire();await this.liveHost(this.requireActive());
    }
    const ack=this.tx(()=>{
      const row=this.authorize(actor,true);
      const receipt=this.sql.exec<{payload_hash:string;result_version:number}>('SELECT * FROM player_reports WHERE report_id=? AND created_at>?',body.reportId,this.now()-86400000).toArray()[0];
      // A takeover invalidates every report, including prior-generation receipt replay.
      if(body.generation!==row.host_generation||row.host_generation===0)throw this.conflict('STALE_PLAYBACK');
      if(receipt){if(receipt.payload_hash!==hash)throw this.conflict('VERSION_CONFLICT');return{commandId:body.reportId,version:receipt.result_version,accepted:true};}
      if(!this.hostOnline(row))throw new ApiFault(403,'HOST_OFFLINE');
      const previous=this.queueState(),state:QueueState={...previous,waiting:[...previous.waiting],playback:{...previous.playback}};
      if(!state.current||body.playbackId!==state.playback.playbackId||body.instructionId!==undefined&&body.instructionId!==state.playback.instructionId)throw this.conflict('STALE_PLAYBACK');
      if(body.observed==='idle'||body.observed==='playing'&&!body.visible)throw new ApiFault(422,'INVALID_COMMAND');
      const definite=body.iframeErrorCode===100||body.iframeErrorCode===101||body.iframeErrorCode===150;
      if(definite&&(body.observed!=='error'||body.errorCode!=='VIDEO_UNAVAILABLE')||body.iframeErrorCode===153&&(body.observed!=='error'||body.errorCode!=='PLAYER_IDENTITY')||body.observed==='blocked'&&body.errorCode!=='PLAYER_BLOCKED')throw new ApiFault(422,'INVALID_COMMAND');
      const duration=state.current.video.durationMs??body.durationMs;
      const position=duration===null?body.positionMs:Math.min(body.positionMs,duration);
      const elapsed=state.playback.observedAt===null?0:this.now()-state.playback.observedAt;
      if(body.observed==='playing'&&state.playback.observed==='playing'&&elapsed>=0&&position-state.playback.positionMs>elapsed*1.5+5000)throw new ApiFault(422,'INVALID_COMMAND');
      let material=state.playback.observed!==body.observed||state.playback.errorCode!==(body.errorCode??null);
      let stored=material||state.playback.observedAt===null||elapsed>=defaultConfig.playbackProgressMs;
      const errorLatched=previous.playback.observed==='error'&&previous.playback.desired==='paused'&&body.observed!=='error';
      if(errorLatched){material=false;stored=false;} // A pause callback following an error is not a successful manual retry.
      if(body.observed==='ended'){
        if(previous.playback.observed!=='playing'||!body.visible)throw new ApiFault(422,'INVALID_COMMAND');
        state.autoSkipStreak=0;advanceQueue(state,()=>crypto.randomUUID());material=true;
      }else if(definite){
        if(previous.playback.observed!=='error'&&state.autoSkipStreak<2){state.autoSkipStreak++;advanceQueue(state,()=>crypto.randomUUID());}
        else{state.playback.observed='error';state.playback.errorCode='VIDEO_UNAVAILABLE';state.playback.desired='paused';state.playback.observedAt=this.now();}
        material=true;
      }else if(stored){
        const progress=provesProgress({...body,positionMs:position},{playbackId:previous.playback.playbackId,generation:row.host_generation,positionMs:previous.playback.positionMs,observedAt:previous.playback.observedAt,observed:previous.playback.observed,hostLastSeen:row.host_last_seen},this.now());
        if(progress){this.recordActivity();state.autoSkipStreak=0;}
        state.playback={...state.playback,observed:body.observed,positionMs:position,observedAt:this.now(),errorCode:body.errorCode??null};
        if(body.observed==='error'||!body.visible)state.playback.desired='paused';
      }
      stored=stored||material;
      broadcastNeeded=stored;
      if(stored)this.persistQueue(previous,state);
      if(material)this.sql.exec('UPDATE room SET version=version+1');
      if(row.host_last_seen===null||this.now()-row.host_last_seen>=30000)this.sql.exec('UPDATE room SET host_last_seen=?',this.now());
      this.sql.exec('DELETE FROM player_reports WHERE report_id=? AND created_at<=?',body.reportId,this.now()-86400000);
      if(this.sql.exec<{count:number}>('SELECT COUNT(*) AS count FROM player_reports').one().count>=20000)throw new ApiFault(429,'RATE_LIMITED',60000);
      const version=this.requireActive().version;
      this.sql.exec('INSERT INTO player_reports VALUES(?,?,?,?)',body.reportId,hash,version,this.now());
      return{commandId:body.reportId,version,accepted:true};
    });
    if(broadcastNeeded)this.broadcast();return success(ack);
  }
  private async join(input: JoinInput): Promise<Response> {
    const body = joinSchema.parse(input.body);
    let row: RoomRow;
    try { row = this.requireActive(); await this.liveHost(row); } catch (error) { if (error instanceof ApiFault && error.code === 'ROOM_CLOSED') throw new ApiFault(422, 'JOIN_INVALID'); throw error; }
    const credential = 'qrToken' in body ? await digest(input.qrSecret ?? '') : undefined;
    const payloadHash = await digest(JSON.stringify({ credential: 'code' in body ? body.code : credential, name: body.displayName ?? '' }));
    const cookieHash = input.cookieToken ? await digest(input.cookieToken) : undefined;
    const token = randomToken(); const tokenHash = await digest(token);
    const cipher = await encryptQr(this.env.QR_ENCRYPTION_KEY, `join:${row.id}:${body.requestId}`, token);
    const valid = this.requireActive();
    if ('code' in body ? valid.code !== body.code : !credential || !sameHash(valid.qr_hash, credential)) throw new ApiFault(422, 'JOIN_INVALID');
    this.tx(() => charge(this.sql, 'room_rate_buckets', 'join', this.now(), 600000, 30));
    const result = this.tx(() => {
      const current = this.requireActive();
      if ('code' in body ? current.code !== body.code : !credential || !sameHash(current.qr_hash, credential)) throw new ApiFault(422, 'JOIN_INVALID');
      if (input.cookieRoomId && input.cookieRoomId !== current.id) throw new ApiFault(403, 'FORBIDDEN');
      if (cookieHash) {
        const existing = this.sql.exec<Session>('SELECT * FROM web_sessions WHERE token_hash=?', cookieHash).toArray()[0];
        if (!existing) throw new ApiFault(401, 'UNAUTHENTICATED');
        if (existing.revoked_at !== null) throw new ApiFault(403, 'SESSION_REVOKED');
        return { cookieToken: input.cookieToken!, replayCipher: null };
      }
      const receipt = this.sql.exec<{ token_hash: string; token_cipher: string; payload_hash: string }>('SELECT * FROM join_receipts WHERE request_id=?', body.requestId).toArray()[0];
      if (receipt) {
        if (receipt.payload_hash !== payloadHash) throw new ApiFault(409, 'VERSION_CONFLICT');
        const previous = this.sql.exec<Session>('SELECT * FROM web_sessions WHERE token_hash=?', receipt.token_hash).toArray()[0];
        if (!previous || previous.revoked_at !== null) throw new ApiFault(403, 'SESSION_REVOKED');
        return { cookieToken: '', replayCipher: receipt.token_cipher };
      }
      if (current.join_locked) throw new ApiFault(403, 'JOIN_LOCKED');
      if (!this.hostOnline(current)) throw new ApiFault(403, 'HOST_OFFLINE');
      if (this.sql.exec<{ count: number }>('SELECT COUNT(*) AS count FROM web_sessions WHERE revoked_at IS NULL').one().count >= defaultConfig.maxWebSessions) throw new ApiFault(409, 'ROOM_FULL');
      this.sql.exec('INSERT INTO web_sessions(id,token_hash,display_name,created_at,last_seen_at) VALUES(?,?,?,?,?)', crypto.randomUUID(), tokenHash, body.displayName ?? 'Khách', this.now(), this.now());
      this.sql.exec('INSERT INTO join_receipts VALUES(?,?,?,?,?)', body.requestId, tokenHash, cipher, payloadHash, this.now());
      this.sql.exec('UPDATE room SET version=version+1');
      return { cookieToken: token, replayCipher: null };
    });
    const cookieToken = result.replayCipher ? await decryptQr(this.env.QR_ENCRYPTION_KEY, `join:${row.id}:${body.requestId}`, result.replayCipher) : result.cookieToken;
    this.authorize(this.actorForToken(await digest(cookieToken)));
    this.broadcast(); await this.schedule(); return success({ roomId: row.id, snapshot: this.snapshot(), cookieToken });
  }
  private async admin(actor: Actor, input: unknown): Promise<Response> {
    const body = adminSchema.parse(input); const payloadHash = await digest(JSON.stringify(body));
    this.assertNoQueueIntent(actor,body.commandId);
    this.rate(actor, 'admin', 1000, 10);
    if (body.type === 'close') {
      const current = this.authorize(actor, true);
      const prior = this.sql.exec<{ payload_hash: string }>('SELECT payload_hash FROM commands WHERE actor_id=? AND command_id=?', actor.actorId, body.commandId).toArray()[0];
      if (prior && prior.payload_hash !== payloadHash) throw new ApiFault(409, 'VERSION_CONFLICT');
      this.close('host_closed', { commandId: body.commandId, actorId: actor.actorId, hash: payloadHash });
      await this.schedule(); return success({ commandId: body.commandId, version: current.version + 1, accepted: true });
    }
    const ack = this.tx(() => {
      const row = this.authorize(actor, true);
      const prior = this.sql.exec<{ payload_hash: string; result_version: number }>('SELECT * FROM commands WHERE actor_id=? AND command_id=?', actor.actorId, body.commandId).toArray()[0];
      if (prior) { if (prior.payload_hash !== payloadHash) throw new ApiFault(409, 'VERSION_CONFLICT'); return { commandId: body.commandId, version: prior.result_version, accepted: true as const }; }
      if (body.type === 'lock' || body.type === 'unlock') this.sql.exec('UPDATE room SET join_locked=?', body.type === 'lock' ? 1 : 0);
      if (body.type === 'revoke') {
        if (!this.sql.exec('SELECT id FROM web_sessions WHERE id=?', body.sessionId).toArray().length) throw new ApiFault(404, 'FORBIDDEN');
        this.sql.exec('UPDATE web_sessions SET revoked_at=COALESCE(revoked_at,?),revoked_reason=\'host_revoked\' WHERE id=?', this.now(), body.sessionId); this.sql.exec('UPDATE room SET join_locked=1'); this.invalidateActor(body.sessionId);
      }
      if (body.type === 'revokeAll') { this.sql.exec('UPDATE web_sessions SET revoked_at=COALESCE(revoked_at,?),revoked_reason=\'host_revoked\'', this.now()); this.sql.exec('UPDATE room SET join_locked=1'); this.sql.exec("DELETE FROM ws_ticket_context WHERE hash IN (SELECT hash FROM ws_tickets WHERE role='web')"); this.sql.exec("DELETE FROM ws_tickets WHERE role='web'"); }
      this.sql.exec('UPDATE room SET version=version+1');
      this.sql.exec('INSERT INTO commands VALUES(?,?,?,?,?,?)', actor.actorId, body.commandId, payloadHash, 'accepted', row.version + 1, this.now());
      return { commandId: body.commandId, version: row.version + 1, accepted: true as const };
    });
    if (body.type === 'revoke') this.closeSockets('session.revoked', 'host_revoked', ack.version, body.sessionId);
    if (body.type === 'revokeAll') for (const socket of this.ctx.getWebSockets()) { const attachment = socket.deserializeAttachment() as Attachment; if (attachment.role === 'web') this.endSocket(socket, 'session.revoked', 'host_revoked', ack.version); }
    this.broadcast(); await this.schedule(); return success(ack);
  }
  private invalidateActor(actorId: string): void { this.sql.exec('DELETE FROM ws_ticket_context WHERE hash IN (SELECT hash FROM ws_tickets WHERE actor_id=?)', actorId); this.sql.exec('DELETE FROM ws_tickets WHERE actor_id=?', actorId); }
  private async upgrade(input: Record<string, unknown>): Promise<Response> {
    const initial = this.requireActive(); await this.liveHost(initial);
    const hash = await digest(String(input.ticket));
    const attachment = this.tx(() => {
      const row = this.requireActive();
      const ticket = this.sql.exec<{ actor_id: string; role: 'host' | 'web'; expires_at: number; used_at: number | null; origin: string; generation: number }>('SELECT t.*,c.origin,c.generation FROM ws_tickets t JOIN ws_ticket_context c ON c.hash=t.hash WHERE t.hash=?', hash).toArray()[0];
      if (!ticket || ticket.used_at !== null || this.now() >= ticket.expires_at || ticket.origin !== input.origin) throw new ApiFault(401, 'UNAUTHENTICATED');
      if (ticket.role === 'host') {
        if (ticket.actor_id !== row.host_id) throw new ApiFault(403, 'FORBIDDEN');
        if (ticket.generation !== row.host_generation) throw new ApiFault(409, 'STALE_PLAYBACK');
        this.sql.exec('UPDATE room SET host_generation=host_generation+1,host_last_seen=?,version=version+1', this.now());
        this.sql.exec('UPDATE playback SET generation=? WHERE singleton=1', row.host_generation + 1);
      } else {
        const session = this.sql.exec<Session>('SELECT * FROM web_sessions WHERE id=?', ticket.actor_id).toArray()[0];
        if (!session || session.revoked_at !== null) throw new ApiFault(403, 'SESSION_REVOKED');
      }
      this.sql.exec('UPDATE ws_tickets SET used_at=? WHERE hash=? AND used_at IS NULL', this.now(), hash);
      return { role: ticket.role, actorId: ticket.actor_id, roomId: row.id, generation: this.requireActive().host_generation } satisfies Attachment;
    });
    if (attachment.role === 'host') for (const socket of this.ctx.getWebSockets()) if ((socket.deserializeAttachment() as Attachment).role === 'host') socket.close(4001, 'host_taken_over');
    const pair = new WebSocketPair(); this.ctx.acceptWebSocket(pair[1]); pair[1].serializeAttachment(attachment);
    pair[1].send(JSON.stringify(serverEventSchema.parse({ type: 'room.snapshot', version: this.requireActive().version, serverNow: this.now(), data: this.snapshot() })));
    this.broadcast(); await this.schedule();
    return new Response(null, { status: 101, webSocket: pair[0], headers: { 'Sec-WebSocket-Protocol': 'karaoke.v1' } });
  }
  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    try {
      const row = this.requireActive(); await this.liveHost(row);
      const attachment = socket.deserializeAttachment() as Attachment;
      let resumed = false;
      this.tx(() => {
        const current = this.requireActive();
        if (attachment.roomId !== current.id) throw new ApiFault(403, 'FORBIDDEN');
        if (attachment.role === 'host') { if (attachment.actorId !== current.host_id || attachment.generation !== current.host_generation) throw new ApiFault(409, 'STALE_PLAYBACK'); }
        else { const session = this.sql.exec<Session>('SELECT * FROM web_sessions WHERE id=?', attachment.actorId).toArray()[0]; if (!session || session.revoked_at !== null) throw new ApiFault(403, 'SESSION_REVOKED'); }
        charge(this.sql, 'room_rate_buckets', `ping:${attachment.actorId}`, this.now(), 1000, 2);
        if (typeof message !== 'string' || new TextEncoder().encode(message).length > 128 || !wsClientMessageSchema.safeParse(JSON.parse(message)).success) throw new ApiFault(422, 'INVALID_COMMAND');
        if (attachment.role === 'host') {
          resumed = !this.hostOnline(current);
          if (current.host_last_seen === null || this.now() - current.host_last_seen >= 30000) this.sql.exec('UPDATE room SET host_last_seen=?,version=version+? ', this.now(), resumed ? 1 : 0);
        }
        else this.sql.exec('UPDATE web_sessions SET last_seen_at=? WHERE id=? AND (last_seen_at IS NULL OR last_seen_at<=?)', this.now(), attachment.actorId, this.now() - 30000);
      });
      socket.send(JSON.stringify(serverEventSchema.parse({ type: 'room.snapshot', version: this.requireActive().version, serverNow: this.now(), data: this.snapshot() })));
      if (resumed) this.broadcast();
      await this.schedule();
    } catch (error) {
      this.expire();
      const fault = error instanceof ApiFault ? error : new ApiFault(422, 'INVALID_COMMAND');
      try { socket.send(JSON.stringify({ type: 'error', version: this.row()?.version ?? 0, serverNow: this.now(), data: { code: fault.code, message: 'Kết nối không còn hợp lệ.', requestId: crypto.randomUUID() } })); socket.close(4003, fault.code); } catch { /* Already closed by lifecycle. */ }
      await this.schedule();
    }
  }
  webSocketClose(socket: WebSocket, code: number): void { try { socket.close(code === 1000 ? 1000 : 4000, 'connection_closed'); } catch { /* Already closed. */ } }
  webSocketError(socket: WebSocket): void { try { socket.close(4000, 'connection_error'); } catch { /* Already closed. */ } }
  private endSocket(socket: WebSocket, type: 'room.closed' | 'session.revoked', reason: string, version: number): void {
    try { const attachment = socket.deserializeAttachment() as Attachment; socket.send(JSON.stringify(serverEventSchema.parse({ type, version, serverNow: this.now(), data: { roomId: attachment.roomId, reason } }))); socket.close(4000, type); } catch { /* Closed peer; storage remains authoritative. */ }
  }
  private closeSockets(type: 'room.closed' | 'session.revoked', reason: string, version: number, actorId?: string): void { for (const socket of this.ctx.getWebSockets()) if (!actorId || (socket.deserializeAttachment() as Attachment).actorId === actorId) this.endSocket(socket, type, reason, version); }
  private broadcast(): void {
    if (!this.row()) return;
    const snapshot = this.snapshot();
    const event = JSON.stringify(serverEventSchema.parse({ type: 'room.snapshot', version: snapshot.version, serverNow: this.now(), data: snapshot }));
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as Attachment;
      if (attachment.role === 'web') { const session = this.sql.exec<Session>('SELECT * FROM web_sessions WHERE id=? AND revoked_at IS NULL', attachment.actorId).toArray()[0]; if (!session) continue; }
      else if (attachment.generation !== this.row()?.host_generation) continue;
      try { socket.send(event); } catch { /* Disconnected peer does not revoke its slot. */ }
    }
  }
  // Shared lifecycle hook. Only a validated successful future business transaction may call it.
  protected recordActivity(): void { const row = this.requireActive(); this.sql.exec('UPDATE room SET last_activity_at=?,idle_expires_at=? WHERE id=?', this.now(), this.now() + defaultConfig.roomIdleMs, row.id); }
  protected recordVerifiedProgress(report: PlayerReport): boolean {
    const row = this.requireActive(); const previous = this.sql.exec<PlaybackRow>('SELECT * FROM playback WHERE singleton=1').toArray()[0];
    if (!previous || !provesProgress(report, { playbackId: previous.playback_id, generation: row.host_generation, positionMs: previous.pos_ms, observedAt: previous.observed_at, observed: previous.observed, hostLastSeen: row.host_last_seen }, this.now())) return false;
    this.tx(() => { this.recordActivity(); this.sql.exec('UPDATE playback SET pos_ms=?,observed_at=? WHERE singleton=1', report.positionMs, this.now()); }); return true;
  }
  private async schedule(): Promise<void> {
    const row = this.row();
    const candidates: number[] = [];
    if (row) { candidates.push(row.idle_expires_at); if (this.hostOnline(row)) candidates.push(row.host_last_seen! + defaultConfig.hostOfflineGraceMs); candidates.push(this.now() + 3600000); }
    const cleanup = this.sql.exec<{ closed_at: number }>('SELECT closed_at FROM closed_room_tombstone LIMIT 1').toArray()[0];
    const runtime = this.sql.exec<{ directory_cleanup_pending: number }>('SELECT directory_cleanup_pending FROM room_runtime WHERE singleton=1').toArray()[0];
    if (runtime?.directory_cleanup_pending) candidates.push(this.now() + 1000);
    if (cleanup) candidates.push(cleanup.closed_at + defaultConfig.closedTombstoneMs);
    const ticket = this.sql.exec<{ next: number | null }>('SELECT MIN(expires_at) AS next FROM ws_tickets').one().next;
    if (ticket !== null) candidates.push(ticket);
    for (const query of ['SELECT MIN(metadata_fetched_at)+1728000000 AS next FROM queue_items','SELECT MIN(created_at)+86400000 AS next FROM command_intents','SELECT MIN(created_at)+86400000 AS next FROM player_reports','SELECT MIN(created_at)+600000 AS next FROM join_receipts', 'SELECT MIN(created_at)+86400000 AS next FROM commands', 'SELECT MIN(expires_at) AS next FROM room_rate_buckets', 'SELECT MIN(revoked_at)+86400000 AS next FROM web_sessions WHERE revoked_at IS NOT NULL']) {
      const due = this.sql.exec<{ next: number | null }>(query).one().next;
      if (due !== null) candidates.push(due);
    }
    if (candidates.length) {
      const next = Date.now() + Math.max(1000, Math.min(...candidates) - this.now());
      const previous = await this.ctx.storage.getAlarm();
      if (previous === null || next < previous - 50) await this.ctx.storage.setAlarm(next);
    }
  }
  async alarm(): Promise<void> {
    this.expire();
    const runtime = this.sql.exec<{ room_id: string; directory_cleanup_pending: number }>('SELECT * FROM room_runtime WHERE singleton=1').toArray()[0];
    if (runtime?.directory_cleanup_pending) { await directory(this.env, 'release', { roomId: runtime.room_id }); this.sql.exec('UPDATE room_runtime SET directory_cleanup_pending=0 WHERE singleton=1'); }
    this.tx(() => {
      this.sql.exec('DELETE FROM ws_ticket_context WHERE hash IN (SELECT hash FROM ws_tickets WHERE expires_at<=?)', this.now()); this.sql.exec('DELETE FROM ws_tickets WHERE expires_at<=?', this.now());
      this.sql.exec('DELETE FROM join_receipts WHERE rowid IN (SELECT rowid FROM join_receipts WHERE created_at<=? LIMIT 100)', this.now() - 600000);
      this.sql.exec('DELETE FROM commands WHERE rowid IN (SELECT rowid FROM commands WHERE created_at<=? LIMIT 100)', this.now() - 86400000);
      this.sql.exec('DELETE FROM command_intents WHERE rowid IN (SELECT rowid FROM command_intents WHERE created_at<=? LIMIT 100)',this.now()-86400000);
      this.sql.exec('DELETE FROM player_reports WHERE rowid IN (SELECT rowid FROM player_reports WHERE created_at<=? LIMIT 100)',this.now()-86400000);
      this.sql.exec('DELETE FROM room_rate_buckets WHERE rowid IN (SELECT rowid FROM room_rate_buckets WHERE expires_at<=? LIMIT 100)', this.now());
      this.sql.exec('DELETE FROM closed_room_tombstone WHERE closed_at<=?', this.now() - defaultConfig.closedTombstoneMs);
      this.sql.exec('DELETE FROM closed_admin_receipt WHERE expires_at<=?', this.now());
      this.sql.exec('DELETE FROM web_sessions WHERE rowid IN (SELECT rowid FROM web_sessions WHERE revoked_at IS NOT NULL AND revoked_at<=? LIMIT 100)', this.now() - 86400000);
    });
    const row = this.row();
    if (row && !this.hostOnline(row)) {
      this.sql.exec('UPDATE room SET host_last_seen=NULL,version=version+1 WHERE host_last_seen IS NOT NULL');
      if (row.host_last_seen !== null) for (const socket of this.ctx.getWebSockets()) { try { socket.send(JSON.stringify(serverEventSchema.parse({ type: 'host.offline', version: this.requireActive().version, serverNow: this.now(), data: { roomId: row.id } }))); } catch { /* Disconnected peer. */ } }
      this.broadcast();
    }
    await this.schedule();
  }
}

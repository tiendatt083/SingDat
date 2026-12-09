import { DurableObject } from 'cloudflare:workers';
import { defaultConfig, enrollmentSchema, issueEnrollmentSchema, uuidSchema, z } from '@karaoke/contracts';
import type { Env } from '../env';
import { ApiFault, errorResponse, room, success } from '../service';
import type { HostActor } from '../service';
import { applyMigrations, migrationsFor } from '../storage/migrations';
import { digest, randomRoomCode, randomToken, sameHash } from '../security/crypto';
import { charge, refund } from '../security/rate';

type Host = { id: string; platform: string; revoked_at: number | null; active_room_id: string | null };
type Index = { room_id: string; host_id: string; code: string; state: 'pending' | 'active' | 'closed'; create_request_id: string; created_at: number };
type Enrollment = { id: string; secret_hash: string; platform: string; expires_at: number; used_at: number | null };
export class DirectoryDO extends DurableObject<Env> {
  protected now(): number { return Date.now(); }
  protected nextCode(): string { return randomRoomCode(); }
  protected afterRoomInitialized(): void { /* Test subclass injects a crash at this await boundary, never a production mode. */ }
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => { applyMigrations(ctx.storage, migrationsFor('directory'), this.now()); });
  }
  private get sql(): SqlStorage { return this.ctx.storage.sql; }
  private tx<T>(callback: () => T): T { return this.ctx.storage.transactionSync(callback); }
  private host(id: string): Host {
    const host = this.sql.exec<Host>('SELECT * FROM hosts WHERE id=?', id).toArray()[0];
    if (!host || host.revoked_at !== null) throw new ApiFault(401, 'UNAUTHENTICATED');
    return host;
  }
  async fetch(request: Request): Promise<Response> {
    try {
      const operation = new URL(request.url).pathname;
      if (request.method !== 'POST') throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
      const input = await request.json() as Record<string, unknown>;
      if (operation === '/issue') {
        const body = issueEnrollmentSchema.parse(input);
        const hash = await digest(body.secret);
        const expiresAt = this.tx(() => {
          const existing = this.sql.exec<Enrollment>('SELECT * FROM enrollments WHERE id=?', body.enrollmentId).toArray()[0];
          if (existing) {
            if (!sameHash(existing.secret_hash, hash) || existing.platform !== body.platform) throw new ApiFault(409, 'VERSION_CONFLICT');
            return existing.expires_at;
          }
          this.sql.exec('INSERT INTO enrollments(id,secret_hash,expires_at,platform) VALUES(?,?,?,?)', body.enrollmentId, hash, this.now() + 600000, body.platform);
          return this.now() + 600000;
        });
        await this.schedule();
        return success({ enrollmentId: body.enrollmentId, expiresAt });
      }
      if (operation === '/enroll') {
        const body = enrollmentSchema.parse(input.body);
        const scope = String(input.scope);
        this.tx(() => charge(this.sql, 'directory_rate_buckets', `enroll:${scope}`, this.now(), 600000, 10));
        const hash = await digest(body.secret);
        const hostToken = randomToken(); const credentialHash = await digest(hostToken); const hostId = crypto.randomUUID();
        this.tx(() => {
          const entry = this.sql.exec<Enrollment>('SELECT * FROM enrollments WHERE secret_hash=?', hash).toArray()[0];
          if (!entry || entry.used_at !== null || entry.expires_at <= this.now() || entry.platform !== body.platform) throw new ApiFault(401, 'UNAUTHENTICATED');
          this.sql.exec('UPDATE enrollments SET used_at=? WHERE id=? AND used_at IS NULL', this.now(), entry.id);
          this.sql.exec('INSERT INTO hosts(id,credential_hash,platform,label,created_at) VALUES(?,?,?,?,?)', hostId, credentialHash, body.platform, body.label ?? null, this.now());
        });
        await this.schedule();
        return success({ hostId, hostToken }); // Only response contains the bearer. Never saved or logged plaintext.
      }
      if (operation === '/authenticate') {
        const hash = String(input.hash);
        const host = this.sql.exec<Host>('SELECT * FROM hosts WHERE credential_hash=? AND revoked_at IS NULL', hash).toArray()[0];
        if (!host) throw new ApiFault(401, 'UNAUTHENTICATED');
        this.tx(() => charge(this.sql, 'directory_rate_buckets', `host:${host.id}`, this.now(), 60000, 180));
        await this.schedule();
        return success({ role: 'host', actorId: host.id, hostId: host.id } satisfies HostActor);
      }
      if (operation === '/host-live') { this.host(String(input.hostId)); return success({ valid: true }); }
      if (operation === '/revoke-host') {
        const hostId = String(input.hostId); const commandId = uuidSchema.parse(input.commandId);
        const roomId = this.tx(() => {
          const prior = this.sql.exec<{ host_id: string }>('SELECT host_id FROM operator_commands WHERE command_id=?', commandId).toArray()[0];
          if (prior && prior.host_id !== hostId) throw new ApiFault(409, 'VERSION_CONFLICT');
          const host = this.sql.exec<Host>('SELECT * FROM hosts WHERE id=?', hostId).toArray()[0];
          if (!host) throw new ApiFault(404, 'FORBIDDEN');
          this.sql.exec('UPDATE hosts SET revoked_at=COALESCE(revoked_at,?) WHERE id=?', this.now(), hostId);
          this.sql.exec('INSERT OR IGNORE INTO operator_commands VALUES(?,?,?)', commandId, hostId, this.now());
          return host.active_room_id;
        });
        await this.schedule();
        if (roomId) { await room(this.env, roomId, 'system-close', { reason: 'host_revoked', roomId }); await this.release(roomId); }
        return success({ commandId, accepted: true });
      }
      if (operation === '/create') {
        const hostId = String(input.hostId); const requestId = uuidSchema.parse(input.requestId);
        this.host(hostId);
        await this.reconcileHost(hostId);
        const reserved = this.tx(() => {
          this.host(hostId);
          const previous = this.sql.exec<Index>('SELECT * FROM rooms_index WHERE host_id=? AND create_request_id=?', hostId, requestId).toArray()[0];
          if (previous) { if (previous.state === 'closed') throw new ApiFault(410, 'ROOM_CLOSED'); return previous; }
          if (this.sql.exec('SELECT room_id FROM rooms_index WHERE host_id=? AND state IN (\'pending\',\'active\')', hostId).toArray().length) throw new ApiFault(409, 'VERSION_CONFLICT');
          charge(this.sql, 'directory_rate_buckets', `create:${hostId}`, this.now(), 60000, 5);
          let code: string | undefined;
          for (let attempt = 0; attempt < 100; attempt++) {
            const candidate = this.nextCode();
            if (!this.sql.exec('SELECT room_id FROM rooms_index WHERE code=? LIMIT 1', candidate).toArray().length) { code = candidate; break; }
          }
          if (!code) throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
          const value: Index = { room_id: crypto.randomUUID(), host_id: hostId, code, create_request_id: requestId, state: 'pending', created_at: this.now() };
          this.sql.exec('INSERT INTO rooms_index(room_id,host_id,code,state,create_request_id,created_at) VALUES(?,?,?,?,?,?)', value.room_id, hostId, code, 'pending', requestId, value.created_at);
          this.sql.exec('UPDATE hosts SET active_room_id=? WHERE id=?', value.room_id, hostId);
          return value;
        });
        await this.schedule(); // Durable pending reservation is visible before the inter-DO call.
        await room(this.env, reserved.room_id, 'initialize', { roomId: reserved.room_id, hostId, code: reserved.code, createdAt: reserved.created_at });
        this.afterRoomInitialized();
        await this.activate(reserved);
        return success({ roomId: reserved.room_id, code: reserved.code });
      }
      if (operation === '/active-room') {
        const hostId = String(input.hostId); this.host(hostId); await this.reconcileHost(hostId);
        const index = this.sql.exec<Index>('SELECT * FROM rooms_index WHERE host_id=? AND state=\'active\'', hostId).toArray()[0];
        return success(index ? { roomId: index.room_id, code: index.code } : null);
      }
      if (operation === '/join-resolve') {
        const scope = String(input.scope);
        this.tx(() => charge(this.sql, 'directory_rate_buckets', `join:${scope}`, this.now(), 600000, 10));
        await this.schedule();
        const index = input.roomId ? this.sql.exec<Index>('SELECT * FROM rooms_index WHERE room_id=? AND state=\'active\'', String(input.roomId)).toArray()[0] : this.sql.exec<Index>('SELECT * FROM rooms_index WHERE code=? AND state=\'active\'', String(input.code)).toArray()[0];
        return success({ roomId: index?.room_id ?? null });
      }
      if (operation === '/route') {
        if (input.scope) this.tx(() => charge(this.sql, 'directory_rate_buckets', `upgrade:${String(input.scope)}`, this.now(), 60000, 30));
        if (input.scope) await this.schedule();
        const index = this.sql.exec<Index>('SELECT * FROM rooms_index WHERE room_id=?', String(input.roomId)).toArray()[0];
        return success({ exists: Boolean(index), active: index?.state === 'active' });
      }
      if (operation === '/join-refund') {
        this.tx(() => refund(this.sql, 'directory_rate_buckets', `join:${String(input.scope)}`, this.now(), 600000));
        return success({ accepted: true });
      }
      if (operation === '/release') { await this.release(String(input.roomId)); return success({ accepted: true }); }
      throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
    } catch (error) { await this.schedule(); if (error instanceof z.ZodError) return errorResponse(new ApiFault(422, 'INVALID_COMMAND')); return errorResponse(error); }
  }
  private async release(roomId: string): Promise<void> {
    this.tx(() => {
      const index = this.sql.exec<Index>('SELECT * FROM rooms_index WHERE room_id=?', roomId).toArray()[0];
      if (!index) return;
      this.sql.exec('UPDATE rooms_index SET state=\'closed\',closed_at=COALESCE(closed_at,?) WHERE room_id=?', this.now(), roomId);
      this.sql.exec('UPDATE hosts SET active_room_id=NULL WHERE id=? AND active_room_id=?', index.host_id, roomId);
    });
    await this.schedule();
  }
  private async activate(index: Index): Promise<void> {
    const live = await room<{ active: boolean }>(this.env, index.room_id, 'inspect');
    this.tx(() => {
      this.host(index.host_id);
      const current = this.sql.exec<Index>('SELECT * FROM rooms_index WHERE room_id=?', index.room_id).toArray()[0];
      if (!live.active || !current || current.state === 'closed') throw new ApiFault(410, 'ROOM_CLOSED');
      this.sql.exec('UPDATE rooms_index SET state=\'active\' WHERE room_id=?', index.room_id);
    });
  }
  private async reconcileHost(hostId: string): Promise<void> {
    const index = this.sql.exec<Index>('SELECT * FROM rooms_index WHERE host_id=? AND state IN (\'pending\',\'active\')', hostId).toArray()[0];
    if (!index) return;
    if (index.state === 'pending') {
      try { await room(this.env, index.room_id, 'initialize', { roomId: index.room_id, hostId, code: index.code, createdAt: index.created_at }); }
      catch (error) { if (error instanceof ApiFault && error.code === 'ROOM_CLOSED') { await this.release(index.room_id); return; } throw error; }
    }
    const live = await room<{ active: boolean }>(this.env, index.room_id, 'inspect');
    if (!live.active) await this.release(index.room_id);
    else if (index.state === 'pending') await this.activate(index);
  }
  private async schedule(): Promise<void> {
    const deadlines: number[] = [];
    const pending = this.sql.exec<{ next: number | null }>("SELECT MIN(created_at) + 60000 AS next FROM rooms_index WHERE state='pending'").one().next;
    const closed = this.sql.exec<{ next: number | null }>("SELECT MIN(closed_at) AS next FROM rooms_index WHERE state='closed'").one().next;
    const enrollment = this.sql.exec<{ next: number | null }>('SELECT MIN(expires_at) AS next FROM enrollments').one().next;
    const bucket = this.sql.exec<{ next: number | null }>('SELECT MIN(expires_at) AS next FROM directory_rate_buckets').one().next;
    const command = this.sql.exec<{ next: number | null }>('SELECT MIN(created_at) AS next FROM operator_commands').one().next;
    if (pending !== null) deadlines.push(pending);
    if (closed !== null) deadlines.push(closed + defaultConfig.closedTombstoneMs);
    if (enrollment !== null) deadlines.push(enrollment);
    if (bucket !== null) deadlines.push(bucket);
    if (command !== null) deadlines.push(command + 86400000);
    if (this.sql.exec('SELECT id FROM hosts WHERE revoked_at IS NOT NULL AND active_room_id IS NOT NULL LIMIT 1').toArray().length) deadlines.push(this.now() + 1000);
    if (deadlines.length) {
      const next = Date.now() + Math.max(1000, Math.min(...deadlines) - this.now());
      const previous = await this.ctx.storage.getAlarm();
      if (previous === null || next < previous - 50) await this.ctx.storage.setAlarm(next);
    }
  }
  async alarm(): Promise<void> {
    const pending = this.sql.exec<Index>('SELECT * FROM rooms_index WHERE state=\'pending\' AND created_at<=? LIMIT 20', this.now() - 60000).toArray();
    for (const index of pending) { try { await this.reconcileHost(index.host_id); } catch (error) { if (error instanceof ApiFault && error.code === 'ROOM_CLOSED') await this.release(index.room_id); else if (!(error instanceof ApiFault && error.code === 'UNAUTHENTICATED')) throw error; } }
    const revoked = this.sql.exec<{ active_room_id: string }>('SELECT active_room_id FROM hosts WHERE revoked_at IS NOT NULL AND active_room_id IS NOT NULL LIMIT 20').toArray();
    for (const host of revoked) { await room(this.env, host.active_room_id, 'system-close', { reason: 'host_revoked', roomId: host.active_room_id }); await this.release(host.active_room_id); }
    this.tx(() => {
      this.sql.exec('DELETE FROM enrollments WHERE rowid IN (SELECT rowid FROM enrollments WHERE expires_at<=? LIMIT 100)', this.now());
      this.sql.exec('DELETE FROM rooms_index WHERE rowid IN (SELECT rowid FROM rooms_index WHERE state=\'closed\' AND closed_at<=? LIMIT 100)', this.now() - defaultConfig.closedTombstoneMs);
      this.sql.exec('DELETE FROM directory_rate_buckets WHERE rowid IN (SELECT rowid FROM directory_rate_buckets WHERE expires_at<=? LIMIT 100)', this.now());
      this.sql.exec('DELETE FROM operator_commands WHERE rowid IN (SELECT rowid FROM operator_commands WHERE created_at<=? LIMIT 100)', this.now() - 86400000);
    });
    await this.schedule();
  }
}

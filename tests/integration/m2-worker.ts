// TEST ONLY: fake clock and fault boundaries. Not in production bundle/routes.
import { DirectoryDO } from '../../apps/worker/src/authority/directory';
import { RoomDO } from '../../apps/worker/src/authority/room';
import { playerReportSchema } from '@karaoke/contracts';
import { ApiFault } from '../../apps/worker/src/service';
export { SearchQuotaDO } from '../../apps/worker/src/durable-objects';
export { default } from '../../apps/worker/src/index';
const baseTime = 1900000000000;
function clock(sql: SqlStorage): number {
  sql.exec('CREATE TABLE IF NOT EXISTS _test_clock(singleton INTEGER PRIMARY KEY,value INTEGER NOT NULL)');
  return sql.exec<{ value: number }>('SELECT value FROM _test_clock WHERE singleton=1').toArray()[0]?.value ?? baseTime;
}
export class TestDirectoryDO extends DirectoryDO {
  protected override now(): number { return clock(this.ctx.storage.sql); }
  protected override nextCode(): string {
    const sql = this.ctx.storage.sql; sql.exec('CREATE TABLE IF NOT EXISTS _test_codes(value TEXT NOT NULL)');
    const next = sql.exec<{ rowid: number; value: string }>('SELECT rowid,value FROM _test_codes ORDER BY rowid LIMIT 1').toArray()[0];
    if (!next) return super.nextCode();
    sql.exec('DELETE FROM _test_codes WHERE rowid=?', next.rowid); return next.value;
  }
  protected override afterRoomInitialized(): void {
    const sql = this.ctx.storage.sql; sql.exec('CREATE TABLE IF NOT EXISTS _test_fault(value TEXT PRIMARY KEY)');
    if (sql.exec("SELECT value FROM _test_fault WHERE value='after-init'").toArray().length) { sql.exec("DELETE FROM _test_fault WHERE value='after-init'"); throw new Error('TEST_ONLY_CRASH_AFTER_ROOM_INIT'); }
  }
  override async fetch(request: Request): Promise<Response> {
    if (new URL(request.url).pathname === '/__test/alarm') { await this.ctx.storage.deleteAlarm(); await this.alarm(); return Response.json({ ok: true }); }
    return super.fetch(request);
  }
}
export class TestRoomDO extends RoomDO {
  protected override responseForError(error: unknown): Response { if (error instanceof Error && !(error instanceof ApiFault) && error.name!=='ZodError') console.error('TEST ONLY Room error:', error.message.replace(/[A-Za-z0-9_-]{43,}/g, '[redacted]')); return super.responseForError(error); }
  protected override now(): number { return clock(this.ctx.storage.sql); }
  override async fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (path === '/__test/activity') { this.tx(() => this.recordActivity()); return Response.json({ ok: true, evidence: 'TEST ONLY accepted-business-action witness, no real search/queue operation claimed' }); }
    if (path === '/__test/progress') { const valid = this.recordVerifiedProgress(playerReportSchema.parse(await request.json())); return Response.json({ ok: true, valid }); }
    if (path === '/__test/alarm') { await this.ctx.storage.deleteAlarm(); await this.alarm(); return Response.json({ ok: true }); }
    return super.fetch(request);
  }
}

import { describe, expect, it } from 'vitest';
import { configSchema, defaultConfig, commandSchema, snapshotSchema, joinSchema, playerReportSchema, serverEventSchema, responseSchema, healthSchema, searchRequestSchema, suggestionRequestSchema, videoSchema, adminSchema } from '@karaoke/contracts';
import reference from '../../contracts/config.example.json';
import { fixtureItem, fixtureSnapshot, fixtureVideo, requestId } from '../fixtures/data';
import { FixtureYouTube } from '../fixtures/youtube';

describe('M1-U01 config and untrusted DTO boundaries', () => {
  it('keeps every supplied default and rejects changes to lifecycle/cache/permissions', () => {
    expect(defaultConfig).toEqual(reference);
    for (const field of ['roomIdleMs', 'persistentCacheTtlMs', 'memoryTtlMs', 'maxWebSessions', 'wsTicketTtlMs'] as const) {
      expect(configSchema.safeParse({ ...reference, [field]: reference[field] + 1 }).success).toBe(false);
    }
    expect(configSchema.safeParse({ ...reference, hardRoomTtlMs: 14400000 }).success).toBe(false);
  });
  it('preserves leading zero and rejects number/coercion and mixed QR/code credentials', () => {
    const parsed = joinSchema.parse({ code: '000123', requestId });
    expect('code' in parsed && parsed.code).toBe('000123');
    expect(joinSchema.safeParse({ code: 123, requestId }).success).toBe(false);
    expect(joinSchema.safeParse({ code: '000123', qrToken: 'room.' + 'a'.repeat(43), requestId }).success).toBe(false);
    expect(joinSchema.safeParse({ qrToken: 'room.' + 'a'.repeat(43), requestId }).success).toBe(true);
  });
  it('requires version for move/remove and playback identity for transport commands', () => {
    for (const type of ['queue.remove', 'queue.move']) expect(commandSchema.safeParse({ type, commandId: requestId, payload: { itemId: 'i' } }).success).toBe(false);
    for (const type of ['player.skip', 'player.pause', 'player.resume']) {
      expect(commandSchema.safeParse({ type, commandId: requestId, payload: {} }).success).toBe(false);
      expect(commandSchema.safeParse({ type, commandId: requestId, payload: { expectedPlaybackId: 'p' } }).success).toBe(true);
    }
    expect(commandSchema.safeParse({ type: 'queue.move', commandId: requestId, expectedVersion: 3, payload: { itemId: 'i', beforeItemId: null } }).success).toBe(true);
  });
  it('does not accept client-asserted role, arbitrary title, URL or undeclared commands', () => {
    const valid = { type: 'queue.add', commandId: requestId, payload: { videoId: fixtureVideo.videoId } };
    expect(commandSchema.safeParse(valid).success).toBe(true);
    expect(commandSchema.safeParse({ ...valid, role: 'host' }).success).toBe(false);
    expect(commandSchema.safeParse({ ...valid, payload: { videoId: 'https://youtube.com/watch?v=abc' } }).success).toBe(false);
    expect(commandSchema.safeParse({ ...valid, payload: { ...valid.payload, title: 'untrusted' } }).success).toBe(false);
    expect(commandSchema.safeParse({ ...valid, type: 'room.close' }).success).toBe(false);
  });
  it('requires explicit interrupt confirmation and rejects self moves', () => {
    const command = { type: 'player.playNow', commandId: requestId, payload: { itemId: 'i', expectedPlaybackId: 'p', confirmInterrupt: false } };
    expect(commandSchema.safeParse(command).success).toBe(false);
    expect(commandSchema.safeParse({ ...command, payload: { ...command.payload, confirmInterrupt: true } }).success).toBe(true);
    expect(commandSchema.safeParse({ type: 'queue.move', commandId: requestId, expectedVersion: 1, payload: { itemId: 'i', beforeItemId: 'i' } }).success).toBe(false);
  });
  it('rejects unsafe finite bounds and external thumbnail identities', () => {
    for (const positionMs of [NaN, Infinity, -1, 0.1]) expect(playerReportSchema.safeParse({ reportId: requestId, generation: 1, playbackId: 'p', observed: 'playing', positionMs, durationMs: null, visible: true }).success).toBe(false);
    expect(videoSchema.safeParse({ ...fixtureVideo, thumbnailUrl: 'https://i.ytimg.com.attacker.invalid/a.jpg' }).success).toBe(false);
    expect(videoSchema.safeParse({ ...fixtureVideo, thumbnailUrl: 'https://user:pass@i.ytimg.com/a.jpg' }).success).toBe(false);
  });
  it('validates Unicode query length, suggestion bound and required search mode', () => {
    expect(suggestionRequestSchema.parse({ q: '  cắt  ' })).toEqual({ q: 'cắt', limit: 8 });
    expect(suggestionRequestSchema.safeParse({ q: 'ab', limit: 9 }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ q: '😀'.repeat(121), mode: 'smart' }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ q: 'ab' }).success).toBe(false);
  });
  it('separates admin DTOs from song commands', () => {
    expect(adminSchema.safeParse({ commandId: requestId, type: 'revoke' }).success).toBe(false);
    expect(adminSchema.safeParse({ commandId: requestId, type: 'revoke', sessionId: 's' }).success).toBe(true);
    expect(commandSchema.safeParse({ commandId: requestId, type: 'revoke', payload: { sessionId: 's' } }).success).toBe(false);
  });
});
describe('M1-U02 snapshots/events and response envelopes', () => {
  it('allows repeated video with distinct item IDs but rejects duplicate identity or position', () => {
    const a = { ...fixtureItem, itemId: 'a', position: 0 };
    const b = { ...fixtureItem, itemId: 'b', position: 1 };
    expect(snapshotSchema.safeParse({ ...fixtureSnapshot, waiting: [a, b] }).success).toBe(true);
    expect(snapshotSchema.safeParse({ ...fixtureSnapshot, waiting: [a, a] }).success).toBe(false);
    expect(snapshotSchema.safeParse({ ...fixtureSnapshot, waiting: [a, { ...b, position: 0 }] }).success).toBe(false);
  });
  it('excludes guest QR/device secrets, closed queue and excess browser sessions', () => {
    expect(snapshotSchema.safeParse({ ...fixtureSnapshot, qrToken: 'must-never-leak' }).success).toBe(false);
    expect(snapshotSchema.safeParse({ ...fixtureSnapshot, devices: [] }).success).toBe(false);
    expect(snapshotSchema.safeParse({ ...fixtureSnapshot, webCount: 6 }).success).toBe(false);
    expect(snapshotSchema.safeParse({ ...fixtureSnapshot, status: 'closed', waiting: [fixtureItem] }).success).toBe(false);
  });
  it('validates each event payload without trusting the event tag', () => {
    const base = { version: 1, serverNow: 1000 };
    expect(serverEventSchema.safeParse({ ...base, type: 'room.snapshot', data: fixtureSnapshot }).success).toBe(true);
    for (const type of ['room.closed', 'session.revoked']) {
      expect(serverEventSchema.safeParse({ ...base, type, data: { roomId: 'r', reason: 'test only' } }).success).toBe(true);
      expect(serverEventSchema.safeParse({ ...base, type, data: fixtureSnapshot }).success).toBe(false);
    }
    expect(serverEventSchema.safeParse({ ...base, type: 'host.offline', data: { roomId: 'r' } }).success).toBe(true);
    expect(serverEventSchema.safeParse({ ...base, type: 'error', data: { code: 'SERVICE_UNAVAILABLE', message: 'Thử lại', requestId } }).success).toBe(true);
  });
  it('rejects false success, unknown error codes and raw secret-shaped extra fields', () => {
    const response = responseSchema(healthSchema);
    expect(response.safeParse({ ok: true, data: { status: 'ok', version: '2.2.0-m1' } }).success).toBe(true);
    expect(response.safeParse({ ok: true, error: {} }).success).toBe(false);
    expect(response.safeParse({ ok: false, error: { code: 'UNKNOWN', message: 'x', requestId } }).success).toBe(false);
    expect(response.safeParse({ ok: true, data: { status: 'ok', version: 'v', apiKey: 'must-never-leak' } }).success).toBe(false);
  });
  it('keeps fixture provider counters explicit and isolated in tests', async () => {
    const provider = new FixtureYouTube();
    expect(provider.calls).toEqual({ search: 0, videos: 0 });
    await provider.search('test query'); await provider.videos([fixtureVideo.videoId]);
    expect(provider.calls).toEqual({ search: 1, videos: 1 });
  });
});

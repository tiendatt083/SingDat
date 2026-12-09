import { idSchema, secretTokenSchema, z } from '@karaoke/contracts';
import { ApiFault, directory } from '../service';
import type { HostActor } from '../service';
import type { Env } from '../env';
import { digest, sameHash } from './crypto';

export const SESSION_COOKIE = '__Host-karaoke';
export function cookie(value: string, clear = false): string { return `${SESSION_COOKIE}=${clear ? '' : value}; Path=/; HttpOnly; Secure; SameSite=Strict${clear ? '; Max-Age=0' : ''}`; }
export function sessionCookie(request: Request): { roomId: string; token: string } | undefined {
  const values = request.headers.get('Cookie')?.split(';').map(value => value.trim()).filter(value => value.startsWith(SESSION_COOKIE + '=')) ?? [];
  if (!values.length) return undefined;
  if (values.length !== 1) throw new ApiFault(401, 'UNAUTHENTICATED');
  const text = values[0]!.slice(SESSION_COOKIE.length + 1);
  const [roomId, token, extra] = text.split('.');
  if (extra !== undefined || !idSchema.safeParse(roomId).success || !secretTokenSchema.safeParse(token).success) throw new ApiFault(401, 'UNAUTHENTICATED');
  return { roomId: roomId!, token: token! };
}
export function bearer(request: Request): string {
  const value = request.headers.get('Authorization');
  if (!value?.startsWith('Bearer ') || !secretTokenSchema.safeParse(value.slice(7)).success) throw new ApiFault(401, 'UNAUTHENTICATED');
  return value.slice(7);
}
export async function hostActor(env: Env, request: Request): Promise<HostActor> { return directory(env, 'authenticate', { hash: await digest(bearer(request)) }); }
export function csrf(request: Request): void {
  if (request.headers.get('Origin') !== new URL(request.url).origin || request.headers.get('X-Karaoke-Request') !== '1' || request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw new ApiFault(403, 'FORBIDDEN');
}
export async function jsonBody(request: Request): Promise<unknown> {
  if (request.headers.get('Content-Type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw new ApiFault(422, 'INVALID_COMMAND');
  if (Number(request.headers.get('Content-Length') ?? 0) > 8192) throw new ApiFault(422, 'INVALID_COMMAND');
  const reader = request.body?.getReader();
  if (!reader) throw new ApiFault(422, 'INVALID_COMMAND');
  const chunks: Uint8Array[] = []; let length = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    length += value.byteLength;
    if (length > 8192) { await reader.cancel(); throw new ApiFault(422, 'INVALID_COMMAND'); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as unknown; } catch { throw new ApiFault(422, 'INVALID_COMMAND'); }
}
export async function operator(env: Env, request: Request): Promise<void> {
  const expected = env.HOST_OPERATOR_SECRET;
  if (!expected || !secretTokenSchema.safeParse(expected).success) throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
  if (!sameHash(await digest(bearer(request)), await digest(expected))) throw new ApiFault(401, 'UNAUTHENTICATED');
}
export async function roomCredentials(env: Env, request: Request, roomId: string): Promise<{ actor: HostActor } | { tokenHash: string }> {
  idSchema.parse(roomId);
  if (request.headers.has('Authorization')) return { actor: await hostActor(env, request) };
  const session = sessionCookie(request);
  if (!session) throw new ApiFault(401, 'UNAUTHENTICATED');
  if (session.roomId !== roomId) throw new ApiFault(403, 'FORBIDDEN');
  if (!['GET', 'HEAD'].includes(request.method)) csrf(request);
  return { tokenHash: await digest(session.token) };
}
export function validId(value: string): string {
  try { return idSchema.parse(value); } catch (error) { if (error instanceof z.ZodError) throw new ApiFault(422, 'INVALID_COMMAND'); throw error; }
}

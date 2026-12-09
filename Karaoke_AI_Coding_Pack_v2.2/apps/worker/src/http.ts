import { failureSchema } from '@karaoke/contracts';
import type { ErrorCode, Snapshot } from '@karaoke/contracts';

export function failure(status: number, code: ErrorCode, message: string, requestId = crypto.randomUUID(), retryAfterMs?: number, snapshot?: Snapshot): Response {
  return Response.json(failureSchema.parse({ ok: false, error: { code, message, requestId, ...(retryAfterMs === undefined ? {} : { retryAfterMs }), ...(snapshot ? { snapshot } : {}) } }), { status, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8', ...(retryAfterMs === undefined ? {} : { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) }) } });
}

import { healthResponseSchema, wsTicketSchema, WS_APPLICATION_PROTOCOL, WS_TICKET_PREFIX } from '@karaoke/contracts';
import type { Health, ErrorCode, Snapshot } from '@karaoke/contracts';

export class ApiClientError extends Error {
  constructor(readonly code: ErrorCode, message: string, readonly snapshot?:Snapshot, readonly retryAfterMs?:number) { super(message); this.name = 'ApiClientError'; }
}
interface HealthOptions { baseUrl?: string; fetchImpl?: typeof fetch; signal?: AbortSignal }

function healthUrl(baseUrl: string | undefined): string {
  if (!baseUrl) {
    if (typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:')) return '/api/v1/health';
    throw new ApiClientError('SERVICE_UNAVAILABLE', 'Chưa cấu hình địa chỉ dịch vụ HTTPS cho ứng dụng.');
  }
  let url: URL;
  try { url = new URL(baseUrl); } catch { throw new ApiClientError('SERVICE_UNAVAILABLE', 'Địa chỉ dịch vụ không hợp lệ.'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new ApiClientError('SERVICE_UNAVAILABLE', 'Dịch vụ cần origin HTTPS hợp lệ.');
  }
  return new URL('/api/v1/health', url).href;
}
export async function fetchHealth(options: HealthOptions = {}): Promise<Health> {
  const url = healthUrl(options.baseUrl);
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(url, { method: 'GET', credentials: 'same-origin', redirect: 'error', headers: { Accept: 'application/json' }, ...(options.signal ? { signal: options.signal } : {}) });
  } catch { throw new ApiClientError('SERVICE_UNAVAILABLE', 'Không kết nối được dịch vụ. Hãy kiểm tra mạng rồi thử lại.'); }
  let body: unknown;
  try { body = await response.json(); } catch { throw new ApiClientError('SERVICE_UNAVAILABLE', 'Phản hồi dịch vụ không hợp lệ.'); }
  const result = healthResponseSchema.safeParse(body);
  if (!result.success) throw new ApiClientError('SERVICE_UNAVAILABLE', 'Phản hồi dịch vụ không đúng hợp đồng.');
  if (!result.data.ok) throw new ApiClientError(result.data.error.code, result.data.error.message);
  if (!response.ok) throw new ApiClientError('SERVICE_UNAVAILABLE', 'Dịch vụ chưa sẵn sàng.');
  return result.data.data;
}
export function socketProtocols(ticket: unknown): [string, string] {
  const parsed = wsTicketSchema.parse(ticket);
  return [WS_APPLICATION_PROTOCOL, `${WS_TICKET_PREFIX}${parsed.ticket}`];
}
export { RoomApiClient } from './room';
export { HostApiClient } from './host';
export { WebApiClient } from './web';
export type { RoomApiOptions } from './room';
export { RoomRealtimeClient, mergeSnapshot, reconnectDelay } from './realtime';
export type { RealtimeState, SocketFactory, RoomConnection } from './realtime';
export function newCommandId():string {
  const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);bytes[6]=(bytes[6]!&15)|64;bytes[8]=(bytes[8]!&63)|128;
  const hex=Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

import { failureSchema } from '@karaoke/contracts';
import type { ErrorCode, Snapshot } from '@karaoke/contracts';
import { failure } from './http';
import type { Env } from './env';

export class ApiFault extends Error {
  constructor(readonly status: number, readonly code: ErrorCode, readonly retryAfterMs?: number, readonly publicMessage?:string, readonly snapshot?:Snapshot) { super(code); }
}
export function errorResponse(error: unknown): Response {
  if (error instanceof ApiFault) return failure(error.status, error.code, error.publicMessage ?? messages[error.code] ?? 'Yêu cầu chưa thể thực hiện.', undefined, error.retryAfterMs, error.snapshot);
  return failure(503, 'SERVICE_UNAVAILABLE', 'Dịch vụ tạm thời chưa sẵn sàng.');
}
const messages: Partial<Record<ErrorCode, string>> = {
  UNAUTHENTICATED: 'Thông tin xác thực không hợp lệ.', FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  JOIN_INVALID: 'Mã hoặc liên kết tham gia không hợp lệ.', ROOM_FULL: 'Phòng đã đủ 5 phiên trình duyệt.',
  JOIN_LOCKED: 'Phòng đang khóa nhận khách.', ROOM_CLOSED: 'Phòng đã kết thúc. Hãy quay về màn hình tham gia.',
  SESSION_REVOKED: 'Phiên của bạn đã bị thu hồi. Không tự động tham gia lại.', HOST_OFFLINE: 'Thiết bị chủ phòng đang mất kết nối.',
  VERSION_CONFLICT: 'Yêu cầu trùng khóa hoặc trạng thái đã thay đổi. Hãy tải lại.', INVALID_COMMAND: 'Dữ liệu yêu cầu không hợp lệ.',
  STALE_PLAYBACK:'Bài phát hoặc kết nối host đã thay đổi. Hãy đồng bộ lại.', QUEUE_FULL:'Hàng đợi đã đủ 100 bài chờ.',
  VIDEO_UNAVAILABLE:'Video không còn khả dụng hoặc không cho phép nhúng.', PLAYER_IDENTITY:'YouTube chưa nhận diện được ứng dụng. Hãy kiểm tra cấu hình host.',
  PLAYER_BLOCKED:'Cần thao tác OK trên thiết bị phát để bắt đầu.', CACHE_EXPIRED:'Dữ liệu video đã hết hạn. Hãy chọn lại từ kết quả còn hợp lệ.',
  YOUTUBE_UNAVAILABLE:'Chưa xác minh được video từ YouTube. Hãy thử lại khi dịch vụ sẵn sàng.',
  RATE_LIMITED: 'Bạn thao tác quá nhanh. Hãy đợi rồi thử lại.', SERVICE_UNAVAILABLE: 'Chức năng hoặc cấu hình dịch vụ chưa sẵn sàng.'
};
export function success<T>(data: T): Response { return Response.json({ ok: true, data }, { headers: { 'Cache-Control': 'no-store' } }); }
export async function internal<T>(namespace: DurableObjectNamespace, name: string, operation: string, data: unknown = {}): Promise<T> {
  const response = await namespace.get(namespace.idFromName(name)).fetch(new Request(`https://internal.invalid/${operation}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }));
  const body: unknown = await response.json();
  if (!response.ok) {
    const parsed = failureSchema.safeParse(body);
    if (!parsed.success) throw new ApiFault(503, 'SERVICE_UNAVAILABLE');
    throw new ApiFault(response.status, parsed.data.error.code, parsed.data.error.retryAfterMs, parsed.data.error.message, parsed.data.error.snapshot);
  }
  return (body as { ok: true; data: T }).data;
}
export function directory<T>(env: Env, operation: string, data: unknown = {}): Promise<T> { return internal<T>(env.DIRECTORY, 'directory', operation, data); }
export function room<T>(env: Env, roomId: string, operation: string, data: unknown = {}): Promise<T> { return internal<T>(env.ROOM, roomId, operation, data); }
export function searchAuthority<T>(env:Env,operation:string,data:unknown={}):Promise<T>{return internal<T>(env.SEARCH_QUOTA,'project',operation,data);}
export type HostActor = { role: 'host'; actorId: string; hostId: string };
export type WebActor = { role: 'web'; actorId: string; tokenHash: string; roomId: string };
export type Actor = HostActor | WebActor;


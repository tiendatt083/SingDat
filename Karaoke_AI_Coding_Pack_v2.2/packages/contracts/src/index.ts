import { z } from 'zod';
export { z } from 'zod';
export * from './desktop';
export { configSchema, defaultConfig } from './config';
export type { RuntimeConfig } from './config';

export const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const uuidSchema = z.uuid();
export const timestampSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const versionSchema = timestampSchema;
export const roomCodeSchema = z.string().regex(/^\d{6}$/);
export const videoIdSchema = z.string().regex(/^[A-Za-z0-9_-]{11}$/);
export const secretTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const platformSchema = z.enum(['tv', 'windows']);
export const roleSchema = z.enum(['host', 'web']);
export const desiredSchema = z.enum(['idle', 'playing', 'paused']);
export type Desired = z.infer<typeof desiredSchema>;
export const observedSchema = z.enum(['idle', 'loading', 'ready', 'buffering', 'playing', 'paused', 'ended', 'blocked', 'error']);
export const variantSchema = z.enum(['all', 'male', 'female', 'duet', 'beat']);
export const querySchema = z.string().trim().refine(value => Array.from(value).length >= 2 && Array.from(value).length <= 120, 'Query phải có 2–120 ký tự Unicode');
const displayNameSchema = z.string().trim().min(1).max(64);
const httpsUrlSchema = z.string().url().refine(value => {
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}, 'Expected HTTPS URL without credentials');
const thumbnailSchema = httpsUrlSchema.refine(value => {
  const host = new URL(value).hostname;
  return host === 'i.ytimg.com' || host.endsWith('.ytimg.com') || host === 'img.youtube.com';
}, 'Expected official YouTube thumbnail host');

export const errorCodeSchema = z.enum([
  'UNAUTHENTICATED', 'FORBIDDEN', 'JOIN_INVALID', 'ROOM_FULL', 'JOIN_LOCKED', 'ROOM_CLOSED',
  'SESSION_REVOKED', 'HOST_OFFLINE', 'VERSION_CONFLICT', 'STALE_PLAYBACK', 'INVALID_COMMAND',
  'QUEUE_FULL', 'RATE_LIMITED', 'SEARCH_QUOTA_EXHAUSTED', 'YOUTUBE_UNAVAILABLE', 'PLAYER_BLOCKED',
  'PLAYER_IDENTITY', 'VIDEO_UNAVAILABLE', 'CACHE_EXPIRED', 'SERVICE_UNAVAILABLE'
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export const apiErrorSchema = z.strictObject({
  code: errorCodeSchema, message: z.string().min(1).max(300),
  retryAfterMs: timestampSchema.optional(), requestId: uuidSchema,
  snapshot: z.lazy(() => snapshotSchema).optional()
});
export type ApiError = z.infer<typeof apiErrorSchema>;
export const failureSchema = z.strictObject({ ok: z.literal(false), error: apiErrorSchema });
export function responseSchema<T extends z.ZodType>(data: T) {
  return z.discriminatedUnion('ok', [z.strictObject({ ok: z.literal(true), data }), failureSchema]);
}
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };
export const healthSchema = z.strictObject({ status: z.literal('ok'), version: z.string().min(1).max(64) });
export const healthResponseSchema = responseSchema(healthSchema);
export type Health = z.infer<typeof healthSchema>;

export const videoSchema = z.strictObject({
  videoId: videoIdSchema, title: z.string().min(1).max(1000), channel: z.string().min(1).max(300),
  thumbnailUrl: thumbnailSchema, durationMs: timestampSchema.nullable(),
  embeddable: z.boolean().nullable(), fetchedAt: timestampSchema
});
export const queueItemSchema = z.strictObject({
  itemId: idSchema, video: videoSchema, addedByLabel: displayNameSchema, position: versionSchema
});
export const playbackSchema = z.strictObject({
  playbackId: idSchema.nullable(), generation: versionSchema, instructionId: idSchema.nullable(),
  desired: desiredSchema, observed: observedSchema, positionMs: timestampSchema,
  observedAt: timestampSchema.nullable(), errorCode: errorCodeSchema.nullable()
});
export const snapshotSchema = z.strictObject({
  roomId: idSchema, roomCode: roomCodeSchema, version: versionSchema,
  status: z.enum(['active', 'closed']), serverNow: timestampSchema, idleExpiresAt: timestampSchema,
  hostOnline: z.boolean(), joinLocked: z.boolean(), webCount: z.number().int().min(0).max(5),
  current: queueItemSchema.nullable(), waiting: z.array(queueItemSchema).max(100), playback: playbackSchema
}).superRefine((value, context) => {
  const items = [...(value.current ? [value.current] : []), ...value.waiting];
  if (new Set(items.map(item => item.itemId)).size !== items.length) context.addIssue({ code: 'custom', message: 'Duplicate itemId', path: ['waiting'] });
  if (new Set(value.waiting.map(item => item.position)).size !== value.waiting.length) context.addIssue({ code: 'custom', message: 'Duplicate waiting position', path: ['waiting'] });
  if (value.status === 'closed' && (value.current !== null || value.waiting.length > 0)) context.addIssue({ code: 'custom', message: 'Closed room must not retain queue', path: ['status'] });
});
export type Snapshot = z.infer<typeof snapshotSchema>;
export type Video = z.infer<typeof videoSchema>;
export type QueueItem = z.infer<typeof queueItemSchema>;
export type Observed = z.infer<typeof observedSchema>;

const commandBase = { commandId: uuidSchema, expectedVersion: versionSchema.optional() };
const expectedPlayback = z.strictObject({ expectedPlaybackId: idSchema });
export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...commandBase, type: z.literal('queue.add'), payload: z.strictObject({ videoId: videoIdSchema, searchResultKey: z.string().min(1).max(512).optional() }) }),
  z.strictObject({ ...commandBase, expectedVersion: versionSchema, type: z.literal('queue.remove'), payload: z.strictObject({ itemId: idSchema }) }),
  z.strictObject({ ...commandBase, expectedVersion: versionSchema, type: z.literal('queue.move'), payload: z.strictObject({ itemId: idSchema, beforeItemId: idSchema.nullable() }) }),
  z.strictObject({ ...commandBase, type: z.literal('queue.priority'), payload: z.strictObject({ itemId: idSchema }) }),
  z.strictObject({ ...commandBase, type: z.literal('player.playNow'), payload: z.strictObject({ itemId: idSchema, expectedPlaybackId: idSchema.nullable(), confirmInterrupt: z.boolean() }) }),
  z.strictObject({ ...commandBase, type: z.literal('player.skip'), payload: expectedPlayback }),
  z.strictObject({ ...commandBase, type: z.literal('player.pause'), payload: expectedPlayback }),
  z.strictObject({ ...commandBase, type: z.literal('player.resume'), payload: expectedPlayback })
]).superRefine((value, context) => {
  if (value.type === 'player.playNow' && value.payload.expectedPlaybackId !== null && !value.payload.confirmInterrupt) {
    context.addIssue({ code: 'custom', message: 'Phải xác nhận ngắt bài hiện tại', path: ['payload', 'confirmInterrupt'] });
  }
  if (value.type === 'queue.move' && value.payload.beforeItemId === value.payload.itemId) context.addIssue({ code: 'custom', message: 'Cannot move item before itself', path: ['payload'] });
});
export type Command = z.infer<typeof commandSchema>;
export const commandAckSchema = z.strictObject({ commandId: uuidSchema, version: versionSchema, accepted: z.literal(true) });
export const adminSchema = z.discriminatedUnion('type', [
  z.strictObject({ commandId: uuidSchema, type: z.literal('lock') }),
  z.strictObject({ commandId: uuidSchema, type: z.literal('unlock') }),
  z.strictObject({ commandId: uuidSchema, type: z.literal('revoke'), sessionId: idSchema }),
  z.strictObject({ commandId: uuidSchema, type: z.literal('revokeAll') }),
  z.strictObject({ commandId: uuidSchema, type: z.literal('close') })
]);
export const playerReportSchema = z.strictObject({
  reportId: uuidSchema, generation: versionSchema, playbackId: idSchema, observed: observedSchema,
  positionMs: timestampSchema, durationMs: timestampSchema.nullable(), visible: z.boolean(), errorCode: errorCodeSchema.optional(),
  instructionId: idSchema.optional(), iframeErrorCode: z.union([z.literal(2),z.literal(5),z.literal(100),z.literal(101),z.literal(150),z.literal(153)]).optional()
}).superRefine((value,context)=>{
  if(!['error','blocked'].includes(value.observed)&&(value.errorCode!==undefined||value.iframeErrorCode!==undefined))context.addIssue({code:'custom',message:'Chỉ report lỗi/blocked được mang error code',path:['errorCode']});
  if(value.observed==='error'&&value.errorCode===undefined)context.addIssue({code:'custom',message:'Report lỗi phải có mã lỗi',path:['errorCode']});
  if(value.observed==='blocked'&&(value.errorCode!=='PLAYER_BLOCKED'||value.iframeErrorCode!==undefined))context.addIssue({code:'custom',message:'Autoplay blocked cần PLAYER_BLOCKED',path:['errorCode']});
  if(value.iframeErrorCode!==undefined){
    const expected=value.iframeErrorCode===153?'PLAYER_IDENTITY':[100,101,150].includes(value.iframeErrorCode)?'VIDEO_UNAVAILABLE':'YOUTUBE_UNAVAILABLE';
    if(value.observed!=='error'||value.errorCode!==expected)context.addIssue({code:'custom',message:'Mã IFrame và trạng thái lỗi không khớp',path:['iframeErrorCode']});
  }
});
export type PlayerReport = z.infer<typeof playerReportSchema>;
export const enrollmentSchema = z.strictObject({ platform: platformSchema, secret: secretTokenSchema, label: displayNameSchema.optional() });
export const enrolledHostSchema = z.strictObject({ hostId: idSchema, hostToken: secretTokenSchema });
export const issueEnrollmentSchema = z.strictObject({ enrollmentId: uuidSchema, secret: secretTokenSchema, platform: platformSchema });
export const issuedEnrollmentSchema = z.strictObject({ enrollmentId: uuidSchema, expiresAt: timestampSchema });
export const revokeHostSchema = z.strictObject({ commandId: uuidSchema });
export const activeRoomSchema = z.strictObject({ roomId: idSchema, code: roomCodeSchema }).nullable();
export const leaveSchema = z.strictObject({ commandId: uuidSchema });
export const qrTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}\.[A-Za-z0-9_-]{43}$/);
export const joinSchema = z.union([
  z.strictObject({ code: roomCodeSchema, displayName: displayNameSchema.optional(), requestId: uuidSchema }),
  z.strictObject({ qrToken: qrTokenSchema, displayName: displayNameSchema.optional(), requestId: uuidSchema })
]);
export const joinResultSchema = z.strictObject({ roomId: idSchema, snapshot: snapshotSchema });
export const joinInfoSchema = z.strictObject({ code: roomCodeSchema, joinUrl: httpsUrlSchema, controllerUrl: httpsUrlSchema, joinLocked: z.boolean(), count: z.number().int().min(0).max(5) });
export const createRoomSchema = z.strictObject({ roomId: idSchema, code: roomCodeSchema, joinUrl: httpsUrlSchema, controllerUrl: httpsUrlSchema, state: snapshotSchema });
export const deviceSchema = z.strictObject({ sessionId: idSchema, name: displayNameSchema, online: z.boolean(), lastSeenAt: timestampSchema.nullable() });
export const suggestionRequestSchema = z.strictObject({ q: querySchema, limit: z.number().int().min(1).max(8).default(8) });
export const suggestionSchema = z.strictObject({ id: idSchema, title: z.string().min(1).max(1000), artist: z.string().min(1).max(300), source: z.literal('catalog') });
export const searchRequestSchema = z.strictObject({ q: querySchema, variant: variantSchema.optional(), mode: z.enum(['smart', 'moreYouTube']), pageToken: z.string().min(1).max(512).optional(), confirmQuota: z.boolean().optional() });
export type SearchRequest = z.infer<typeof searchRequestSchema>;
export const quotaSchema = z.strictObject({ dayPT: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), estimatedUsed: z.number().int().min(0), limit: z.number().int().positive(), resetAt: timestampSchema, mode: z.enum(['normal', 'warning', 'confirm', 'exhausted']), otherEstimatedUsed: z.number().int().nonnegative().optional(), otherLimit: z.number().int().positive().optional(), otherBlockedUntil: timestampSchema.nullable().optional() });
export type Quota = z.infer<typeof quotaSchema>;
export const searchResultSchema = z.strictObject({ source: z.enum(['youtube', 'search-cache', 'playlist-cache']), items: z.array(videoSchema).max(50), hasMore: z.boolean(), nextPageToken: z.string().min(1).max(512).optional(), quota: quotaSchema, partial: z.boolean().optional(), omittedCount: z.number().int().nonnegative().optional(), playlistId: z.string().optional() });
export type SearchResult = z.infer<typeof searchResultSchema>;
export const playlistSchema = z.strictObject({ playlistId: z.string().regex(/^[A-Za-z0-9_-]{10,128}$/), label: z.string().min(1).max(200), sourceUrl: httpsUrlSchema });
export const playlistRequestSchema = z.strictObject({ pageToken: z.string().min(1).max(512).optional(), q: querySchema.optional() });
export const playlistConfigSchema = z.strictObject({ commandId: uuidSchema, ownerApproved: z.literal(true), playlists: z.array(playlistSchema.refine(value => { const url=new URL(value.sourceUrl); return url.hostname==='www.youtube.com' && url.pathname==='/playlist' && url.searchParams.get('list')===value.playlistId && [...url.searchParams.keys()].length===1 && !url.hash; }, 'Expected exact official playlist URL')).max(10) }).refine(value=>new Set(value.playlists.map(item=>item.playlistId)).size===value.playlists.length,'Duplicate playlist');
export const wsTicketSchema = z.strictObject({ ticket: secretTokenSchema, expiresAt: timestampSchema });
export const WS_APPLICATION_PROTOCOL = 'karaoke.v1' as const;
export const WS_TICKET_PREFIX = 'ticket.' as const;
export const wsClientMessageSchema = z.strictObject({ type: z.literal('ping') });
const eventBase = { version: versionSchema, serverNow: timestampSchema };
const roomReason = z.strictObject({ roomId: idSchema, reason: z.string().min(1).max(120) });
export const serverEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...eventBase, type: z.literal('room.snapshot'), data: snapshotSchema }),
  z.strictObject({ ...eventBase, type: z.literal('room.closed'), data: roomReason }),
  z.strictObject({ ...eventBase, type: z.literal('session.revoked'), data: roomReason }),
  z.strictObject({ ...eventBase, type: z.literal('host.offline'), data: z.strictObject({ roomId: idSchema }) }),
  z.strictObject({ ...eventBase, type: z.literal('error'), data: apiErrorSchema })
]);
export type ServerEvent = z.infer<typeof serverEventSchema>;

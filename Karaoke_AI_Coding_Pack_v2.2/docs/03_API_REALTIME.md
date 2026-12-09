# 03 — REST, WebSocket và state machine
## 1. Quy ước chung
Base `/api/v1`; JSON UTF-8; requestId tracing. Response `{ok:true,data:...}` hoặc `{ok:false,error:{code,message,retryAfterMs?,requestId}}`. UTC ms cho timestamp; IDs string; `roomCode` chuỗi 6 số. HTTP `401` unauth, `403` denied/revoked/locked, `404` unknown, `409` conflict/full/version, `410` closed known, `422` invalid, `429` rate/quota, `503` unavailable. Join public trả lỗi generic cho credential sai/hết hạn; không tiết lộ room ID. Host Bearer từ enrollment; Web cookie same-origin; auth derive actor/room từ token không tin body role. Internal DO bindings không public. Never cache authenticated response/CDN. Lệnh mutation dùng UUID `commandId` hoặc `Idempotency-Key`; same key+payload returns previous outcome, khác payload -> 409. All errors typed/translated UI.

## 2. Endpoints
| Method / path (prefix /api/v1) | Auth | Body / kết quả |
|---|---|---|
| GET /health | Public | `{status,version}` không secrets |
| POST /hosts/enroll | One-time secret | platform, label, secret -> hostToken once, hostId |
| GET /hosts/me/active-room | Host | room summary hoặc null |
| POST /rooms | Host | idempotency key -> roomId, code, joinUrl, controllerUrl, state |
| GET /rooms/:id/state | Host/Web | snapshot theo role; guest không QR secret/device list |
| GET /rooms/:id/join-info | Host | code, QR URL, joinLocked, count |
| POST /join | Public rate-limited | `{code}` hoặc `{qrToken}`, displayName?, requestId -> cookie, roomId, snapshot; valid existing cookie same room -> reuse |
| POST /rooms/:id/leave | Web | revoke own session, clear cookie |
| GET /rooms/:id/devices | Host | sessions safe metadata: name, online, lastSeenAt |
| POST /rooms/:id/admin | Host | commandId, type lock/unlock/revoke/revokeAll/close, sessionId? -> ACK |
| POST /rooms/:id/search/suggest | Host/Web | `{q,limit}` -> independent title/artist suggestions, no YouTube |
| POST /rooms/:id/search | Host/Web | `{q,variant?,mode:smart|moreYouTube,pageToken?}` -> source, items, hasMore, quota estimate |
| GET /rooms/:id/playlists | Host/Web | enabled list configured |
| POST /rooms/:id/playlists/:pid/items | Host/Web | `{pageToken?,q?}` browse selected list; no search.list |
| GET /rooms/:id/quota | Host/Web | dayPT, estimatedUsed, limit, resetAt, mode; no key |
| POST /rooms/:id/commands | Host/Web | typed command envelope -> ACK, currentVersion |
| POST /rooms/:id/player-report | Host | generation, playbackId, reportId, observed state, positionMs etc -> ACK |
| POST /rooms/:id/ws-ticket | Host/Web | one-use ticket expires 30s; no credentials in WS URL logs |
| GET /ws/rooms/:id | ticket | WSS upgrade; consume ticket, send snapshot |

WS ticket sent in supported subprotocol or query as single-use 30s credential if Tizen limitation; redact URL and never long-lived token; no query forwarding/logging. If same-origin cookie socket chosen, still check Origin and live auth. Pick ticket path uniformly for hosts/Web in M1. For search calls, validate query length 2–120 Unicode chars, exact search key scope config/region/safeSearch/language/variant/query/page. Each successful deliberate search (not suggestions or automatic fetch) records room activity only once after recheck room still active; if deadline passed while awaiting network, do not revive.

## 3. Types and snapshot
```ts
type Role = 'host' | 'web';
type Desired = 'idle'|'playing'|'paused';
type Observed = 'idle'|'loading'|'ready'|'buffering'|'playing'|'paused'|'ended'|'blocked'|'error';
type Video = { videoId:string; title:string; channel:string; thumbnailUrl:string;
  durationMs:number|null; embeddable:boolean|null; fetchedAt:number };
type QueueItem = { itemId:string; video:Video; addedByLabel:string; position:number };
type Snapshot = { roomId:string; roomCode:string; version:number; status:'active'|'closed';
  serverNow:number; idleExpiresAt:number; hostOnline:boolean; joinLocked:boolean; webCount:number;
  current:QueueItem|null; waiting:QueueItem[];
  playback:{ playbackId:string|null; generation:number; instructionId:string|null;
    desired:Desired; observed:Observed; positionMs:number; observedAt:number|null; errorCode:string|null } };
type Command = { commandId:string; expectedVersion?:number; type:
 'queue.add'|'queue.remove'|'queue.move'|'queue.priority'|'player.playNow'|
 'player.skip'|'player.pause'|'player.resume'; payload:unknown };
```
Implement discriminated runtime schema per type; unknown payload above only shorthand, not license for unchecked data. `queue.add {videoId,searchResultKey?}` server verifies against fresh official metadata/cache (or videos.list, not user-supplied title/URL); no arbitrary video URL. `queue.remove {itemId}` only waiting. `queue.move {itemId,beforeItemId:string|null}` null = end; `queue.priority {itemId}` front; move/remove require expectedVersion, conflict returns fresh state. `player.playNow {itemId,expectedPlaybackId,confirmInterrupt:boolean}` move waiting item to current, discard old current (no history); if no current use null. `player.skip {expectedPlaybackId}` compare-and-advance once. `pause/resume {expectedPlaybackId}` set desired only; observed arrives from host. Repeat video allowed different itemIds. Add with queue limit 100 (waiting), reject full. All commands check room, role, host online for Web, active sessions, bounds, payload hash. `room.admin` same idempotency; revoke locks new admissions by default. ACK `{commandId,version,accepted:true}`; ACK means accepted, not physical playback confirmed. UI shows pending state until observed; conflict resync not blind replay.

## 4. Realtime
Server sends JSON `{type:'room.snapshot'|'room.closed'|'session.revoked'|'host.offline'|'error',version,serverNow,data}`; full snapshots acceptable for ≤100 items but measure bytes, avoid broadcast per progress tick unless material state change (position updates throttled). Host-only device list via API or role-scoped WS event. WS client only heartbeat/ping and reconnect; all mutations HTTP canonical. Close/revoke deliver reason then close; on each message/upgrade check current time and session state; no stale auth from handshake. Hibernation attachments minimal actor/room/role/generation, no token. Host connection generation increments on takeover/resume; old socket/report rejected, close previous host sockets. Reconnect exponential jitter 1–30s, refresh snapshot via GET, no queued stale commands auto replay after closed. Ignore lower version messages; on gaps resync; same version progress observation may update by newer observedAt if matching playbackId, never regress. Socket disconnect does not free guest slot by itself. Heartbeat 30–60s for presence, no idle extension; host visible-progress separate.

## 5. State machine and playback
```mermaid
stateDiagram-v2
 [*] --> Idle
 Idle --> Loading: add first / play now
 Loading --> Ready: onReady / cue
 Ready --> Playing: actual player event
 Ready --> Blocked: autoplay blocked
 Blocked --> Playing: host OK / user gesture
 Playing --> Paused: observed pause
 Paused --> Playing: observed resume
 Playing --> Loading: ended / valid skip + next
 Playing --> Idle: ended / valid skip + empty
 Loading --> Error: video/player error
 Error --> Loading: skip playable next
 Error --> Idle: queue empty / return waiting
```
RoomDO authoritative queue/current/playbackId, host adapter authoritative observed events. Each new current gets new playbackId/instructionId. Advance in one transaction: remove prior current (no history), pop first waiting, set desired, observed loading, version++; only one advance per expectedPlaybackId. ENDED from old player ignored; duplicate skip/ended race one wins. On first add with idle, set current and desired playing (if visible/user gesture permits). If add from Web while host screen waiting, host navigates player, may require OK; Web displays blocked. No background play when app hidden, minimize or search screen removes player. Host reports paused if hidden, never force autoplay repeatedly. If desired paused but player says playing (delayed event), reconcile once bounded. Report payload `{reportId,generation,playbackId,observed,positionMs,durationMs,visible,errorCode?}`; server time for activity; validated finite, plausible monotonic progress, clamp position; reject stale generation or playbackId. Progress every ~30s during actual playback; no DB writes for every second/ping. ENDED when active advance, explicit invalid/non-embeddable 100/101/150 can skip one with notice, other transient 5/network/153/autoplay identity stop/retry/host action; no draining entire queue. Limit consecutive auto-skip to 2 then ask host. When network recovers, fetch authoritative snapshot, reconcile same current or re-cue, never restart stale queue. Ads are player-managed; no read/modify internal DOM; no blocking, hiding controls, ad skipping logic. Physical mic/volume via system remote, not app.

## 6. Error code list
`UNAUTHENTICATED`, `FORBIDDEN`, `JOIN_INVALID`, `ROOM_FULL`, `JOIN_LOCKED`, `ROOM_CLOSED`, `SESSION_REVOKED`, `HOST_OFFLINE`, `VERSION_CONFLICT`, `STALE_PLAYBACK`, `INVALID_COMMAND`, `QUEUE_FULL`, `RATE_LIMITED`, `SEARCH_QUOTA_EXHAUSTED`, `YOUTUBE_UNAVAILABLE`, `PLAYER_BLOCKED`, `PLAYER_IDENTITY`, `VIDEO_UNAVAILABLE`, `CACHE_EXPIRED`, `SERVICE_UNAVAILABLE`. Preserve queue if transient; clear credentials only for known revoke/closed/auth invalid. UI Vietnamese message + retry/reset context.

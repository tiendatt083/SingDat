# 02 — Kiến trúc, cấu trúc dữ liệu, bảo mật
## 1. ADR và topology
Giữ cloud-first từ ZIP v2.0. Node.js LTS chỉ dùng làm toolchain; Worker runtime không chạy Express/listen hoặc SQLite native driver. Hono Worker + Static Assets phục vụ API/Web/HTTPS host surface tùy spike; `DirectoryDO` (singleton mỗi environment), `RoomDO` (mỗi room), `SearchQuotaDO` (singleton mỗi Google project). Tên SearchQuotaDO hợp nhất QuotaDO và search/cache để quota + cache + single-flight có cùng authority; không cross-DO SQL. WebSocket native Hibernation chỉ đồng bộ, không dùng Socket.IO. Player tải YouTube trực tiếp tại host.
```mermaid
flowchart TD
  TV[Samsung TV WGT] <-->|HTTPS / WSS| W[Hono Worker + Static Assets]
  PC[Electron EXE] <-->|HTTPS / WSS| W
  WEB[Web Controller PC / mobile] <-->|HTTPS / WSS| W
  W --> D[DirectoryDO: host / code / index]
  W --> R[RoomDO: auth / queue / player / WS]
  W --> S[SearchQuotaDO: catalog / cache / quota]
  S --> Y[YouTube Data API]
  TV <--> P[YouTube IFrame Player]
  PC <--> P
```

## 2. Monorepo đích
```
apps/tv/              # React/Vite/Tizen config, icon, remote adapter
apps/desktop/         # Electron main/preload/renderer + electron-builder
apps/web/             # responsive Controller SPA
apps/worker/          # Hono routes, DO bindings, assets, env
packages/contracts/   # DTO, enums, runtime schemas, event/error codes
packages/core/        # commands, selectors, state reducer
packages/host-ui/     # shared host views, focus map
packages/player/      # official IFrame adapter + test adapter
packages/api-client/  # HTTP auth/retry, WS reconnect
packages/platform/    # secure storage/lifecycle adapters
scripts/              # build, package, enrollment, catalog import, validation
contracts/            # schema & config reference
seed/                 # sample catalog only
tests/                # unit, DO integration, browser E2E, manual
wrangler.jsonc / package.json / lockfile / .dev.vars.example
```
TypeScript strict, npm workspaces, pinned lockfile; chọn phiên bản SDK theo M0; không mặc định latest hỗ trợ Tizen. Dev: wrangler/miniflare, Vitest, Playwright, fake clock/injected YouTube provider; prod không expose test routes. Shared packages không import Electron/Tizen global ở Web. Config env stage/prod riêng; một project quota thực không chia sharding. Secrets qua wrangler secret; public build config chỉ base URL, app ID và build version.

## 3. Data model và storage boundaries
Thời gian UTC epoch ms (field `...At`/`..._at`), ID opaque UUID/CSPRNG; code TEXT 6 digit. Schema reference tại `contracts/schema-reference.sql` có 3 phần độc lập (migrate riêng mỗi DO). Không global database join qua DO. SQLite parameterized SQL; migrations có schema version và test upgrade. Foreign keys hoặc invariant app rõ ràng; transactionSync không network await; broadcast sau commit.

| DO / bảng | PK & dữ liệu | Invariant / vòng đời |
|---|---|---|
| Directory.hosts | host_id, credential_hash, platform, active_room_id, revoked_at | Host scoped, không lộ credential; revoke host đóng quyền. |
| Directory.enrollments | secret_hash, platform, expires_at, used_at | Một lần, do owner CLI cấp; hết hạn ngắn. |
| Directory.rooms_index | room_id, host_id, code, create_request_id, state | Unique code khi pending/active, unique host khi active/pending. |
| Directory.rate_buckets | scope, window, count, expires_at | Rate limit join/enroll; bounded cleanup. |
| Room.room | id, host_id, code, qr_hash, qr_cipher, status, join_locked, last_activity_at, idle_expires_at, host_last_seen, host_generation, version | Một singleton; code/QR immutable, room expiry theo activity. |
| Room.web_sessions | session_id, token_hash, name, created_at, last_seen_at, revoked_at | Active nếu room active, chưa revoke; không guest idle TTL. |
| Room.queue_items | item_id, video_id, metadata, fetched_at, added_by, position, status | waiting/current; xóa khi played/skipped/error, không lưu history. |
| Room.playback | current_item_id, playback_id, desired, observed, pos_ms, observed_at, generation, instruction_id | Chỉ host generation hợp lệ báo observed. |
| Room.commands | actor_id + command_id, payload_hash, result_code, result_version, created_at | Idempotency tối thiểu retry horizon; không giữ title/token, dọn 24h hoặc close. |
| Room.ws_tickets | hash, actor_id, role, expires_at, used_at | One use TTL 30s; cookie/Bearer không vào WS URL. |
| Search.catalog_songs | id, title, artist, normalized, provenance | Tên bài độc lập có nguồn; không phải video archive. |
| Search.catalog_fts | FTS5 index (derived from catalog) | Rebuild sau import, fallback prefix bounded nếu FTS không khả dụng. |
| Search.search_cache | key, request_json, ids_json, fetched_at, expires_at | Query-specific, giữ ordering gốc; 20 ngày max. |
| Search.video_metadata | video_id, title, channel, thumbnail_url, duration_ms, embeddable, fetched_at, expires_at | Dedupe ID, refresh/delete theo TTL; không ảnh binary. |
| Search.playlists | playlist_id, label, source_url, enabled | Danh mục do owner chọn, không ID giả. |
| Search.playlist_cache | playlist_id + page_key, ids_json, next_token, fetched_at, expires_at | Theo từng playlist/page; không mirror hàng loạt. |
| Search.quota_daily | day_pt, search_attempts, other_units, blocked_until | Reservation trước fetch, count mọi attempt, Pacific day. |
| Search.rate_buckets | scope, window, count, expires_at | Chống spam, cleanup; không query text logs. |

ERD logic (chỉ quan hệ conceptual):
```mermaid
erDiagram
 HOST ||--o{ ROOM_INDEX : creates
 ROOM_INDEX ||--|| ROOM : routes
 ROOM ||--o{ WEB_SESSION : authorizes
 ROOM ||--o{ QUEUE_ITEM : holds
 ROOM ||--|| PLAYBACK : owns
 ROOM ||--o{ COMMAND : deduplicates
 SEARCH_CACHE }o--o{ VIDEO_METADATA : references
 PLAYLIST_CACHE }o--o{ VIDEO_METADATA : references
 CATALOG_SONG ||--o| CATALOG_FTS : indexes
```
Không dùng History/Favorites table; cache không hiển thị như lịch sử. Queue chỉ lưu phiên hiện tại, đã phát thì xóa. Snapshot chỉ chứa metadata còn hợp lệ; trước phát video dài ngày kiểm tra lại khi cần. Closed room ghi tombstone tối thiểu riêng trong cùng transaction rồi xóa row room chứa QR hash/cipher, sessions, playback và queue; đề xuất giữ tombstone 7 ngày để trả 410 và reconcile; không giữ queue, tên guest, credential hoặc media. Xóa cả derived index/cache refs, cleanup theo lô có giới hạn; expired row không được đọc dù alarm chậm. Không hứa VACUUM DO; đo db size và dùng API storage được hỗ trợ.

## 4. Host enrollment, creation saga, join
1. Owner tạo one-time secret entropy cao từ CLI quản trị được xác thực (Wrangler/dashboard private hoặc operator secret riêng); TTL 10 phút đề xuất. Không public tự tạo host. Rate limit, consume atomically, trả host bearer 32 byte ngẫu nhiên một lần. Tizen storage theo khả năng SDK (không cam kết secure keystore nếu không có); Electron main process giữ token, safeStorage nếu khả dụng; không renderer logs. Nếu không có secure storage, nêu risk và revocable credential, không tự tắt auth.
2. Home kiểm tra credential, `GET /hosts/me/active-room`; nếu active thì có nút tiếp tục. `POST /rooms` với idempotency UUID. Directory transaction reserve code ngẫu nhiên unbiased 000000–999999, không reuse khi active/pending. Chọn room UUID và ghi pending; RoomDO init immutable fields (internal binding), rồi Directory active. Nếu crash/retry, cùng request ID tiếp tục reservation; không tạo 2 phòng. Không network trong transaction. Reconcile pending sau timeout bằng kiểm tra RoomDO, không resurrect closed. QR secret random 256-bit, dạng `roomId.secret`; RoomDO hash và encrypted copy cho host redisplay (AES-GCM, unique nonce, AAD roomId, secret key server). URL `/join#token=...`; xóa fragment sau exchange. Không log QR; plaintext chỉ host, không trả guest. Host credential không bao giờ nằm trong QR.
3. Manual code route Directory tra code (rate limit, generic fail); QR route bằng room ID prefix. RoomDO kiểm tra active, idle deadline, host online/grace, join lock, credential hash/code, rồi count + insert session trong **cùng transaction**. Cookie session `HttpOnly; Secure; SameSite=Strict; Path=/` hoặc path room thích hợp; scope room ID, hash server. Same-origin Web, CSRF check Origin + content-type + custom header; nếu dùng nhiều room/browser, MVP mỗi browser profile một session, rời phòng trước đổi room. Refresh với cookie còn hợp lệ không tăng slot. Browser tabs cùng cookie 1 slot, Incognito/profile riêng có thể là slot khác. Guest token không lưu URL/localStorage.
4. Giới hạn 5 phiên hợp lệ, bao gồm offline chưa revoke; không tự thu hồi vì guest idle. Host quản lý online/offline, revoke frees slot. Rate limit join đề xuất 10 lần sai/IP hash/10 phút + 30 lần/room/10 phút; không phân biệt code không tồn tại vs sai/hết hạn ở public API. Dùng opaque IP HMAC ngắn hạn, không log raw IP. Throttle search/autocomplete/commands riêng. Tất cả mutation server verifies role, room, expiry, generation/version. Web không thể elevate.

## 5. Vòng đời phòng và bảo mật link
```
ACTIVE (join open) <--> ACTIVE (join locked / host offline)
  | close / new / idle deadline
  v
CLOSED (terminal, no credentials, no queue) --> cleanup tombstone
```
`idleExpiresAt = lastActivityAt + 3_600_000`. Mọi HTTP/WS upgrade/command/player report đều kiểm tra now >= deadline trước mutation; alarm đặt deadline + host grace + cleanup gần nhất; mỗi lần wake tính lại; không dựa setTimeout process sống. Active hợp lệ gồm search submit hợp lệ (không background), queue mutation thành công, pause/resume/skip hợp lệ, playback progress được host chứng thực theo generation/playbackId (mỗi 30s khi thực sự phát, tăng position plausibly, visible và recent host). Không tính typing/suggestion, heartbeat, polling, join, reconnect, snapshot, failed request, stale playing, paused/buffer lâu. Video kết thúc/paused bắt đầu idle từ hoạt động hợp lệ cuối. Host mất kết nối >120s khóa join và web mutation, không tự xóa phòng trước 60m. Host resume xác thực trước deadline; không tự gia hạn do reconnect. Hết hạn là terminal: atomically status closed, revoke sessions, clear queue/playback, invalidate tickets; notify sockets rồi disconnect; release Directory index sau commit, stale index không có quyền. New room cấp code/QR mới; mã 6 số có thể trùng ngẫu nhiên ở tương lai, QR cũ không thể tái dùng, tránh reuse code gần đây nếu khả thi.

**Revoke và rủi ro link cũ:** mã/QR tồn tại tới cuối phòng, ai còn mã có thể join lại nếu mở nhận khách. Đề xuất host khi revoke một/tất cả tự khóa nhận phiên mới (guest hiện hữu vẫn control nếu chưa revoke), chỉ host mở lại có cảnh báo. Không tự rotate trong phòng; muốn bảo đảm người giữ mã cũ không trở lại, close/new. Không hứa nhận diện vĩnh viễn phần cứng browser. Web khi bị revoke/closed clear cookie/controller, không tự join lại. UI owner phải thấy trạng thái khóa.

## 6. Network/operational security
HTTPS/WSS production, strict origin allowlist (Tizen local origin cần M0; host bearer không dựa CORS là auth), CSP chỉ các endpoint/player cần thiết, Referrer-Policy tương thích YouTube. CSRF same origin for cookie, validate upgrade origin, ticket one-use 30s, sanitize display names/strings React escaping, no raw HTML. Body tối đa 8KB/command, validate IDs and enums, no arbitrary URL fetch; thumbnail chỉ URL provider được phép. Rate limit fail-closed; no public diagnostics. Logs requestId/code/latency, redact credentials, query text, QR URLs; error no stack. Dev/prod separate DOs, test keys không deploy, privacy notice + deletion contact. Electron contextIsolation, sandbox, nodeIntegration false, minimal preload API, deny popup/unknown navigation/permissions; không tải remote code vào privileged renderer. Tizen config least privilege, access domains + CSP; kiểm chứng referrer/TLS.

## 7. Cost/performance
Cache không ở TV/laptop; 20 ngày, giới hạn 500 MB đề xuất là trần kỹ thuật, không phải target thu thập; thêm cap 100k metadata, 2k query entries, 10 playlist active và 5 page/playlist, evict LRU/oldest batch khi vượt; điều chỉnh nhỏ hơn sau policy/bench. L1 32MB max (DO instance memory), không giữ sống DO bằng ping. Free limits gồm requests, compute, reads/writes, storage; theo dõi dashboard, không upgrade. FTS5 kiểm tra runtime ở M0; fallback indexed prefix và bounded candidate fuzzy. Giữ DO queries theo lô dưới bind limit (100), không full table scan mỗi ký tự. Dedupe cache/metadata writes, không ghi mỗi heartbeat; rate bucket bounded. Không load test vào production thật nếu chưa được phép.

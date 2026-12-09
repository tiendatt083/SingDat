# M2 — API phòng, xác thực và vòng đời

M2 triển khai authority/API trước UI theo prompt owner. UI hiện vẫn là shell M1, chỉ có health action; tạo/join phòng và QR trên giao diện thuộc M5–M7. API tạo/join thật đã có và được kiểm trên SQLite DO local. Không có triển khai cloud, chứng minh native hoặc phát nhạc thật ở milestone này.

## Tái hiện kiểm tra

Node24.18.0 LTS, npm11.16.0, versions M1 giữ nguyên; thêm **qrcode1.5.4** và **jsqr1.4.0** làm devDependency để tạo/giải mã QR thật trong integration, không bundle fixtures/QR secret vào frontend.

```powershell
npm ci --include=optional
npm run migrations:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:integration
npm run test:e2e
npm run test:security
npm run inventory
```

Integration không cần tài khoản cloud, khóa thật hoặc YouTube. Test tự sinh credentials trong memory, fake clock chỉ trong `tests/integration/m2-worker.ts`; SQL/migrations/cookie endpoints/WS/alarm/hibernation vẫn chạy trên workerd + SQLite DO thật. `test:integration` gồm schema regressions và M2 room suite. Clock là fixture epoch1900000000000, **không phải giờ thực tế**. Fault sau Room init là injection tại boundary để tái hiện crash saga, restart dùng dispose/start runtime cùng persistence directory. Outbound fetch bị chặn và đếm, observed0.

Evidence hiện ghi vào `docs/evidence/M2`, giữ nguyên evidence M0/M1. Recorder:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/record.ps1 -Label unit-local -Executable npm.cmd test
```

Log chứa command/exit/timestamp UTC; báo cáo ngày theo Asia/Saigon. Không truyền secret trong argv hoặc dùng recorder cho thao tác có thể in credential.

## Secrets và origin

`.dev.vars.example` chỉ là mẫu rỗng. M2 cần ba server-only secret riêng theo environment: `HOST_OPERATOR_SECRET`, `QR_ENCRYPTION_KEY`, `RATE_KEY_SECRET`, mỗi giá trị là32 byte CSPRNG encode base64url43 ký tự, QR key được kiểm canonical encoding. `YOUTUBE_API_KEY` chưa sử dụng ở M2. Không đặt secrets vào VITE hoặc repo. Giữ QR key ổn định suốt những phòng còn hoạt động; chưa có key rotation workflow, không đổi tùy tiện vì sẽ không giải mã lại QR/receipt được.

API production yêu cầu HTTPS; guest cùng origin, cookie `__Host-karaoke`, HttpOnly/Secure/SameSite=Strict/Path=/, không hard session Max-Age và không guest idle TTL. HTTP loopback chỉ cho health/dev scaffold. DTO QR URLs yêu cầu HTTPS nên các luồng phòng cần local HTTPS đáng tin cậy hoặc endpoint HTTPS được owner cho phép. `npm run dev` mặc định HTTP vẫn phục vụ shell/health; **không hứa full room API qua HTTP**. Có thể cấu hình Wrangler `--local-protocol https` cùng certificate được trust trên máy; không dùng `NODE_TLS_REJECT_UNAUTHORIZED=0` hoặc ignore TLS errors để test cho qua. Tizen/file Origin và native credentials storage vẫn là gate M0/M5/M6.

Khi owner đã cho phép truy cập một backend HTTPS cụ thể, nạp operator secret từ secret manager vào environment của terminal, rồi dùng công cụ owner. Tool không deploy/login/upgrade, không in bearer/QR ra stdout. Các ví dụ dưới thay origin/path bằng giá trị thật, **không phải lệnh đã gọi cloud**:

```powershell
node scripts/owner.mjs --help
node scripts/owner.mjs issue-enrollment --origin=https://your-worker.workers.dev --platform=tv --out=C:/Private/enrollment.json
node scripts/owner.mjs enroll-host --input=C:/Private/enrollment.json --out=C:/Private/host.json
node scripts/owner.mjs revoke-host --origin=https://your-worker.workers.dev --host-id=HOST_ID --command-id=UUID
```

Thư mục private phải có sẵn, nằm ngoài repository và có quyền truy cập OS phù hợp. Tool dùng file creation exclusive, mode0600 khi OS hỗ trợ; Windows cần owner kiểm ACL, không coi mode0600 là bằng chứng Windows ACL. Không tự overwrite file có sẵn. File enrollment chứa secret dùng một lần, hết hạn10 phút. File host chứa bearer và chỉ phục vụ công cụ trước native secure storage; không gửi qua chat, commit hoặc chụp ảnh. Operator issue idempotent theo enrollmentId+payload; file được ghi trước request để giữ request identity khi mạng lỗi. CLI hiện **đã kiểm help và chặn origin HTTP**, chưa thực hiện bằng tài khoản cloud thật.

Enroll trả host bearer đúng một lần; retry sau khi đã consume nhận401. Nếu mất response/disk write sau consume, dừng retry tự động; owner cần xem hosts qua Dashboard/private DO tooling đã được phép, revoke credential không nhận được và cấp enrollment mới. Không có plaintext bearer server để khôi phục. Không tự chạy lệnh quản trị khi chưa có quyền endpoint/credentials.

## API M2

Tất cả response `{ok:true,data}` hoặc typed error theo docs03; authenticated responses no-store. JSON request tối đa8192 UTF-8 bytes, kể cả streaming và Content-Length giả. Host dùng Bearer, không body role. Guest mutation và `/join` cần `Origin` chính xác, `Content-Type: application/json`, `X-Karaoke-Request: 1`. Origin lạ bị403; thiếu cấu hình/key fail503.

| Method / đường dẫn | Dữ liệu / quyền |
|---|---|
| POST `/api/v1/operator/enrollments` | Operator bearer; `{enrollmentId,platform,secret}`; API quản trị cho owner CLI, không Web controller |
| POST `/api/v1/operator/hosts/:id/revoke` | Operator bearer; `{commandId}`; revoke host rồi đóng phòng, có alarm retry nếu inter-DO fail |
| POST `/api/v1/hosts/enroll` | `{platform,secret,label?}`; consume một lần, trả hostId/hostToken một lần |
| GET `/api/v1/hosts/me/active-room` | Host bearer; null hoặc summary, reconcile pending/stale; không tạo phòng từ Home |
| POST `/api/v1/rooms` | Host bearer, `Idempotency-Key: UUID`, body `{}`; một active/pending/host, stable code/QR/URLs/state |
| POST `/api/v1/join` | `{code,requestId,displayName?}` hoặc `{qrToken,requestId,displayName?}`; tự cấp cookie/slot nếu hợp lệ, không chủ phòng duyệt |
| GET `/api/v1/rooms/:id/state` | Host/Web; snapshot an toàn, không QR secret/devices |
| GET `/api/v1/rooms/:id/join-info` | Host-only; URL fragment QR, code/count/joinLocked |
| GET `/api/v1/rooms/:id/devices` | Host-only; valid sessions, tên/online/lastSeenAt; không token/hash |
| POST `/api/v1/rooms/:id/admin` | Host-only; lock/unlock/revoke/revokeAll/close, commandId; revoke tự khóa nhận mới |
| POST `/api/v1/rooms/:id/leave` | Guest own session, `{commandId}`; clear cookie/free slot; không ảnh hưởng guest khác |
| POST `/api/v1/rooms/:id/ws-ticket` | Host/Web, body `{}`; one-use30s ticket bound actor/room/origin, không activity |
| GET `/ws/rooms/:id` | Upgrade + `Sec-WebSocket-Protocol: karaoke.v1,ticket.<opaque>`; không query token, không echo ticket |

Frontend sau này phải exchange QR fragment rồi xóa fragment và không tự join khi known revoked/closed. M2 mới kiểm server exchange/cookie và QR round-trip trong memory, **chưa có QR consumer UI**. Cùng cookie một slot; profile khác có thể slot khác; giữ cookie phòng khác phải rời phòng trước. Revoked cookie không tự cấp lại slot. Sau khi host unlock, người giữ code/QR vẫn có thể chủ động tạo phiên mới; muốn đổi credentials phải close/new. Không hứa nhận diện thiết bị browser vĩnh viễn.

Commands/search/playlists/quota/player-report kiểm credential, room, expiry, role và rate rồi trả503 nếu được phép vì nghiệp vụ còn M3/M4. Web gửi admin/player-report bị403 trước schema nghiệp vụ; không command ACK giả. Không có HTTP heartbeat công khai thứ hai: host presence dùng authenticated WS ping, generation takeover; mutation canonical vẫn HTTP.

## Retention, idempotency và alarm

- QR: random256-bit, chỉ hash + AES-GCM cipher/AAD roomId/nonce random12 byte phía server. Không regenerate khi GET, restart, unlock hay guest revoke. Không host credential trong QR.
- Join request cùng UUID/payload: giữ encrypted receipt10 phút để retry mất response reissue **cùng cookie**, không thêm slot; đây là TTL retry metadata, không TTL guest hoặc QR. Payload khác409. Receipt/session bị revoke không phát lại cookie hợp lệ. Sau receipt horizon, muốn giữ slot cần cookie đang hợp lệ; không tự retry vô hạn khi mất cookie.
- Admin/leave retry receipts24h trong phòng; close ACK tối thiểu giữ cùng tombstone7 ngày. Retry cùng key/payload trả version cũ, khác payload409. Active/pending code/host uniqueness bằng SQL partial unique indexes. Directory create receipts là rooms_index, closed index giữ7 ngày; request cũ trỏ closed trả410 trong horizon.
- Idle60m toàn phòng, server clock; mọi access/upgrade/command kiểm `now >= deadline`, không phụ thuộc alarm đến đúng giờ. Close xóa QR hash/cipher, queue/player, sessions, tickets, commands/join receipts cùng transaction; chỉ minimal tombstone/close ACK7d và terminal room identity marker không credential. Marker một dòng/DO ngăn init lại cùng room sau cleanup tombstone.
- Host grace120s, ping/GET/join/reconnect/suggestions không gia hạn idle. Presence write coalesced30s; hết grace báo offline/snapshot, giữ queue và khóa Web mutation/join. Resume trước deadline đổi generation khi takeover, không reset idle. Guest slot không bị thu hồi vì disconnect/idle.
- `activity.ts` và protected hooks dùng cho M3/M4 sau khi action/report đã xác thực. Test >4h dùng **accepted-action witness fixture**, progress dùng synthetic playback row; chưa có real search/player route thành công để gia hạn phòng ở bản M2. Public player-report hiện503 sau auth, không fake playback.
- Cleanup bounded100 rows/batch (pending reconciliation20); alarm theo deadline/grace/ticket/receipt/rate/cleanup gần nhất, backlog hẹn tiếp ≥1s. Không giữ sống isolate bằng setInterval. Directory release sau Room commit, alarm retry; stale Directory index không cấp quyền và on-access reconcile. Alarm test có cả gọi handler thủ công với fake clock và runtime workerd tự deliver, không cloud timing guarantee.

## Rate limits hiện tại

| Scope | Giới hạn |
|---|---|
| Enroll/IP pseudonym | 10 attempts /10 phút |
| Join/IP pseudonym | 10 attempts /10 phút; reserve trước xử lý, successful joins refund, failures giữ charge |
| Join/room | 30 credential-valid attempts /10 phút, gồm full/locked/offline |
| Host auth | 180 requests /phút/host |
| Create | 5 new reservations /phút/host; same key replay không thêm reservation |
| State /actor | 120/phút |
| Admin hoặc commands /actor | 10/giây riêng scope |
| Ticket /actor | 20/phút |
| WS upgrade/IP pseudonym | 30/phút |
| WS ping /actor | 2/giây; invalid mutation/message đóng socket |
| Deferred requests /actor | 60/phút; host report4/giây |

Đây là bounded fixed-window guards cho M2, không tuning quota/search M3.429 có error retryAfterMs và HTTP Retry-After. IP scope HMAC xoay10 phút, không raw IP vào DB/log; production dựa `CF-Connecting-IP` do edge cung cấp, không tin X-Forwarded-For. Code/QR/WS target được Directory lookup trước khi tạo RoomDO cho ID lạ. Cloud usage/Free benchmark chưa đo.

G0 vẫn BLOCKED; remote CI chưa chạy; toàn G2 cần search/queue/player M3/M4. Xem [M2_REPORT](M2_REPORT.md), [ADR-0003](ADR-0003-M2-AUTH-LIFECYCLE.md), [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md). Dừng ở M2.

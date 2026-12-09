# M4 — Tái hiện queue/player/realtime

Chỉ M4. YouTube/Cloudflare thực do owner cấu hình sau; không cần key/account để chạy fixtures local, không tự deploy. Config mặc định60m/5 Web/100 waiting/100 search/PT/20d/15m/30m giữ nguyên. M4 không tự import seed hoặc playlist. Main apps vẫn shell M1 + health2.2.0-m4; shared playback surface đã có, launcher/screens đầy đủ còn M5–M7.

## Chạy kiểm tra

Node24.18.0 LTS/npm11.16.0, cùng pinned dependencies M3, không thêm package bên thứ ba. Chỉ thêm workspace dependency player→api-client và host-ui→player.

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

Integration chạy schema,28 M2 regressions,26 search regressions rồi M4 cases trên workerd SQLite DO thật. Clock, provider và fault hook chỉ trong `tests/integration/*`; external network bị chặn. Browser root chạy shell regressions và production adapter/component dưới script/embed/API/WS interception có nhãn. Không có real audio/video. Có thể chạy riêng để debug:

```powershell
node scripts/playback-integration.mjs
node scripts/playback-e2e.mjs
node scripts/playback-e2e.mjs --case=M4-E03
```

Lệnh cuối chỉ chạy một case, không thay toàn suite. Evidence hiện tại ở `docs/evidence/M4/`; M0–M3 không bị ghi lại. `scripts/record.ps1` ghi exact executable/arguments/cwd/time/exit/log/Git SHA hoặc N/A. `npm run dev` chỉ shell/health trên cổng8877; business auth cần HTTPS theo [M2_SETUP](M2_SETUP.md). Runners không kill service của owner hoặc deploy.

## HTTP contracts

Auth/cookie/CSRF/body8KB theo M2. Không truyền role/actor hoặc metadata tùy ý trong body. Snapshot chung không chứa QR token, host bearer hoặc danh sách thiết bị.

```json
{"commandId":"<UUID>","type":"queue.add","payload":{"videoId":"<official 11-char ID from results>"}}
```

`queue.add` không cho phép dán link/ID ở UI. ID là internal selection từ search/playlist; server vẫn xác minh fresh official metadata/status bằng ordinary quota trước khi nhận. Thiếu key hoặc metadata hợp lệ trả503/422, không tạo bài giả. `searchResultKey` optional là hint, không quyền bypass metadata check.

| Type | Payload / điều kiện |
|---|---|
| queue.add | videoId; server metadata; bài đầu thành current/loading, lần thêm trùng có item UUID riêng |
| queue.remove | itemId chỉ waiting; expectedVersion bắt buộc |
| queue.move | itemId + beforeItemId hoặc null về cuối; expectedVersion bắt buộc |
| queue.priority | itemId waiting lên đầu; không tạo current mới |
| player.playNow | itemId waiting, expectedPlaybackId hoặc null nếu idle; confirmInterrupt=true nếu có current |
| player.skip | expectedPlaybackId current; pop tối đa1 trong transaction |
| player.pause/resume | expectedPlaybackId; chỉ đổi desired/instruction; observed phải chờ host |

POST `/api/v1/rooms/:id/commands` có body UUID; nếu thêm header Idempotency-Key thì phải cùng UUID. Retry cùng payload trả ACK cũ, payload khác409. ACK `{commandId,version,accepted:true}` chỉ là server accepted. Move/remove conflict hoặc stale playback có `error.snapshot` safe; client lấy lại state rồi tạo hành động mới, không tự replay. Failed business outcome cũng được bind trong24h; muốn thử thao tác mới dùng UUID mới. Receipt có cap và cleanup, không history/title.

POST `/api/v1/rooms/:id/player-report` chỉ host. Body `reportId,generation,playbackId,instructionId?,observed,positionMs,durationMs,visible,errorCode?,iframeErrorCode?`. Error/code phải khớp:153→PLAYER_IDENTITY;100/101/150→VIDEO_UNAVAILABLE;2/5→YOUTUBE_UNAVAILABLE;blocked→PLAYER_BLOCKED. Playing không được mang error code. Report ACK tương tự command; receipt theo report UUID, generation takeover làm report cũ mất quyền kể cả replay. Error latch qua paused callback, chỉ retry chủ động/instruction mới mới thoát; tối đa2 definite auto-skips, sau đó manual skip/chọn bài. Invalidation shared cache lỗi thì503 giữ current, không ghi receipt thành công, có thể gửi lại report khi dịch vụ trở lại.

Snapshot metadata queued được giữ tối đa20d từ fetchedAt, không sliding. Startup/access/alarm xóa queued metadata đã hết hạn để không trả stale; nếu current hết hạn thì stop/idle + CACHE_EXPIRED, không tự pop qua toàn queue. Owner/client phải chọn lại bài từ kết quả hợp lệ; không tự bulk refresh cả queue. Current/waiting mới từ API luôn được xác minh; migration từ schema cũ không bịa embeddability. Played/skipped/remove/close xóa hàng tương ứng, không endpoint history.

## Client integration cho các milestone UI sau

```ts
import { RoomApiClient, RoomRealtimeClient } from '@karaoke/api-client';
import { HostPlaybackSurface } from '@karaoke/host-ui/playback';

const api = new RoomApiClient({
  roomId, role: 'host', baseUrl: actualHttpsOrigin,
  hostAuthorization: () => platformCredentialBridge.authorization()
});
const connection = new RoomRealtimeClient(api, {
  onTerminal: error => handleTerminal(error)
});
// Sau khi owner chủ động create/continue room và đã có credentials:
connection.start();
// Render <HostPlaybackSurface connection={connection} visible={hostScreenVisible} />
// Khi rời room: unmount surface, connection.stop().
```

Đây là đoạn integration, không một sample credential store hoặc bridge đã hoàn thành. M5/M6 cung cấp native store/lifecycle thật; không trả bearer qua URL/log và không nhúng operator secret. Web tạo RoomApiClient role web cùng origin, cookie HttpOnly, không import player/surface; dùng `connection.command()` cho các quyền bài hát và disable khi offline/hostOffline. Terminal xóa state, không auto-join; cleanup GET nhận Set-Cookie terminal để backend clear cookie, nếu mất mạng thì xử lý khi HTTP phục hồi. Host token chỉ clear khi thực sự UNAUTHENTICATED/revoked, không clear enrollment chỉ vì room closed. Không start lại host khi socket takeover4001/WS STALE_PLAYBACK hoặc HTTP resync cho thấy generation khác, nếu chưa có thao tác owner rõ ràng. Host chỉ online sau cả initial WS snapshot và HTTP resync; generation bị khóa theo WS của chính kết nối để old host không nhận generation mới rồi giành quyền lại.

Official adapter cần actual HTTPS page origin; loopback chỉ test bật allowLoopback rõ ràng. file:// hoặc opaque WGT origin trả PLAYER_IDENTITY trước tải script; registered app/referrer surface phải kiểm thực ở M0/M5/M6. Không spoof origin/Referer, mở CORS wildcard, tắt CSP/TLS hoặc Electron webSecurity. Worker/Vite chỉ cho YouTube script/frame trên host paths; Web không có player CSP. Referrer strict-origin-when-cross-origin. M4 shared surface kiểm iframe đơn và controls nằm ngoài; full TV focus mode/safe area/window fullscreen/native remote vẫn thuộc milestone UI.

## Chứng minh thực sau khi owner có môi trường

1. Sau khi cho phép deploy/auth/secrets, kiểm API/WSS đúng origin/cookie/ticket/generation trên HTTPS thật; Console quota/Free vẫn riêng, không lấy fixture counts làm actual usage.
2. Chọn video được phép, quan sát actual ready/playing/paused/ENDED/blocked/153 cùng sound/video, ads/controls và referrer/registered identity; không ảnh hưởng quảng cáo.
3. Actual host video tiến độ>60m, mở nhiều controller, skip+ended, reconnect/takeover/minimize/Back và error recovery trên TV/EXE. Ghi model/firmware/build và artifacts. Source/default fixture không là PASS cho bước này.
4. Chạy T26–31/T36 cùng UI M5–M7, catalog/playlist coverage của M3 và Free benchmark trước release. Không tự đăng ký Samsung/Google/Cloudflare hoặc upgrade.

Xem [ADR](ADR-0005-M4-PLAYBACK.md), [report](M4_REPORT.md), [status](IMPLEMENTATION_STATUS.md). Dừng M4, prompt tiếp theo chỉ thực hiện khi owner yêu cầu.

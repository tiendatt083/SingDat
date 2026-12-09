# 09 — Traceability matrix
Ma trận khởi điểm cho coding agent. Bổ sung đường dẫn module thực và evidence khi triển khai; không đánh dấu PASS trước test.

| FR | Module dự kiến | Screen | API/contract | Tests |
|---|---|---|---|---|
| FR01 | DirectoryDO, platform, host-ui | H00/H01 | enroll, active-room | T01,T02,T34 |
| FR02 | DirectoryDO, RoomDO | H01–H03 | POST rooms, join-info | T01,T02,T28,T30 |
| FR03 | RoomDO, api-client, web | W01/W05 | join, leave, state | T03,T04,T31 |
| FR04 | RoomDO, alarm | H02/H03/H07/W05 | admin, state, room.closed | T05–T09 |
| FR05 | RoomDO, device panel | H07 | devices, admin, session.revoked | T03,T09,T10 |
| FR06 | SearchQuotaDO, catalog, web/host input | H04/W02/W04 | search/suggest | T11,T12 |
| FR07 | SearchQuotaDO, result grid | H04/H05/W02/W04 | search | T13,T18 |
| FR08 | core local filter, results | H05/W02/W04 | search variant | T14,T33 |
| FR09 | SearchQuotaDO, playlists | H04/H05/W02/W04 | playlists/items | T17 |
| FR10 | SearchQuotaDO, LRU/quota | H04/H05/H08/W02 | search, quota | T13–T19,T35 |
| FR11 | RoomDO queue, core | H05/H07/W03/W04 | commands queue.* | T20,T21 |
| FR12 | player, RoomDO | H06/H09/W03 | player-report, player.* | T07,T21–T23,T27 |
| FR13 | api-client, RoomDO WS | all active screens | ws-ticket, snapshots | T20–T25,T30 |
| FR14 | apps/tv, host-ui | H00–H08 | host APIs | T26–T28,T36 |
| FR15 | apps/desktop, platform | H00–H09 | host APIs | T29,T30,T36 |
| FR16 | apps/web | W01–W05 | join, search, commands | T03,T04,T20,T31 |
| FR17 | host-ui / help/privacy | H08 | health, quota | T32,T34 |
| FR18 | error handling all clients | H00/H08/W05 | typed errors / snapshots | T23,T24,T32 |

Test protocol: record test ID, implementation paths, expected/observed, environment, commit, command, date and log/screenshot. Cross-cutting T33–T35 apply across the repo. See docs/07_ACCEPTANCE.md.

## Đường dẫn thực sau M0 (08/12/2026)

Ma trận phía trên là module **dự kiến cho M1–M8**. **Snapshot lịch sử tại cuối M0:** lúc đó chưa có `apps/*`, `packages/*` hay API sản phẩm. Các đường dẫn dưới đây chỉ là diagnostic M0; không suy ra FR hoàn thành. G0 BLOCKED, [report](../spikes/m0/REPORT.md), [plan theo milestone](../spikes/m0/PLAN.md), [UI review14ảnh](../spikes/m0/UI_REVIEW.md). Phần cuối tài liệu ghi đường dẫn M1 mới.

| FR | Artifact thực hiện có | Screen/API thực M0 | Đường dẫn test/evidence và trạng thái acceptance |
|---|---|---|---|
| FR01 | `spikes/m0/src/worker.ts` chỉ probe Directory schema | Diagnostic `/health`, `/probe/directory/state`; H00/H01 chưa có | `spikes/m0/scripts/integration.mjs` M0-DO-01; T01,T02,T34 chưa đạt |
| FR02 | Probe Directory/Room schema, chưa create saga | `/probe/room/state`; H01–03/POST rooms chưa có | `scripts/integration.mjs` trong spike; T01,T02,T28,T30 NOT TESTED |
| FR03 | Chưa có Web/join/session/QR | W01/W05 và APIjoin chưa có | T03,T04,T31 NOT TESTED; `spikes/m0/UI_REVIEW.md` chỉ phân tích ảnh |
| FR04 | `spikes/m0/src/worker.ts` alarm/persistence probe | `/probe/room/alarm`, không roomTTL | `spikes/m0/scripts/integration.mjs` M0-DO-04/05; T05–09 NOT TESTED |
| FR05 | Chưa có device/admin/session limit | H07, devices/admin chưa có | T03,T09,T10 NOT TESTED |
| FR06 | `spikes/m0/src/worker.ts` FTS và indexed fallback fixture | `/probe/search/fts`; H04/W02/W04 chưa có | `spikes/m0/scripts/integration.mjs` M0-DO-03; T11,T12 NOT TESTED |
| FR07 | Chưa có explicit search/DataAPI/provider | `/search` chưa có, không gọi upstreamsearch | T13,T18 NOT TESTED; seed không được coi kết quả thật |
| FR08 | Chưa có local filter/variants | H05/W02/W04 chưa có | T14,T33 NOT TESTED |
| FR09 | Chưa có playlist browse, owner config rỗng | playlist APIs chưa có | T17 NOT TESTED |
| FR10 | Chỉ probe Search schema; chưa có TTL/quota business | `/probe/search/state`; quota/search chưa có | M0-DO-01/03 có evidence local; T13–19,T35 NOT TESTED |
| FR11 | Probe Room schema/transaction, chưa queue commands | H05/H07/W03/W04/commands chưa có | M0-DO-02 có evidence SQL; T20,T21 NOT TESTED |
| FR12 | `spikes/m0/src/player.ts`, `public/index.html`, `src/electron.cts` | Trang IFrame diagnostic, chưa H06/H09/official playerreports | `spikes/m0/scripts/youtube.mjs`, `electron.mjs`; real attempts BLOCKED, T07,T21–23 NOT TESTED,T27 BLOCKED |
| FR13 | `spikes/m0/src/worker.ts` nativeWS/attachment | `/probe/room/ws`, không product WS/ticket/auth | `spikes/m0/scripts/integration.mjs`, `hibernation.mjs` localPASS; T20–25,T30 NOT TESTED |
| FR14 | `spikes/m0/TV_TARGET.md`, playerJS buildtarget69 | Diagnostic keyboard, chưa TVWGT/screens | `spikes/m0/scripts/browser.mjs` chỉ Chrome; T26,T28,T36 NOT TESTED,T27 BLOCKED |
| FR15 | `spikes/m0/src/electron.cts` sandbox harness | LocalElectron dự kiến, chưa installer/hostUI | `spikes/m0/scripts/electron.mjs` BLOCKED binary; T29,T30,T36 NOT TESTED |
| FR16 | `spikes/m0/public/*` chỉ diagnostic responsive | Chưa W01–W05, không Controller | `spikes/m0/scripts/browser.mjs` ảnh probe390/1280/1920; T03,T04,T20,T31 NOT TESTED |
| FR17 | `spikes/m0/README.md`, `REPORT.md`, `SOURCES.md` | Chưa H08/help/quotaAPI sản phẩm | T32,T34 chưa nghiệm thu; runbookM0 có |
| FR18 | Diagnostic missingconfig/network/CSP/Origin errors | Không errorcontract/controller ứng dụng | `spikes/m0/scripts/browser.mjs`, `youtube.mjs`, `security.mjs`; T23,T24,T32 NOT TESTED |

Các tên `scripts/*` không prefix đầy đủ trong một số ô chỉ thuộc `spikes/m0`, không phải script root sản phẩm. T34 chỉ có partial diagnostic security evidence tại `spikes/m0/evidence/security-results.json`/browser/integration; auth/rate/native identity vẫn mở. Git SHA N/A; lệnh/timestampUTC/exitcode và artifact thực ở `spikes/m0/evidence/commands.jsonl`, manifest fileSHA256 ở `inventory.json`.

Rà soát M0 bổ sung: `spikes/m0/scripts/audit.mjs` → M0-TOOLCHAIN-01/M0-SCHEMA-01 (`evidence/offline-audit.json`); `spikes/m0/scripts/runtime.test.mjs` → M0-RUNNER-01 (`evidence/recheck-runner.log`). Đây là provenance và độ tin cậy runner cho spike, không hoàn thành thêm FR ứng dụng. Xem [M0_RECHECK](../spikes/m0/M0_RECHECK.md) về commands/exit code; G0 vẫn BLOCKED. Trạng thái M1 hiện tại ở dưới.

## Đường dẫn thực sau M1 (08/12/2026)

**Snapshot lịch sử cuối M1:** owner lúc đó chỉ yêu cầu M1; các FR vẫn chờ nghiệp vụ. Phần schemas/interfaces là hợp đồng, không phải tính năng đang hoạt động. UI chỉ shell/health; H00–H09/W01–W05 đầy đủ chưa triển khai. G1 checks local PASS, CI remote NOT RUN nên toàn gate PARTIAL. Xem [report M1](M1_REPORT.md); phần dưới ghi M2 được owner yêu cầu sau đó.

| FR | Module M1 thực | Screen/API hiện tại | Test/evidence M1; phần còn thiếu |
|---|---|---|---|
| FR01 | `packages/contracts/src/index.ts` enrollment; `packages/platform/src/index.ts`; `apps/worker/src/durable-objects.ts` DirectoryDO schema | Shell host; enroll/active-room503 | M1-U01, I01–04; chưa enrollment/credential store/room lookup (M2) |
| FR02 | Contracts createRoom/joinInfo; migrations directory/room | Host shell không tạo phòng | U01–02, I01–04, E01-tv/windows; create saga/QR/code còn M2 |
| FR03 | Contracts joinSchema/joinResult; `apps/web/src/main.tsx` | Web shell không join; endpoint503 | U01, E01-web; cookie/slot/QR/join còn M2/M7 |
| FR04 | `packages/contracts/src/config.ts`, `packages/core/src/index.ts` Clock; Room schema | Chưa lifecycle/alarm nghiệp vụ | U01 giữ60m/no hardTTL, I01–04 chỉ schema; T05–09 chưa nghiệm thu |
| FR05 | Admin/device DTO và schema sessions | Chưa device panel/admin route | U01 phân biệt command/admin; revoke/lock/auth còn M2 |
| FR06 | `apps/worker/src/storage/catalog-index.ts`, search migrations; suggestion DTO | Chưa UI input/suggest API | I05–07 FTS/prefix local DO; không fuzzy/ranking/import/provenance M3 |
| FR07 | Search DTO; `apps/worker/src/providers/types.ts` interface | Search503; không upstream | U01/U02; fixture ở `tests/fixtures/youtube.ts`, chưa provider thật M3 |
| FR08 | Variant enum trong contracts; core workspace | Chưa filter UI/logic | U01 chỉ DTO; T14/T33 chưa nghiệm thu |
| FR09 | Playlist DTO + playlist_cache schema | Chưa browse/UI/API | I01–04 schema; M3 cần owner playlists/provider |
| FR10 | Config literal defaults, SearchQuotaDO schema/quota DTO | Chưa service TTL/quota/LRU | U01 giữ20d/15m/30m/100search; I01–04 upgrade; T13–19/T35 chưa nghiệm thu |
| FR11 | Command/ACK/queue/snapshot runtime schemas, Room schema | Command503; chưa queue controls | U01–02; reducers/idempotency/atomic advance còn M4 |
| FR12 | `packages/player/src/index.ts` interfaces; reports/playback schemas | Không IFrame/video hoặc success adapter | U01–02; playback/observed/generation enforcement M4, T27 BLOCKED |
| FR13 | WS schemas; `packages/api-client/src/index.ts` socketProtocols | `/ws/*`503; chưa handshake/realtime | U02/U05, I08; ticket consumption/auth/hibernation nghiệp vụ còn M2/M4 |
| FR14 | `apps/tv`, `packages/host-ui`, target69 | TV shell + health thật trong browser | E01-tv/ảnh1280,1920; remote/WGT/T26–28/T36 chưa xác minh |
| FR15 | `apps/desktop/src/electron-main.ts`, preload.ts, shared shell | Desktop renderer health thật trong browser | E01-windows/ảnh1280; native launch/NSIS/install T29/30/36 BLOCKED/chưa thử |
| FR16 | `apps/web`, shared shell | Web390/768/1440, không video/admin | E01-web/E02; full W01–W05/controller còn M7; T31 chưa nghiệm thu |
| FR17 | `apps/worker/src/index.ts`, `packages/api-client`, M1_SETUP.md | GET /api/v1/health thành công thật | U03–04/I09/E01/dev-smoke; chưa quota/help/privacy H08 |
| FR18 | Typed failure/http.ts/api-client + shared shell states | Loading/error/retry health,503 API chưa có | U02–04/I08–10/E02; auth/closed/expired/quota state thuộc M2–M7 |

Test sources: `tests/unit/*.test.ts`, `tests/integration/worker.ts`, `scripts/integration.mjs`, `scripts/e2e.mjs`. Lệnh chính xác/exit/timestamp: [commands.jsonl](evidence/M1/commands.jsonl); kết quả [unit](evidence/M1/unit-results.json), [DO integration](evidence/M1/integration-results.json), [browser](evidence/M1/e2e-results.json), [scan](evidence/M1/security-results.json). Fixture150 dòng và network abort là synthetic test rõ ràng, không catalog/real outage claims. Git SHA N/A; [inventory SHA256](evidence/M1/inventory.json). Không tự nâng trạng thái T01–T36 thành PASS từ các test scaffold.

## Đường dẫn thực sau M2 (08/12/2026)

**Snapshot cuối M2:** owner lúc đó chỉ yêu cầu backend/auth M2. [M2_REPORT](M2_REPORT.md), [M2_SETUP](M2_SETUP.md); chưa tự chuyển M3 tại thời điểm đó. T07 actual player/UI/native và M0/CI blocker giữ nguyên. M3 được owner yêu cầu riêng sau đó, đường dẫn hiện tại ở dưới.

| FR | Implementation M2 thực | API / UI | Tests / giới hạn |
|---|---|---|---|
| FR01 | `apps/worker/src/authority/directory.ts`, `security/crypto.ts`, `scripts/owner.mjs` | Operator issue/revoke, hosts/enroll/active-room thật; H00/H01 chưa nối UI | M2-ENROLL,T01,HOST-REVOKE; CLI help/origin guard, actual cloud CLI NOT RUN |
| FR02 | Directory reserve/init/activate/reconcile, `authority/room.ts` initialize/join-info | POST rooms, stable code/QR URLs thật; chưa render QR native | M2-T02,SAGA,SAGA-TERMINAL; real QR round-trip qrcode/jsqr trong T04 |
| FR03 | Room join/receipts/session authority; `security/request.ts` cookie/CSRF | POST join tự cấp session, state/leave, room-scoped cookie; W01/W05 chưa có UI | M2-T03,T04,JOIN-RETRY,LEAVE,CSRF;6 concurrent→5, same cookie/request1 slot |
| FR04 | Room requireActive/expire/close/alarm/recordActivity, `authority/activity.ts` | Deadline60m kiểm API/WS, close/new; no hardQR/guest TTL | M2-T05,T06,T07 primitive,HEARTBEAT,ALARM,CLEANUP,RESTART; real playbackT07 NOT TESTED |
| FR05 | Room admin/devices/invalidateActor/endSocket | Host-only devices/lock/unlock/revoke/revokeAll/close thật | M2-T08,T09,T10,REVOKEALL,IDEMPOTENCY; UI warning/confirm chưa làm |
| FR06–10 | Auth guard trước deferred search/playlists/quota, SearchQuota schema giữ nguyên M1 | Chưa service search/cache/quota business hoặc result UI;503 sau auth | M2-T10,OUTBOUND0; T11–19/T35 còn M3, không dùng fixture làm catalog |
| FR11 | Auth/schema/rate trước commands; close xóa queue | POST commands401/403 nếu thiếu quyền,503 nếu đã auth vì reducer M4 chưa làm | T10,T24 auth; T08 kiểm xóa queue/playback fixture có dữ liệu; chưa T20/T21 queue engine |
| FR12 | Host-only report guard/generation, progress predicate/protected hook | player-report chưa business success; không IFrame/UI/player adapter | M2-T07 primitive,M2-U01; không T07/21–23/T27 actual playback PASS |
| FR13 | Room WS ticket/context/upgrade/ping/hibernation/broadcast, Worker GET forward | Snapshot/close/revoke/offline events thật local; HTTP mutations canonical | M2-T24,T25,WS-GENERATION,RESTART,HEARTBEAT; native/cloud WSS và client reconnect algorithm còn M4/M5–M8 |
| FR14,FR15 | Host rooms tách theo host credentials/platform; native files M1 giữ nguyên | Backend TV/Windows độc lập; chưa WGT/EXE screens/secure storage | T02 independent host backend; browser E01-tv/windows chỉ regression, không T26–30/T36 native |
| FR16 | Web cookie/permission API thật | Controller vẫn shell M1; không thêm nút demo | Server authT03/T04/T10; full W01–W05/T31 thuộc M7 |
| FR17,FR18 | Typed errors/request cap/HTTPS/Origin/no-store, M2 owner/setup docs |401/403/409/410/422/429/503 và cookie clear cho known terminal | M2-CSRF,RATE,IDEMPOTENCY,21 unit/4 browser regression; full help/error UI/privacy chưa hoàn tất |

Evidence M2: [commands/exit](evidence/M2/commands.jsonl), [28 room scenarios](evidence/M2/room-integration-results.json), [11 schema regressions/upgrade](evidence/M2/scaffold-regression-results.json), [21 unit tests](evidence/M2/unit-results.json), [browser](evidence/M2/e2e-results.json), [security scan](evidence/M2/security-results.json), [changed files](evidence/M2/changed-files.json), [SHA256](evidence/M2/inventory.json). Clock/action/playback fixtures chỉ trong `tests/integration/m2-worker.ts`, production không import test graph. No hardware/cloud/actual playback PASS inferred.

## Đường dẫn thực sau M3 (08/12/2026)

Scope backend độc lập UI theo yêu cầu owner. [M3_REPORT](M3_REPORT.md), [M3_SETUP](M3_SETUP.md), [ADR-0004](ADR-0004-M3-SEARCH.md). Gate local backend checks PASS; actual provider/account/corpus coverage và client IME/render chưa nghiệm thu, toàn G2 PARTIAL. Dừng trước M4.

| FR | Module M3 thực | API / màn hình | Test/evidence / giới hạn |
|---|---|---|---|
| FR04 | `apps/worker/src/authority/room.ts` search handoff/recheck/activity receipt | POST search thành công update idle đúng một lần; suggestion/partial0 không update | M3-HTTP/ROOM-CLOSE/ROOM-EXPIRY; T07 official player vẫn M4 |
| FR06 | `packages/core/src/{catalog,search}.ts`, `apps/worker/src/search/catalog.ts`, `scripts/search-admin.mjs` | Operator CSV begin/batch/commit, POST suggest; H04/W02/W04 chưa UI input | M3-T11/T12/FALLBACK,U01/U05; FTS/prefix/bigrams/Fuse≤100, max8,0 upstream; client debounce/IME pending |
| FR07 | `apps/worker/src/{authority/search,providers/youtube,providers/types}.ts` | POST room search thật; official fixed endpoint/header/schema, up to50 | M3-T13/T14/HTTP/GUEST-GLOBAL/U06/U07; actual YouTube key/permission NOT TESTED, fixtures không catalog |
| FR08 | `packages/core/src/search.ts` localVariant/localPage/canonicalQuery | Helpers local tone/query/filter/page10, không upstream | M3-U01/U02,T14; UI render/selection chưa M5/M7, không claim actual pitch |
| FR09 | SearchQuotaDO configurePlaylists/playlist + CatalogStore owner gating | GET playlists, POST selected playlist/items, max5 on-demand pages | M3-T17/PLAYLIST-TTL/ORDINARY; real owner IDs/coverage còn thiếu, default[] |
| FR10 | `apps/worker/src/search/{cache,lru,quota}.ts`, authority/search.ts, Search migration0003 | TTL/L1/negative/cache refs/caps/ordinary quota/PT/lease/receipt/rate/cleanup | M3-T15/T16/L1/NEGATIVE/T18/T19/LEASE/THRESHOLDS/RATE/IDEMPOTENCY/UNAVAILABLE/T35; actual account Free benchmark pending |
| FR13 | M2 Room auth/WS giữ nguyên, M3 query cache/quota singleton`project` | Hai host/Web chia cache/quota, room activity riêng; canonical HTTP search | M3-GUEST-GLOBAL và28 M2 regression; queue/player sync/reconnect client còn M4 |
| FR17,18 | quotaSchema/searchResultSchema partial/ordinary estimates; typed ApiFault/public errors | GET quota, operator status safe counters,429/503/cache expired; no secret/query log | M3-THRESHOLDS/T19/T35-METRICS/U07, security scan; UI help/confirm/degraded states còn M5–M7 |
| FR01–05,11–16 còn lại | M2/M1 modules giữ nền tảng; M3 không thêm production queue/player stub | UI vẫn shell ghi M1, health2.2.0-m3; queue/player503 sau auth |12 schema +28 room +4 browser regression; không suy hardware/full controller/player PASS |

Evidence: [28 unit](evidence/M3/unit-results.json), [26 search scenarios](evidence/M3/search-integration-results.json), [12 schema regressions](evidence/M3/scaffold-regression-results.json), [28 room regressions](evidence/M3/room-integration-results.json), [CLI sample validation](evidence/M3/catalog-validation.json), [commands](evidence/M3/commands.jsonl), [browser](evidence/M3/e2e-results.json), [security](evidence/M3/security-results.json), [changed files](evidence/M3/changed-files.json), [SHA256](evidence/M3/inventory.json). M3 `tests/integration/m3-worker.ts` dùng fake clock/lower caps/sample bypass và private TEST_UPSTREAM chỉ trong test graph; production parser/provider không có fixture mode.

## Đường dẫn thực sau M4 (08/12/2026)

Owner yêu cầu riêng M4 và tự cấu hình YouTube/Cloudflare sau. Các phần M0–M3 phía trên là lịch sử. [M4_REPORT](M4_REPORT.md), [M4_SETUP](M4_SETUP.md), [ADR-0005](ADR-0005-M4-PLAYBACK.md). Local implementation checks PASS, physical/provider/cloud acceptance PARTIAL/BLOCKED, chưa M5.

| FR | Module M4 thực | API / surface | Tests / giới hạn |
|---|---|---|---|
| FR04 | Room playerReport/provesProgress/expiry/metadata TTL cleanup | Host report verified≥30s gia hạn idle, no heartbeat extension | M4-T07/HEARTBEAT/PROGRESS-THROTTLE +M2 regressions; fake61m, actual video>60m chưa thử |
| FR11 | `packages/core/src/queue.ts`, Room command/persistQueue, Room migration0004 | POST commands; first/FIFO/add/remove/move/priority/limit100; metadata verified-video SearchQuotaDO | M4-T20/VERSION/LIMIT/IDEMPOTENCY/HELD/ASYNC-REVOKE/METADATA; full queue UI M5–M7 |
| FR12 | Room playerReport/atomic advance/error latch + `packages/player/src/{official,session}.ts` | Official IFrame, desired vs observed, playNow/skip/pause/resume, host gesture | M4-T21/T22/T23/PLAYNOW/INVALIDATION, U03–05/U13–16,E01–04; real sound/identity/device chưa kiểm |
| FR13 | Room native WS generation/attachments + `packages/api-client/src/{room,realtime}.ts` | Canonical HTTP, WS tickets/ping/snapshot; reconnect/backoff/resync/no stale replay | M4-T20/T24/T25/RESTART, U06–12/U15, E04 và28 M2 regressions; cloud TLS/WSS chưa kiểm |
| FR14,15 | `packages/host-ui/src/playback.tsx`, host-only CSP Worker/Vite | Shared ticker/room/iframe và controls thật bên ngoài, export host subpath | M4-E01/E02 screenshots1280/1920 và rect checks; chưa launcher/fullscreen/remote/native UI M5/M6 |
| FR16 | Room Web permissions + RoomApiClient role web | Toàn quyền commands bài hát, no player/admin, cookie terminal cleanup read | M4-T20/AUTH/ASYNC-REVOKE,U08/U15; responsive full controller M7 |
| FR17,18 | Error snapshots/typed strict reports, timeout/offline/latch/retry |409 fresh safe snapshot,503 fail closed, visible errors outside player | M4-T22/T23/INVALIDATION,E03/E04,U16; full help/settings UI chưa có |
| FR10, T33–35 | Verified metadata ordinary bucket + refs invalidation; production graph/CSP/policy scan | Không search để phát, no history/ads/media proxy; snapshot bytes/throttle đo local | M4-T20 snapshot1491 bytes, limit100 fixture35794 bytes; M4-THROTTLE/RESTART/security. Không production p95/Free/native/policy certification claim |

Evidence: [46 unit](evidence/M4/unit-results.json), [22 M4 DO](evidence/M4/playback-integration-results.json), [13 schema](evidence/M4/scaffold-regression-results.json), [28 M2](evidence/M4/room-integration-results.json), [26 M3](evidence/M4/search-integration-results.json), [4 shell browser](evidence/M4/e2e-results.json), [4 player browser](evidence/M4/playback-e2e-results.json), [security](evidence/M4/security-results.json), [commands](evidence/M4/commands.jsonl), [changed files](evidence/M4/changed-files.json), [SHA256](evidence/M4/inventory.json). Fixture subclass/adapter/harness chỉ trong `tests/**`/`.test-dist`, không production routes hoặc mock player export.

## Đường dẫn thực sau M5 (08/12/2026)

Owner yêu cầu riêng M5, hoãn TV/YouTube/Cloudflare thật. Gate TV **PARTIAL / BLOCKED native**, không auto M6. [Report](M5_REPORT.md), [runbook](M5_SETUP.md), [ADR](ADR-0006-M5-TV.md), [compatibility](M5_COMPATIBILITY.md). Các bảng trên là snapshot lịch sử.

| FR | Module/màn hình thực M5 | API và hành vi | Test/evidence; giới hạn |
|---|---|---|---|
|01,02 | `packages/host-ui/src/tv.tsx` H00–H03; `packages/api-client/src/host.ts`; `packages/platform/src/tv.ts` | Enroll/active-room/create/join-info, AES-GCM IndexedDB, explicit Home/Continue, QR thật/code/URL | M5-U01–04/E01; QR decode rồi join actual local RoomDO, số0 đầu/reload; camera/TV native pending |
|04,05 | TV H07/H08 + M2 authorities | devices/admin lock/unlock warning/revoke/revokeAll/close/new; no guest idle/QR fixedTTL | M5-E04/E06,28 M2 regressions; old state/QR UI cleared, không auto join; actual device pending |
|06–10 | TV H04/H05/H08, HostApiClient, M3 authority | IME250ms/min2/max8/cancel; explicit search; local10/filter; selected playlist/quota/help | M5-U05/E02/E05,26 M3 regressions; typing/filter/paging0 upstream search,50→10 render; catalog/provider real BLOCKED |
|11–13 | TV H05/H06/H07; M4 session/realtime/player + host-ui playback visibility fix | Canonical HTTP commands, expectedVersion/playbackId; one official IFrame; pause hidden; desired/observed/blocked/153/network | M5-E03/E07,22 M4 DO/4 player browser regressions; fixture media only, no actual sound/TV/WSS |
|14 | `apps/tv/src/main.tsx`, `polyfills.ts`, `packages/platform/src/tv.ts`, `packages/host-ui/src/tv.css` | H00–H08 fullhostUI, D-pad/OK/10009/IME/focus/modal/Back,720/1080 |7 M5 browser cases +screenshots; T26 PARTIAL, T27/T28 hardware BLOCKED, T36 reload only |
|14,34 | `apps/tv/tizen/*`, `scripts/prepare-tv.mjs`, `package-tv.ps1`, `tv-preflight.ps1` | Least privilege manifest/icon/target; refuse absent SDK ID/origin/profile; file/opaque fail closed |5 package source checks, preflight BLOCKED; no signed WGT/install/hosted approval claim |
|17,18 | H00/H08/settings/errors/terminal | Real health/quota/privacy/help/retry, offline mutations disabled, no stale command replay | M5-E04/E05/E07; UI clear errors, no fake offline data |

Current evidence: [51 unit](evidence/M5/unit-results.json), [89 DO — schema13](evidence/M5/scaffold-regression-results.json), [room28](evidence/M5/room-integration-results.json), [search26](evidence/M5/search-integration-results.json), [playback22](evidence/M5/playback-integration-results.json), [TV7](evidence/M5/tv-e2e-results.json), [shell3](evidence/M5/e2e-results.json), [player4](evidence/M5/playback-e2e-results.json), [packaging5](evidence/M5/package-tests.json), [commands/exits](evidence/M5/commands.jsonl), [inventory](evidence/M5/inventory.json). Không sửa docs01–08/config/schema/reference/seed/prompts; physical media/cloud chứng minh riêng.

## M6 Windows evidence — 09/12/2026 Asia/Saigon

Chỉ M6, [report](M6_REPORT.md), [ADR](ADR-0007-M6-WINDOWS.md), [matrix](M6_COMPATIBILITY.md), [runbook](M6_SETUP.md). M0–M5 phía trên là lịch sử; M7 chưa bắt đầu. Gate M6 PARTIAL/BLOCKED: không Electron binary/EXE/hash/clean install/uninstall/native media proof; native identity vẫn fail closed, thêm key/cloud chưa đủ. Không thay TTL/lifecycle/schema/phân quyền.

| FR | Module/màn hình M6 thực | API/hành vi | Test IDs và evidence; giới hạn |
|---|---|---|---|
|01,02,15 | `apps/desktop/src/main.tsx`, shared `host-ui/src/tv.tsx`, platform desktop | Local packaged host, HTTPS config/health/enroll platformWindows; Home explicit create/continue, QR/code thật, no local backend | M6-E01–02, M6-I01/05, T01/T02/T29local; browser IPC/memory vault fixture, không actual installer |
|03–05,15 | Shared H02/H03/H07/H08, main broker, RoomDO | HTTP auth/CSRF giữ nguyên; join-info/devices/lock/revoke/close/new và no oldQR/session resurrect | M6-E05,28 room regressions, T29local/T30mock; hardware pending |
|06–10,15 | Shared search/results/settings và native API transport | Suggestions min2/max8/no API while typing; real explicit search/render10/filter/playlist/quota backend | M6-E03,26 search regressions; fixture provider, catalog/playlists mặc định rỗng, actual key/provider pending |
|11–13,15 | `host-ui/src/playback.tsx`, `desktop.css`, shared room client/official adapter | Canonical HTTP command/observed report/WS; window sidebar/fullscreen controls outside iframe; pause hidden/no replay | M6-E04/E06 +4 M4browser/22 DO, T20–25; media fixture/OS fullscreen chưa chạy. M6-U08 local native identity fail before network |
|02,15 | `scripts/desktop-integration.mjs`, `apps/worker/src/index.ts` | Independent Windows/TV host rooms, shared query cache/global quota; cross-room deny | M6-I01/05, T30 local integration PASS; actual TV+EXE BLOCKED |
|13,15,18 | Worker native-ticket branch, `broker.ts`, main/preload/local-assets/vault | Exact host-auth native WS ticket binding/one-time/origin role isolation; no Node renderer, no raw bearer export, safeStorage, strict local asset/sender/CSP | M6-I02–05/U01–08/P04–05, T25/T34 local; native Origin serialization/DPAPI/sandbox runtime BLOCKED |
|15 | `electron-builder.json`, `package-win.mjs`, `desktop-icon.mjs`, manual Windows workflow | NSISx64 stable appID/icon/asInvoker, publishnever; compute artifactSHA only if real build; preserve encrypted profile on uninstall | M6-P01–05; packager/native runner BLOCKED2. T29/T36installer/clean noNode/install/update/uninstall NOT RUN |
|17,18 | Windows setup/settings/help/offline/terminal | Vietnamese errors/retry, unavailable crypto/service fail closed, F11/Esc/native main controls; no fabricated data | M6-E01–06, T32local; native controls/device proof pending |

Current local evidence M6: [59 unit](evidence/M6/unit-results.json), [desktop DO5](evidence/M6/desktop-integration-results.json) +[schema13](evidence/M6/scaffold-regression-results.json)/[room28](evidence/M6/room-integration-results.json)/[search26](evidence/M6/search-integration-results.json)/[playback22](evidence/M6/playback-integration-results.json) =94; [Windows browser6](evidence/M6/desktop-e2e-results.json) +[TV7](evidence/M6/tv-e2e-results.json)/[player4](evidence/M6/playback-e2e-results.json)/[Web shell2](evidence/M6/e2e-results.json) =19. [Windows package source5](evidence/M6/desktop-package-tests.json) +[TV5](evidence/M6/package-tests.json) =10, không EXE/WGT. [Commands/exits](evidence/M6/commands.jsonl), [inventory](evidence/M6/inventory.json), [change reasons](evidence/M6/changed-files.json), [screenshots/manifest](evidence/M6/evidence-manifest.json), [summary](evidence/M6/summary.json). Source scan và dependency audit tách riêng;11 moderate dev/build còn tồn tại, không security/release PASS.

## M7 Web Controller — 09/12/2026 Asia/Saigon

Chỉ M7, [report](M7_REPORT.md), [runbook](M7_SETUP.md), [ADR](ADR-0008-M7-WEB.md). Local checks PASS; public cloud/device/native/media acceptance PARTIAL/BLOCKED. M0–M6 ở trên là lịch sử. Không sửa schema/TTL/lifecycle/permissions, không deploy/push/upgrade hoặc thực hiện M8.

| FR | Module/màn hình M7 | API/hành vi | IDs/evidence và giới hạn |
|---|---|---|---|
|03,04,16 | `apps/web/src/{main,web,session}.tsx/ts` W01/W05, `packages/api-client/src/web.ts` | QR consume/strip trước network, manual0 đầu/name, cookie exchange, URLroomID, reload/tab/reconnect1slot, leave, no rejoin terminal | M7-U01–04, E01–03/E08/E10, I04–06; T03–05/T31 local. Camera/phone/public pending |
|06–10,16 | Web W02/W04 search/results/quota, WebApiClient +M3 authority |250ms/min2/max8/IME/cancel/version, explicit50→10, local filters/page, selected playlist,80/90/100/estimate/reset | M7-U05/E04,26 search regressions; no fake corpus/upstream, production catalog/key coverage pending |
|11–13,16 | Web W03/W04 current/queue/dialog/PointerEvents +RoomRealtimeClient/core/RoomDO | HTTP all guest song controls/any remove/reorder/up/down/priority/playNow/pause/resume/skip; expectedVersion/playbackId, no optimistic observed | M7-U06/E05–07,I02 +22 playback DO/4 player regressions; actual networkWS, observed host fixtures, no physical media |
|04,13,18 | W05 terminal/network handling, existing lifecycle authority | Offline disable, fresh ticket/snapshot, no command replay/join; actual WS close/revoke, cookie server expiry | M7-E02/E07/E08/E10/I04/I06; fake-clock315m activity/idle boundary, no actual315m video |
|16,17,18 | `apps/web/src/web.css`, W01–W05 help/privacy/error/loading/empty |390/768 mobile tabs,1440 desktop split,44px targets/key/touch, pointer drag and accessible alternatives, native modal trap/restore | M7-E01–10,69 total current screenshots incl21Web; no physical Safari/iOS proof |
|T25,T33,T34 | Worker/Vite Web frame/media CSP, WebApiClient same-origin, production bundle scan |Cookie HttpOnly/Secure/Strict, CSRF/custom headers, no token storage/player/admin, official thumbnails only; unchanged auth/Origin guards | M7-U01–05/E09/I01–04 and regressions; real TLS WSS with explicit test CA/missingCA rejection, no OS trust modification. Audit11moderate build/dev remains |

Evidence M7: [65 unit](evidence/M7/unit-results.json), [6 network HTTPS/WSS](evidence/M7/web-integration-results.json) +94 priorDO =100 integration; [Web10](evidence/M7/web-e2e-results.json) +[player4](evidence/M7/playback-e2e-results.json)/[TV7](evidence/M7/tv-e2e-results.json)/[Windows6](evidence/M7/desktop-e2e-results.json) =27 browser. [Source checks TV5](evidence/M7/package-tests.json)/[Windows5](evidence/M7/desktop-package-tests.json), [commands/exits](evidence/M7/commands.jsonl), [changes/reasons](evidence/M7/changed-files.json), [inventory](evidence/M7/inventory.json), [screenshots/hash](evidence/M7/evidence-manifest.json), [summary](evidence/M7/summary.json). Actual cloud/YouTube/native/phone untouched; không thay G4 bằng fixture PASS.


## M8 release audit — 09/12/2026 Asia/Saigon

Chỉ M8; [report](M8_REPORT.md), [runbook](RELEASE_RUNBOOK.md), [rollback](ROLLBACK.md), [privacy](PRIVACY.md). **G4 BLOCKED; không release hoặc deploy.** M7 lịch sử giữ nguyên.

| FR / Test | Module / bằng chứng | Kết quả và giới hạn |
|---|---|---|
|06–10/T13,T19,T34 | `apps/worker/src/providers/youtube.ts`, `tests/unit/search.test.ts` M8-U01; release-checks M8-R01 | Sửa native fetch receiver; red-run và actual production bundle/native fetch với upstream fixture. Actual Google calls0 |
|04,05,11,13/T08,T09,T20,T25,T36partial | `scripts/release-checks.mjs` M8-R01/R02 |18 exact M7 build archives→M8→M7 local runtime restart, schema3/4/3, receipt/queue/revoke/tombstone invariant. M7 targetEligibility BLOCKED vì provider defect, không cloud rollback |
|10,13/T35partial | M8-B01/B02, [benchmark](evidence/M8/benchmark.json), [cleanup](evidence/M8/cleanup.json) |20requests,6fixture attempts, cache50%/avoidance70%; 20day alarm cleanup local, không actual Free costs |
|06,09/T12,T17 | [coverage review](evidence/M8/coverage-review.json), catalog-validation |6row sample only, no approved corpus/real playlists/query set; remote not inspected, coverage null |
|all/T01–36/G1–5 | `scripts/release-manifest.mjs`, [acceptance](evidence/M8/acceptance-matrix.json), [manifest](evidence/M8/release-manifest.json) |66unit/100integration/27browser/10package-source/4releasechecks local; G4 BLOCKED, native hashes/liveURL/GitSHA null |
|14–16/T26–31,T36 |69 fresh [screenshots](evidence/M8/screenshots/), native preflights/blocked packaging |Chrome/fixtures only, no hardware/native/media/public PASS |

Commands/exits: [ledger](evidence/M8/commands.jsonl). Secret/source scan và dependency audit riêng;11moderate dev/build,0high/critical/runtime, security acceptance còn PARTIAL. Không deploy/push/upgrade/remoteCI/actual Google requests. Không có M9 tự động.

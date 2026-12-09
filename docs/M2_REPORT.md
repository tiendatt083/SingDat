# M2 — Báo cáo Room/auth/lifecycle

**08/12/2026, Asia/Saigon. Scope M2 theo yêu cầu riêng của owner; đã dừng trước M3.** Backend authority/auth/lifecycle đã triển khai và kiểm tra cục bộ đạt. Chưa có UI nghiệp vụ hoặc sản phẩm karaoke sử dụng hoàn chỉnh.

**Gate:** các backend/auth portions T01–06,T08–10,T24–25 có evidence local; T07 mới PASS primitive/progress/lifecycle bằng fixture, **full actual progressing video>60m chưa kiểm** và cần M4/device. Phần UI của các test cũng còn M5–M7. Vì vậy không gọi toàn gate M2/T01–10 hoặc G2 toàn sản phẩm PASS. G0 vẫn BLOCKED, G1 remote CI NOT RUN. Không tự triển khai phần milestone sau để sửa nhãn gate.

## Đã hoàn thành

- DirectoryDO enrollment một lần10 phút/platform, hash host bearer, operator credential revoke, lookup active-room không tự create; owner CLI giữ secret ngoài repo/stdout.
- Create saga transaction reserve partial-unique code/host/request ID, initialize Room một lần, Directory activate, retry/on-access/alarm reconcile. Code CSPRNG unbiased đủ6 số kể cả000123; tránh reuse trong closed index7 ngày. Fault boundary và compensation trước init không resurrect.
- Room QR hash + AES-GCM cipher/AAD roomId, giữ nguyên trong vòng đời/restart/revoke/unlock; host redisplay thật. Manual/QR join tự cấp HttpOnly/Secure/Strict cookie và 5 valid slots bằng transaction. Refresh/multi-tab/same-request retry giữ slot; encrypted retry receipt không giữ plaintext guest token.
- Server expiry60m toàn phòng, no hard QR TTL/no guest idle; kiểm deadline trước API/WS/report/deferred command. Presence/grace120s tách activity; generation takeover, khóa Web mutation/join khi offline, queue còn. Close/new/revoke/leave/lock/unlock có authority và typed errors thật, clear sensitive rows và closed tombstone/terminal marker.
- WS auth thật: one-use30s subprotocol ticket, no credential URL, origin/role/session/deadline recheck, minimal attachments, native Hibernation, snapshot/close/revoke/offline events. Chưa client reconnect orchestration/player synchronization M4.
- Runtime schemas,8192byte streaming body cap, cookie/CSRF/HTTPS/no-store/role/rate guards. Public QR/WS lookup Directory trước tránh tạo RoomDO từ ID lạ. Authenticated search/queue/player chưa triển khai trả503, không ACK giả.
- Migrations v3 Directory/Room với provenance, upgrade/backfill identity từ v2; v1/v2/reference config/schema giữ nguyên. Tests thật trong workerd, fake clock/fault/action/playback fixtures tách production; explicit outbound deny+counter observed0.

Quyết định/retention/rate cụ thể: [ADR-0003](ADR-0003-M2-AUTH-LIFECYCLE.md), [runbook](M2_SETUP.md). Ma trận FR/module/API/test: [09_TRACEABILITY](09_TRACEABILITY.md). Không tạo full UI hoặc thêm nút không hoạt động; giữ shell M1 rõ nhãn.

## File tạo/sửa và lý do

Danh sách từng file, status created/modified và SHA256 trước/sau ở [changed-files.json](evidence/M2/changed-files.json), so với [baseline M1](evidence/M2/baseline-M1-inventory.json). Đây là so hash vì source pack không có `.git`; Git SHA N/A, không tự init/push. Generated artifacts có hash riêng trong [inventory](evidence/M2/inventory.json).

| Đường dẫn | Lý do |
|---|---|
| `apps/worker/src/authority/{directory,room,activity}.ts` | Directory/Room authority, saga/enrollment/auth/session/lifecycle/alarm/WS, reusable progress predicate |
| `apps/worker/src/security/{crypto,request,rate}.ts` | CSPRNG/hash/AES/HMAC, Bearer/cookie/CSRF/body cap và bounded fixed-window rate |
| `apps/worker/src/{index,http,service,durable-objects}.ts` | Hono routes/private dispatch/errors/retryAfter, export authority classes thay schema-only Directory/Room; Search còn schema-only |
| `apps/worker/migrations/{directory,room}/0003_lifecycle.sql`, `manifest.json`, `src/storage/migrations.ts` | Additive v3/identity backfill/retry metadata/cleanup indexes và imports/checksums; không sửa v1/v2 |
| `packages/contracts/src/index.ts`, `packages/core/src/index.ts` | Operator/active-room/leave runtime DTOs dùng chung; build version2.2.0-m2 |
| `scripts/owner.mjs` | Issue/enroll/revoke tool, HTTPS exact origin/env/private output và no secret stdout; không deploy |
| `tests/integration/m2-worker.ts`, `scripts/room-integration.mjs` | Test-only fake clock/fault/control hooks;28 M2 API/DO/WS/clock/concurrency scenarios và real QR generation/decode |
| `tests/unit/{activity,security}.test.ts` |5 unit tests meaningful về witness/crypto/request security, cùng16 unit regressions M1 |
| `tests/integration/worker.ts`, `scripts/{scaffold-integration,integration}.mjs` | Tách schema regressions, bổ sung v2→v3/backfill; root runner chạy cả hai suites; expected401 thay503 khi auth đã có |
| `package.json`, `package-lock.json` | VersionM2, qrcode1.5.4/jsqr1.4.0 dev-only pinned; không đổi stack/SDK |
| `scripts/{record,inventory,security,e2e,local-worker,dev-smoke}.*`, `vitest.config.ts`, `.github/workflows/ci.yml` | Evidence M2 tách M1, healthversion mới, production graph checks mạnh hơn, inventory dependencies; CI remote chưa chạy |
| `README.md`, `docs/{IMPLEMENTATION_STATUS,09_TRACEABILITY,M2_SETUP,M2_REPORT,ADR-0003-M2-AUTH-LIFECYCLE}.md` | Setup đúng code hiện tại, báo cáo/giới hạn/FR paths và trạng thái milestone |
| `docs/evidence/M2/**` | Commands/log/JSON/SHA/screenshots; giữ lỗi cũ để đối chiếu, không sửa evidence M0/M1 |

## Commands đã chạy và exit code

Môi trường Windows11 Home x64, Node24.18.0 LTS, npm11.16.0. TS6.0.3/React19.3.1/Vite8.4.1/Hono5.0.0/Wrangler4.171.1/Miniflare5.20261203.0-beta/workerd1.20261203.1 như M1. Dependency thực cài và source/artifact SHA256 trong inventory. Không hardware/actual cloud hoặc upstream key ở các test.

[commands.jsonl](evidence/M2/commands.jsonl) ghi executable/arguments/cwd/start–end UTC/exit/log/Git SHA của từng lệnh. Bảng dưới dùng root workspace, logs nằm trong `docs/evidence/M2/`.

| Lệnh | Exit | Evidence / kết quả |
|---|---|---|
| `npm install --save-dev --save-exact qrcode@1.5.4 jsqr@1.4.0` |0| `install-qr.log`; thêm dev-only real QR tooling |
| `npm ci --include=optional` |0| `npm-ci.log`;265 installed/276 audited,0 vulnerabilities tại thời điểm chạy; node-domexception deprecation vẫn ghi log |
| `npm run migrations:check` |0| `migrations-final.log`; manifest gồm Directory/Room v3, Search v2; no initial schema drift |
| `npm run lint` |0| `lint-verified.log` sau rà soát guard cuối |
| `npm run typecheck` |0| `typecheck-verified.log` |
| `npm test` |0| `unit-final.log`, `unit-results.json`;21 tests PASS |
| `npm run build` |0| `build-verified.log`;3 renderers + Electron main/preload + Worker thật; không WGT/EXE installer |
| `npm run test:integration` |0 sau sửa| `integration-verified.log`;11 schema/upgrade +28 M2 =39 scenarios PASS |
| `npm run test:e2e` |0| `e2e-final.log`;4 scaffold regression scenarios, health2.2.0-m2/real assets/keyboard/error/retry |
| `node scripts/dev-smoke.mjs` |0| `dev-smoke.log`, `dev-smoke.json`; dev entrypoint health/assets200, không room flow qua HTTP |
| `node scripts/owner.mjs --help` |0| `owner-help.log`; CLI usage thật |
| `node scripts/owner.mjs issue-enrollment --origin=http://remote.invalid --platform=tv --out=unused.json` |**2 expected**| `owner-invalid-origin.log`; chặn HTTP trước network/file creation; không enrollment/deploy thật |
| `npm run test:security` |0| `security-final.log`, `security-results.json`; heuristic secret/dependency/production-fixture isolation scan |
| `npm run inventory` |0| `inventory-final.log`, `inventory.json`; không commit SHA giả |

Các dòng dev-smoke/security/inventory đối chiếu bản ghi commands lúc bàn giao. Không chạy lại package/deploy commands hoặc gọi YouTube/GitHub đã hoãn. CI workflow cấu hình nhưng chưa push/run, **không gọi CI green**. Owner CLI cloud issue/enroll/revoke chưa chạy bằng tài khoản thật.

Lỗi đã sửa và giữ evidence:

1. Các lượt `rooms-01`…`rooms-04` exit1: API/clock/concurrency đã đạt nhưng WS handshake503 do upgrade bị runtime chuyển GET trong khi Room đang chờ JSON POST. Sửa GET/header forward giữ subprotocol, không ticket trong URL; Hono middleware bỏ rebuild response101. `rooms-05` WS scenarios đạt.
2. `rooms-05` còn exit1 ở restart: test dùng `durableObjectsPersist` v4 không còn có hiệu lực qua adapter5. Kiểm source/types package, đổi **test runner** sang `resourcePersistencePath`; không hạ assertion. `rooms-06` restart thật giữ QR/session PASS.
3. Rà soát thêm compensation trước init, encrypted join retry, close/leave/admin idempotency, bounded cleanup và expiry guard. Guard chỉ đọc/check trong transaction; close/notify chạy ngoài transaction sau rollback. Targeted build/typecheck/lint/integration chạy lại sau sửa cuối, logs `*-verified`. Không đánh PASS từ các lượt lỗi.

## Test IDs và bằng chứng

Nguồn tests: `tests/unit/*.test.ts`, `tests/integration/{worker,m2-worker}.ts`, `scripts/{room-integration,scaffold-integration,e2e}.mjs`. Từng expected/observed/scenario trong [room JSON](evidence/M2/room-integration-results.json), [schema JSON](evidence/M2/scaffold-regression-results.json), [unit JSON](evidence/M2/unit-results.json).

| IDs | Quan sát thực | Trạng thái / phạm vi |
|---|---|---|
| M2-T01,ENROLL | Home active-room null/0 room; operator-only mint,10min expiry/platform,2 consumes→200+401 | PASS backend; không setup UI/native credential store |
| M2-T02,T02-SAGA,SAGA-TERMINAL |5 concurrent create retries một room/QR,000123/collision retry,unique host; fault after init rồi eviction/retry cùng reservation; compensate trước init terminal | PASS local DO; crash là explicit fault injection boundary |
| M2-T03,T04,JOIN-RETRY |6 concurrent joins→5 success+1 ROOM_FULL; QR tạo/đọc thật bằng qrcode/jsqr; cookie flags/no Max-Age/same cookie giữ slot;5 concurrent same join request một receipt/session | PASS backend, real QR round-trip memory; chưa camera/QR consumer UI |
| M2-T05 |5h với valid-action witness, code/QR giữ nguyên, offline guest vẫn một slot | PASS lifecycle fixture; chưa real search/player activity route |
| M2-T06,HEARTBEAT,ALARM |3599000active/3600000closed dù alarm trễ; ping/read không extend; workerd tự deliver alarm đóng phòng mà không gọi read API | PASS fake clock + actual local alarm; không cloud timing measurement |
| M2-T07,M2-U01 |6 stale/paused/hidden/no-progress/implausible reports không extend, valid witness extend; freshness/generation/playback predicates | Primitive PASS; **T07 actual advancing video>60m PARTIAL/NOT TESTED**, M4/device required |
| M2-T08,T09,REVOKEALL,LEAVE |Close seeded queue/player/session/QR/ticket rows xóa thật, oldQR/session/socket fail; newroom khác; revoke khóa mới, unlock không revive oldcookie; leave chỉ ownslot | PASS backend/auth; UI confirm/unlock warning còn milestone sau |
| M2-T10,CSRF |Guest admin/report403, cross-room403, unauth commands401, authorized deferred command503; Origin/custom header/JSON/body8192 | PASS local HTTP guards; không reducer success giả |
| M2-T24,T25,WS-GENERATION |Grace119999/120000; keep queue, resume không extend; ticket one-use/30s/Origin, concurrent upgrade→101+401, stale takeover409, WS mutation reject | PASS auth/presence local; full player realtime/client reconnect và cloud WSS chưa nghiệm thu |
| M2-IDEMPOTENCY,RATE,CLEANUP |Retry same ACK version, changed-payload409;10 invalid IP attempts then429/Retry-After; hash IP only;7d tombstone cleanup không reinit | PASS local; rate proposal cụ thể trong runbook, no actual Free benchmark |
| M2-RESTART |Same socket sau forced hibernation, dispose/start runtime cùng SQL persistence giữ cookie/QR, deadline không mất | PASS local; không TV/Windows reboot acceptance |
| M2-OUTBOUND |0 external fetch qua outbound deny/counter trong toàn suite | PASS test binding, không dùng provider thật/quota thật |
| M2-MIGRATION và M1-I01…10 regressions |v2→v3 backfill/data giữ nguyên; v1→latest/idempotency/rollback/drift/downgrade; FTS thật và forced-missing-module fallback trên SQLite DO thật; route/header checks | PASS11 schema scenarios; không native SQLite thay DO |
| M2-U02…05 và M1 unit |AES AAD/key/tamper/no plaintext, random format/HMAC rotation, ambiguous cookie/CSRF, streamed cap; contracts/config/events/transport | PASS21 unit tổng |

Join receipt10m chỉ retry metadata; guest/QR vẫn sống cùng phòng. Fixture action/progress không được biến thành fake production API; production routes chưa có trả503 sau auth. Không có test-clock/fault knobs trong prod binding/config/routes hoặc Worker graph. T34 chỉ partial scan/auth evidence, không chứng minh toàn bảo mật/native/production benchmark.

## Ảnh UI regression

M2 không xây UI nghiệp vụ. Đã mở/kiểm trực quan7 ảnh từ shell M1 build thật version2.2.0-m2: Web [390](evidence/M2/screenshots/web-390.png)/[768](evidence/M2/screenshots/web-768.png)/[1440](evidence/M2/screenshots/web-1440.png), TV browser [1280](evidence/M2/screenshots/tv-1280.png)/[1920](evidence/M2/screenshots/tv-1920.png), Windows browser [1280](evidence/M2/screenshots/windows-1280.png), [network abort error/retry test](evidence/M2/screenshots/web-offline-test.png).

Nhãn “BẢN KHUNG M1” vẫn đúng cho UI chưa nối backend; không số phòng/video/QR fake. TV1280 là fullPage từ720px viewport, có vertical scroll như M1; không T26 remote/clipping PASS. Test network abort chỉ injected fault. Không chụp QR chứa credentials thật vào evidence. Đây không screenshot native WGT/Electron hoặc T31 hoàn chỉnh.

## Chưa hoàn thành / blockers và tái hiện

- **T07 official playback và UI parts của gate:** cần M4 progress/report/queue service thật và M5–M7 UI/device. Hiện lifecycle predicate/hook được kiểm bằng fixtures; không tự làm milestone đó trong M2. M3 search/cache/quota chưa bắt đầu.
- **Remote CI/Git SHA:** source pack không Git, GitHub đang bị chặn và chưa owner permission push. Khi được phép, commit/push đúng inventory vào repo được chọn, chạy workflow và gắn remote commit/artifact/log; không suy local PASS thành CI green.
- **TV/YouTube/native identity/cloud/Free quotas:** giữ blocker M0/owner defer, xem `spikes/m0/OWNER_UPDATE.md`/`TV_TARGET.md`; khi có TV/mạng/account được phép thì đo actual ready/play/ended/sound/153/WSS và account quotas, không tắt TLS/CSP hoặc nâng plan.
- **M2 operation ngoài test:** cần HTTPS same origin + ba secrets riêng env, runbook owner CLI. HTTP dev default không full room flow; không gọi localhost HTTP create lỗi503 là production compatibility PASS. Không có actual endpoint/credential owner để thực hiện cloud CLI, không yêu cầu gửi secrets qua chat.
- **Credential recovery/rotation:** enroll bearer chỉ trả một lần, mất response cần owner revoke/reissue qua private tooling. Native secure storage và QR key rotation chưa là flow hoàn chỉnh; giữ stable server key cho active rooms. File mode trên Windows chưa phải ACL proof.
- **Product/release:** chưa app karaoke đầy đủ, catalog/provenance/playlist coverage, WGT/NSIS/install/remote/IME, benchmark/production acceptance. Không deploy/push/upgrade/đăng ký/mua dịch vụ.

Tái hiện local: các lệnh ở bảng hoặc [runbook M2](M2_SETUP.md). Cổng8877 bận thì runner từ chối, không dùng/dừng server của owner. `docs/evidence/M2/summary.json` chốt số lượng kết quả/hashes và giới hạn gate lúc bàn giao.

**Dừng sau M2.** Prompt kế tiếp đề xuất: `prompts/03_M3_SMART_SEARCH.md`, chỉ sau owner xem kết quả/giới hạn và yêu cầu riêng tiếp tục. Không tự chuyển khi product gate còn các phần chưa thực hiện.

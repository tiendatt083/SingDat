# M1 — Báo cáo scaffold và contracts

Ngày **08/12/2026, Asia/Saigon**. Chỉ thực hiện `prompts/01_M1_SCAFFOLD.md` theo yêu cầu mới của owner. Đây là quyền làm phần độc lập nền tảng khi M0 physical checks bị chặn; không phải quyền deploy/push/đăng ký hay chuyển M2.

**Kết quả: M1 đã triển khai, kiểm tra cục bộ PASS; gate G1 PARTIAL vì CI GitHub chưa chạy.** Không còn lỗi nghiêm trọng đã quan sát trong scope M1 sau sửa và chạy lại. G0 vẫn BLOCKED cho TV/native player/identity/cloud; chưa có sản phẩm karaoke hoàn chỉnh hoặc bộ cài dùng thật. Dừng sau báo cáo này.

## 1. Đã hoàn thành trong M1

- Monorepo npm workspaces: `apps/tv`, `apps/desktop`, `apps/web`, `apps/worker`; `packages/contracts`, `core`, `host-ui`, `player`, `api-client`, `platform`. TypeScript strict, lint theo ranh giới môi trường, dependencies pinned, lockfile và ignore dữ liệu/secret/build artifacts.
- Zod runtime DTOs cho requests/responses/errors/snapshots/commands/admin/player reports/search/playlist/quota/events. Mã phòng chuỗi6 số giữ leading zero, payload discriminated/strict, không tin role do client gửi. Cấu hình đọc JSON gốc, khóa nguyên defaults V2.2; không đổi TTL, quyền, idle hoặc số slot.
- SQLite DO migrations tách Directory/Room/Search; v1 từ schema tham chiếu, v2 thêm cleanup indexes. Checksum ledger, upgrade giữ dữ liệu, idempotency, rollback DDL+ledger, từ chối drift/downgrade. Không native sqlite driver trong Worker.
- Search storage capability: FTS5 thật trong workerd hiện tại; fallback prefix có index và bound100 khi module thiếu. Test-only fault injection chỉ mô phỏng lỗi thiếu module; truy vấn fallback thực thi trên SQLite DO thật. Lỗi storage khác không bị coi là thiếu FTS. Đây chưa phải smart autocomplete M3.
- Hono Worker/bindings/Static Assets và SPA fallback theo route; `/api/v1/health` trả response thật. API nghiệp vụ/WS chưa làm trả typed503, public test route404; không success stub. Mock provider/MigrationHarness chỉ trong test graph.
- Ba client shell ghi rõ “BẢN KHUNG M1”. Một nút health hoạt động thật, có loading/error/retry và focus/keyboard; không room/QR/video/queue giả. Player và credential store mới là interfaces, chưa giả vờ playback/storage thành công. Electron main/preload source có isolation/sandbox/security flags, chưa launch native.
- Root scripts theo tên trong deployment; CI lint/typecheck/unit/build/integration/e2e/security; runner fixtures, secret scan, versions/setup và ADR. `build:tv` build assets thật; `package:win` báo BLOCKED ở M6; `deploy:staging` mặc định chặn trước mọi deployment.

Quyết định cụ thể: [ADR-0002](ADR-0002-M1-CONTRACTS.md). Cách cài/chạy/tái hiện: [M1_SETUP](M1_SETUP.md). Theo dõi FR và phạm vi chưa triển khai: [09_TRACEABILITY](09_TRACEABILITY.md). Schema/config tham chiếu và seed gốc không sửa; M0 giữ nguyên.

## 2. File tạo/sửa và lý do

Danh sách **từng đường dẫn** và lý do ở [changed-files.json](evidence/M1/changed-files.json). Đây là inventory scope M1, không giả là Git diff: source pack không có `.git`, không tự init/push. Các thư mục build/dependencies/local storage được ignore; source/build SHA256 ở [inventory.json](evidence/M1/inventory.json).

| File hoặc nhóm file | Thay đổi / lý do |
|---|---|
| `package.json`, `package-lock.json`, `.npmrc`, `.node-version` | Root workspaces/scripts, versions/engines/pins, npm ci tái lập; cho chạy install scripts riêng esbuild/workerd |
| `tsconfig.base.json`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`, `types/assets.d.ts` | Strict shared TS; kiểm imports Node/Worker/client, unit runner và SQL module typing |
| `.gitignore`, `.dev.vars.example`, `wrangler.jsonc` | Không commit secret/storage/binary; mẫu secret rỗng; bindings/SQLite migrations/assets, env development/staging/production tách tên |
| `.github/workflows/ci.yml` | Khai báo pipeline tái hiện và lưu evidence; chưa có lần chạy remote |
| `packages/*/package.json`, `packages/*/src/*` | Sáu shared packages: runtime contracts/config, primitives, platform/player interfaces, validated health transport và shell/CSS dùng chung |
| `apps/{tv,desktop,web}/package.json`, `index.html`, `vite.config.ts`, `src/main.tsx` | React/Vite shells; CSP, relative assets cho native scaffold, target69; browser controller không video/admin |
| `apps/desktop/src/electron-main.ts`, `preload.ts` | Main/preload tách renderer, deny popup/navigation/permissions, không privileged IPC hoặc token vào renderer |
| `apps/worker/package.json`, `src/{index,http,env,durable-objects}.ts`, `src/providers/types.ts` | Hono routes/errors/assets/env/ba DO, provider interface; không dev fixture mode trong production |
| `apps/worker/src/storage/*`, `migrations/**` | Versioned SQL theo authority, manifest provenance, migrations transaction và optional FTS/indexed fallback |
| `scripts/{build,vite-shared,dev,local-worker,dev-smoke}.*` | Build thật, serve Worker/assets local, chống chiếm nhầm cổng và chỉ dừng process thuộc runner |
| `scripts/{migrations,integration,e2e,security,inventory,record}.*` | Kiểm provenance/schema/runtime/UI/security; ghi log/exit/time và SHA256 |
| `scripts/{platform-gate,deploy}.mjs` | Không tạo EXE giả hoặc deploy khi chưa được phép; ghi BLOCKED rõ ràng |
| `tests/unit/*`, `tests/integration/worker.ts`, `tests/fixtures/*` | Tests cho untrusted DTO/transport/migrations/FTS/route; fixtures/provider counters gắn nhãn test-only |
| `README.md`, `docs/{M1_SETUP,M1_REPORT,ADR-0002-M1-CONTRACTS,IMPLEMENTATION_STATUS,09_TRACEABILITY}.md` | Setup đúng lệnh hiện có, quyết định kiến trúc, báo cáo kết quả/gate/giới hạn và đường dẫn FR thực |
| `docs/evidence/M1/**` | Commands/logs/JSON/screenshots/SHA256; giữ cả các lượt lỗi trước khi sửa |

## 3. Môi trường và lệnh đã chạy

Windows11 Home x64, Node24.18.0 LTS, npm11.16.0. Versions thực cài trong inventory. Root dùng TypeScript6.0.3 vì peer typescript-eslint8.75.0 yêu cầu `<6.1.0`; spike M0/TS7.0.2 vẫn độc lập. Không `--force`/`--legacy-peer-deps`. Electron package có trong lockfile, **binary chưa có nên chưa launch**. Chrome cài trên máy chỉ dùng kiểm renderer, không giả Tizen69.

Mọi lệnh bên dưới chạy từ root có `package.json`. [commands.jsonl](evidence/M1/commands.jsonl) là bản ghi chính xác executable/arguments/cwd/start–end UTC/exit/log; ngày hiển thị báo cáo dùng Asia/Saigon. Git SHA **N/A**, thay bằng SHA256 source/build. Không có YouTube Data API request thật, cloud deployment hoặc upstream search trong lượt M1.

| Lệnh thực thi | Exit | Log / kết quả |
|---|---|---|
| `npm install --package-lock-only` | 0 | `lockfile.log`, `lockfile-02.log`; lần2 thêm Wrangler devDependency bị thiếu ban đầu |
| `node scripts/migrations.mjs --init` | 0 | `migrations-init.log`; chỉ tạo ban đầu, không ghi đè migration đã có |
| `npm ci --include=optional` | 0 | `npm-ci-01.log`, **`npm-ci-02.log`**; lần2 đủ root deps, audit0 vulnerability tại thời điểm chạy; warning deprecation node-domexception còn ghi log |
| `npm run migrations:check` | 0 | `migrations-final.log`; SQL split và checksums khớp nguồn |
| `npm run lint` | 0 | `lint-final.log` |
| `npm run typecheck` | 0 sau sửa | `typecheck-final.log`; lỗi ban đầu exit2 ở `typecheck-01.log` |
| `npm test` | 0 | `unit-final.log`, `unit-results.json`; 16/16 PASS |
| `npm run build` | 0 | `build-03.log`; ba renderer + Electron main/preload + Worker; build từ dev-smoke cũng đạt |
| `npm run test:integration` | 0 sau sửa runner | `integration-final.log`, `integration-results.json`;10/10 PASS trên workerd/SQLite DO |
| `npm run test:e2e` | 0 sau sửa | `e2e-03.log`, `e2e-results.json`;4 scenarios PASS,7 screenshots |
| `node scripts/dev-smoke.mjs` | 0 | `dev-smoke.log`, `dev-smoke.json`; cùng dev entrypoint, actual health/assets200 |
| `npm run test:security` | 0 | `security-01.log`, `security-final.log`, `security-results.json`; heuristic scan và test/provider dependency isolation |
| `npm run build:tv` | 0 | `build-tv.log`; assets only, không WGT |
| `npm run package:win` | **2 BLOCKED** | `package-win-gate.log`; chưa triển khai NSIS M6, không có installer thành công |
| `npm run deploy:staging` | **2 BLOCKED** | `deploy-staging-gate.log`; chưa owner approval, không chạy Wrangler deploy |
| `npm run inventory` | 0 | `inventory-final.log`, `inventory.json`; source/build hashes và actual versions |

Các log trong bảng nằm dưới `docs/evidence/M1/`. Dòng security-final/inventory-final đối chiếu bản ghi commands khi bàn giao. `npm run dev` là tiến trình dài; smoke test đã chạy đúng `scripts/dev.mjs` của lệnh này rồi kiểm health/assets và tắt process do nó tạo.

**Lỗi đã sửa, không xóa bằng chứng:**

1. Typecheck đầu exit2: `.cts` dùng ESM imports trong verbatimModuleSyntax và join union chưa narrow. Đổi source Electron main sang `.ts`, build CJS rõ ràng; narrow nhánh join trước đọc code. Các lượt typecheck sau exit0.
2. Integration đầu exit1: storage inspection Miniflare chưa bật; sửa **test runner** dùng `unsafeInspectDurableObjects:true`. Production không bật diagnostic. Chạy lại đủ10 checks PASS; dữ liệu v1/v2/rollback không bị mock.
3. E2E đầu exit1 do thiếu Wrangler root dependency; thêm version pinned, cập nhật lockfile và chạy npm ci lại. E2E tiếp theo phát hiện focus về BODY sau nút disabled/loading. Sửa shell khôi phục focus sau phản hồi khi phù hợp, build lại, E2E lần3 PASS. Giữ `e2e-worker-01/02.log` và `e2e-results-02.json`.
4. Build đầu exit0 nhưng Vite cảnh báo native loader do import config không extension; đổi sang `.ts` rõ ràng, build lại không còn cảnh báo đó. Không tính warning cũ thành test failure bị che giấu.

## 4. Test IDs và evidence

| ID | Expected / observed | Kết quả và artifact |
|---|---|---|
| M1-U01 | Defaults nguyên JSON; mã000123; strict command/admin/query/video/report bounds, không actor/role injected | PASS,8 cases; `tests/unit/contracts.test.ts`, `unit-results.json` |
| M1-U02 | Snapshot unique itemId/positions, ≤5 guests/100 waiting; no QR/device extras; events/envelopes đúng tag/payload; mock counter chỉ test | PASS,5 cases; cùng file/unit-results |
| M1-U03 | Health parse thật; HTTP/JSON/schema/network failures không fake success | PASS; `tests/unit/api-client.test.ts` |
| M1-U04 | Native thiếu origin/HTTP remote/credentials/path/query bị từ chối | PASS; cùng file/unit-results |
| M1-U05 | Ticket subprotocol validation, không long-lived credential vào WS URL | PASS parser only; không handshake/auth/WSS proof |
| M1-I01 | Khởi tạo ba production DO, authority/schema không lẫn nhau, migration version2 | PASS local DO; `integration-results.json` |
| M1-I02 | Từng schema upgrade1→2 giữ fixture data, chạy lại không đổi applied_at | PASS local DO |
| M1-I03 | Upgrade lỗi rollback DDL và ledger, giữ version1 | PASS local DO |
| M1-I04 | Checksum/name drift và downgrade bị reject | PASS local DO |
| M1-I05 | FTS5 hiện có thật,150 fixture candidates trả tối đa100; hostile input không SQL injection | PASS local DO; capabilityFailureSimulated=false |
| M1-I06 | Missing module fallback, indexed prefix vẫn SQL thật, prefix80byte hoạt động, bound100 | PASS local DO; **chỉ missing-module exception được mô phỏng**, capabilityFailureSimulated=true |
| M1-I07 | Lỗi storage ngoài missing-module phải fail, không ghi capability thành công | PASS local DO; rollback capability DDL |
| M1-I08 | Deferred API/WS503, public test404, binding test giả không bật provider | PASS; không HTML/mock ACK |
| M1-I09 | Health200/no-store/CSP/referrer; foreignOrigin403 | PASS local Worker |
| M1-I10 | SPA chỉ navigation, missing asset404, JS200 | PASS; integration ASSETS là fixture rõ ràng, không dùng để tuyên bố assets thật |
| M1-E01-web/tv/windows | Assets build thật, không auto room/search/API trước thao tác; zero iframe/pageerror/horizontal overflow; bấm health gọi Worker thật | PASS3 scenarios; `e2e-results.json` và ảnh bên dưới |
| M1-E02 | `/room/*` SPA thật, loading disabled khi giữ request thật, abort mạng test→error→retry thật, keyboardEnter/focus | PASS1 scenario; `e2e-results.json`; abort là synthetic fault injection |

Integration source: `tests/integration/worker.ts`, `scripts/integration.mjs`; runtime Miniflare/workerd pinned, không native SQLite hoặc query-only sqlite thay cho DO. Fixture150 dòng chỉ để đo giới hạn câu query, **không phải catalog hoàn chỉnh**. Không có room TTL/auth/quota/concurrency nghiệp vụ PASS từ các test này; T01–T36 giữ trạng thái product acceptance trong IMPLEMENTATION_STATUS.

## 5. Ảnh và kiểm giao diện

Đã mở và kiểm trực quan cả7 ảnh từ UI build thật: bố cục/text tiếng Việt, màu/focus và nhãn scaffolding. Không vẽ ảnh reference hoặc inject dữ liệu nghiệp vụ để chụp.

- Web: [390](evidence/M1/screenshots/web-390.png), [768](evidence/M1/screenshots/web-768.png), [1440](evidence/M1/screenshots/web-1440.png).
- TV shell trong Chrome: [1280](evidence/M1/screenshots/tv-1280.png), [1920](evidence/M1/screenshots/tv-1920.png).
- Windows renderer trong Chrome: [1280](evidence/M1/screenshots/windows-1280.png).
- [Error/retry khi test ngắt request](evidence/M1/screenshots/web-offline-test.png).

TV1280 dùng fullPage screenshot từ viewport1280×720, shell có cuộn dọc; **không phải T26 clipping/remote PASS** hoặc final TV layout. Native TV/Electron, actual video/audio, IME và toàn bộ screens H/W còn các milestone sau. Health action chạy thật không đồng nghĩa provider/cloud/account khỏe.

## 6. Blockers và bước tái hiện còn lại

| Việc chưa xác minh | Trạng thái / bước tiếp theo khi đủ điều kiện |
|---|---|
| G1 CI green từ xa | **NOT RUN**. Source pack chưa Git, GitHub bị chặn và chưa được phép push. Khi owner cho phép, dùng repository được chọn, commit/push đúng source inventory và chạy `.github/workflows/ci.yml`; kiểm jobs/artifacts/commit thực, sửa nếu runner Linux phát hiện lỗi. Không coi local checks là remote CI PASS. |
| Tizen thật/app identity/WGT/remote | **BLOCKED**, TV owner đang không có. Xem `spikes/m0/TV_TARGET.md`, `OWNER_UPDATE.md` và docs06; ghi model/firmware/engine, SDK/extensions, cert/profile/app ID hợp lệ rồi cài/chạy/test. Không giả registered identity hoặc bỏ yêu cầu signing bằng tuyên bố “cài trực tiếp”. |
| YouTube/GitHub/native Electron | **BLOCKED/owner deferred** vì mạng công ty. Khi mạng cho phép, chạy lại M0 minimal player/native checks, ghi ready/play/ended/blocked/153 thật và sound; không thử vượt chặn hoặc tắt TLS/CSP. M1 không chạy lại những endpoint đã hoãn. |
| Actual cloud/Free quotas/HTTPS/WSS | **OWNER-REPORTED OK / NOT TESTED**. Sau quyền truy cập phù hợp, lấy endpoint/log/dashboard actual quota, không cần gửi key/token trong chat. Deployment vẫn cần approval build cụ thể; không upgrade trả phí. |
| WGT/NSIS, full host/controller/auth/search/queue/realtime | **NOT IMPLEMENTED, ngoài M1**, tương ứng M2–M8. Các root command cho giai đoạn sau ghi rõ BLOCKED, không artifacts rỗng/success giả. |
| Catalog/playlist/quota thực | **CHƯA XÁC MINH**. Giữ sample seed chỉ tham chiếu; M3 cần owner-approved data/provenance và playlists, không tự tuyên bố coverage. |

Tái hiện kiểm local bằng các lệnh mục3 hoặc [setup](M1_SETUP.md); lỗi môi trường cổng8877 bận sẽ từ chối chạy, giải phóng đúng tiến trình của owner rồi thử lại. Không kill service khác. M0 evidence được giữ nguyên, không suy test browser hiện tại thành hardware PASS.

**Gate kết thúc:** G0 BLOCKED; G1 local checks PASS, CI remote pending nên G1 PARTIAL; M2 NOT STARTED. Prompt kế tiếp đề xuất là `prompts/02_M2_ROOM_SECURITY.md` sau khi owner xem kết quả và quyết định tiếp tục phần độc lập nền tảng. Không tự chuyển milestone, không deploy/push/upgrade.

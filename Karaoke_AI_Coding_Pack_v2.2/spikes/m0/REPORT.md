# Kết quả M0 — Karaoke System V2.2

Ngày08/12/2026 (Asia/Saigon), timestamp lệnh UTC trong `evidence/commands.jsonl`. **G0: BLOCKED — chỉ hoàn thành phần spike cục bộ có thể kiểm chứng. M1 chưa bắt đầu.**

Bổ sung sau báo cáo test: owner cung cấp firmware **`T-NKLUABC-2743.0, A2811712/011300, BT-S`**, hiện chưa có TV và hoãn GitHub/YouTube vì mạng công ty chặn; owner báo app/cloud OK. Chi tiết [OWNER_UPDATE](OWNER_UPDATE.md). Đây là thông tin owner cung cấp, không phải test mới; các log/kết quả trước giữ nguyên. Cách cài WGT không tài khoản/chứng chỉ chưa được xác nhận theo quy trình Samsung; G0 vẫn BLOCKED.

**Lượt rà soát M0 mới nhất theo prompt owner gửi lại:** xem [M0_RECHECK.md](M0_RECHECK.md) để biết file đã sửa, lệnh chạy lại/exit code, test IDs và evidence. Log/kết quả cũ được giữ trong `evidence/before-m0-recheck/`; các JSON/ảnh ở đường dẫn canonical hiện phản ánh lần kiểm tra cục bộ mới nhất. Không thử lại provider hoặc hardware mà owner đã hoãn; không chuyển M1.

## Phạm vi và đầu vào

Đã đọc toàn bộ README/AGENTS/MASTER_PROMPT, docs01–09/status, hai contracts, seed README/CSV và prompts00–08 trước code; đã xem toàn bộ14 ảnh V2.2, ghi [UI review](UI_REVIEW.md). Bộ Word là tài liệu người đọc theo README, không thay Markdown/contracts. Repo chỉ là spec pack, không source ứng dụng/tests/package.json trước M0, không `.git`; không xóa/thay code người dùng. Không tạo nhánh/commit giả; SHA256 theo file tại [inventory](evidence/inventory.json).

Owner bổ sung TV **UA55TU8100KXXV**, cho phép chọn SDK và thử YouTube. Model dự kiến2020/Tizen5.5/Chrome69 theo tài liệu Samsung; firmware/engine thực chưa đo. Chọn **Studio6.1 Windows x64 + TV Extension10.0.0 + Certificate Extension>=2.0.73**, [quyết định/nguồn/các bước](TV_TARGET.md). Chưa chạy installer, chưa đăng ký thiết bị/chứng chỉ/app identity. Serial không lưu vào repo.

## Đã hoàn thành và quyết định

- Tạo spike `spikes/m0` độc lập; pinned npm lockfile/TypeScript strict/Hono Worker/SQLite-backed DO/native Hibernation API. Không tạo monorepo ứng dụng hay tính năng M1–M8.
- Ba schema tham chiếu được tách/sinh executable SQL cho ba DO riêng. Test trong Wrangler/workerd thực, không dùng SQLite native trên Node thay runtime Cloudflare. Fixture ghi rõ, xóa sau FTS check; không sử dụng seed như catalog production.
- Trang official IFrame tối thiểu, handlers ready/state/error153/autoplay blocked, play/pause/visibility, log/keyboard/export và same-origin WS probe; nút player disabled có lý do khi chưa đủ config. Không giả player, không dùng wireframe làm background. Build target Chrome69 theo model-year; không tuyên bố chạy được trên TV thật.
- Electron sandbox harness có Node off/contextIsolation/webSecurity, deny popup/navigation/permission, không preload bridge. Binary download lỗi nên **chưa chạy**; không có screenshot Electron.
- [ADR](ADR-0001-host-surface.md) giữ cả local package và HTTPS candidate, quyết định surface production **PENDING**, native Referer/app identity phải kiểm thực. Không tự chọn tên miền/appID để giả identity; không coi appId NSIS/AUMID tự đủ Windows package identity.
- [Kế hoạch M0–M8](PLAN.md), [traceability thực](../../docs/09_TRACEABILITY.md), [status](../../docs/IMPLEMENTATION_STATUS.md), [matrix](COMPATIBILITY_MATRIX.md), runbook và source references đầy đủ.

## Kết quả kiểm chứng

Chi tiết test ID/kết quả/log ở [ma trận](COMPATIBILITY_MATRIX.md) và [lệnh/exit code](evidence/commands.jsonl).

| Lệnh thực, cwd `spikes/m0` | Exit | Kết quả / evidence |
|---|---:|---|
| `npm ci --include=optional` | 0 | `evidence/npm-ci-02.log`, audit0 vulnerability tại lần chạy; không khẳng định hết mọi rủi ro dependency |
| `npm run check:scripts` | 0 | Syntax11 Node scripts, `evidence/scripts-check.log` |
| `npm run typecheck` | 0 | `evidence/typecheck-final-02.log` |
| `npm run build` | 0 | `evidence/build-final.log`; build mới targetChrome69 còn được chạy trong browser/youtube commands |
| `npm run test:integration` | 0 | `evidence/integration-02.log`, `integration-results.json`; 7 subtests PASS local |
| `npm run test:hibernation` | 0 | `evidence/hibernation-03.log`, `hibernation-results.json`; forced local eviction, cùng socket/instance mới |
| `npm run test:browser` | 0 | `evidence/browser-target69.log`, `browser-results.json`; 5 subtests PASS trên Chrome hiện hành, buildtarget69 không thay hardware |
| `npm run test:security` | 0 | `evidence/security-results.json`; chỉ phạm vi heuristic đã ghi |
| `node node_modules/electron/install.js` | 1 | `evidence/electron-binary.log`; tải binary chính thức thất bại |
| `npm run test:electron` | 2 | `evidence/electron-test-02.log`, `electron-results.json`; BLOCKED thiếu binary, không PASS |
| `npm run test:youtube` | 2 | `evidence/youtube-02.log`, `youtube-results.json`; BLOCKED môi trường, không có ready/play/sound |
| `node scripts/network.mjs` | 2 | `evidence/network.log`, `network.json`; npm/Tizen HEAD200, GitHub/YouTubeECONNRESET, TLS giữ bật |
| `powershell -NoProfile -File scripts/environment.ps1` | 0 | `evidence/environment.json`; không đọc giá trị credentials |

Root `npm ci/lint/unit/integration/e2e/build`, CI monorepo và tests business chưa có vì thuộc M1 trở đi; không ghi PASS cho lệnh chưa chạy. M0 dùng typecheck, syntax check, DO integration, actual browser tests/build và heuristic scan phù hợp spike. Không có test thiết bị thật/installer/real quota.

Các ảnh baseline render thực: [390px](evidence/m0-browser-390.png), [1280px](evidence/m0-browser-1280.png), [1920px](evidence/m0-browser-1920.png). Đã mở kiểm tra chữ/focus/no overflow/blocked state. [YouTube attempt](evidence/m0-youtube-attempt.png) là lỗi mạng thực, không playback screenshot.

## Lỗi đã gặp và xử lý

1. Recorder PowerShell ban đầu coi npm warning ở stderr là terminating error (`npm install --package-lock-only`, exit1 của wrapper; `evidence/lockfile.log`). Sửa ghi stderr và bảo toàn exit code native; các lệnh về sau có timestamp/exit/log machine-readable. Không coi lần này là test PASS.
2. `npm ci` đầu tiên exit0 nhưng optional binary TypeScriptwin32 thiếu, typecheckexit1 (`typecheck-01.log`). Chốt allowScripts đúng phiên bản esbuild/workerd và chạy `npm ci --include=optional`; typecheck đã PASS, không đổi compiler/tech stack để né lỗi.
3. Integration đầu tiên fail: `sqlite_version()` bị workerd authorizer cấm, và schemaSearch kết thúc bằng comment-only statement. Sửa capability reporting và strip whole-line comments **ở bản SQL sinh**, không sửa schema gốc; log lỗi cũ tại `wrangler-integration-01.log`/`integration-results-01.json`. Rerun7 subtests PASS, kiểm cả restart.
4. Hibernation initial config dùng API Miniflare cũ, bị constructor validation reject (`hibernation-01/02.log`). Miniflare5 dùng config mới; sửa dùng `convertV4MiniflareOptions` đúng như Wrangler pinned, không hạ runtime. Lần03 đo được reconstruction/attachment thật.
5. Browser focus bị mất sau khi button disabled đang chờ WS (`browser-01.log`). Restore focus khi body đang active sau close; test02 và target69 PASS. Không bỏ assertion focus.
6. GitHub/YouTube kết nối reset trong môi trường thực thi. Có test HEAD và browser requestfailed. Giữ TLS/CSP/auth; không thay mock, không mirror không rõ nguồn. Đây là blocker môi trường, chưa chứng minh Electron/player không tương thích.

## Chưa hoàn thành và hướng gỡ blocker

| Blocker | Bằng chứng / bước kế tiếp |
|---|---|
| Chưa có TV/SDK/app identity/chứng chỉ/remote để kiểm | Model và firmware owner báo đã biết; chờ có TV để đối chiếu firmware/UA, cài SDK đã chọn, cấu hình Developer Mode/certificate riêng. Runbook không yêu cầu gửi secret, không tự đăng ký thiết bị. Sau đó ký/cài minimal WGT và thử thật. |
| Electron binary GitHub tải thất bại | Trên môi trường truy cập được GitHub, chạy lại official installer có checksum rồi `test:electron`. Cần installed identity review riêng trước NSIS release; không thay bằng browser PASS. |
| YouTube official API script reset | Đã thử video mẫu chính thứcM7lc1UVf-VE theo quyền owner cho thử. Có request Referer origin localhost nhưng chưa tới embed/ready. Chạy lại trên mạng cho phép YouTube; log153/blocked nếu thực xảy ra, xác minh hình/tiếng/natural ended trên thiết bị. YouTube appTV chạy được không phải bằng chứng WGT/IFrame. |
| Hosted HTTPS/WSS chưa có | Cần owner cấp quyền staging/URL khi muốn kiểm cloud; spike local không đưa lên public. Tách tài nguyên staging/auth và quan sát TLS/CORS/WSS actual. |
| Actual Free account/YouTube quota/corpus chưa có | Tài liệu public đã đối chiếu, dashboard chưa xác nhận. Không gọi Data API, không dùng quota thật; seed6 dòng/playlist rỗng vẫn giữ đúng bản chất mẫu. |

Không phát hiện lỗi code nghiêm trọng còn mở trong các test local đã PASS; các gate player/native/platform chưa giải quyết là lý do G0 vẫn BLOCKED. Không deploy, push, đăng ký dịch vụ/thiết bị, nâng plan hay mua dịch vụ. Không có WGT/EXE bàn giao hoặc product-ready claim.

## File thay đổi và bàn giao

| File / nhóm | Lý do |
|---|---|
| `.gitignore` (mới) | Bỏ qua dependencies/build/state, local config/secret và certificate/private keys |
| `docs/IMPLEMENTATION_STATUS.md` (sửa) | M0 partial/BLOCKED, test evidence và điều kiện dừng; M1–M8 NOT STARTED |
| `docs/09_TRACEABILITY.md` (bổ sung) | FR→artifact thực M0/API/screen/test IDs; chưa có product module |
| `spikes/m0/package*.json`, tsconfig, wrangler config, config example | Spike pinned, strict, local-only và tách3SQLiteDO |
| `spikes/m0/src/*`, `public/*`, `generated/*.sql` | IFrame/Electron/Worker diagnostic và SQL sinh từ schema gốc |
| `spikes/m0/scripts/*` | Build, command recorder, integration/restart, forced hibernation, browser/Electron/live YouTube, security/env/network/inventory |
| `spikes/m0/*.md` | Report/matrix/ADR/SDK/UI review/plan/runbook/sources |
| `spikes/m0/evidence/*` | Exact command records, logs thất bại/đã sửa, structured results, ảnh thật, SHA256 manifest |

`config.local.json` là cấu hình thử được ignore, không phải secret hay release config. `dist`, `.state`, `node_modules`, `.wrangler` là artifacts local được ignore. Danh sách file/source hashes trong inventory.

**Dừng sau M0.** Prompt kế tiếp khi owner yêu cầu và đủ điều kiện là `prompts/01_M1_SCAFFOLD.md`. Nếu physical/cloud checks vẫn BLOCKED, `MASTER_PROMPT.md` phầnC và `docs/06_DEPLOYMENT.md` phần2 yêu cầu owner chấp thuận rõ tiếp tục phần độc lập nền tảng; việc cung cấp model/chọn SDK chưa phải phê duyệt M1.

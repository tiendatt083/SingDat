# M6 — Windows installer: báo cáo bàn giao

Cập nhật09/12/2026 Asia/Saigon. Chỉ thực hiện [prompt M6](../prompts/06_M6_WINDOWS_EXE.md); không chuyển M7. **M6 PARTIAL / BLOCKED, chưa đạt T29/T30/T36 toàn phần. Không có installer EXE hoặc SHA256 installer.**

## Kết quả và giới hạn chính

Đã thay desktop scaffold bằng host Windows dùng `host-ui/core` thật, có setup HTTPS/enrollment, Home/create/continue, QR thật/code, search/suggestions/filter/playlist, queue/player controls, thiết bị/lock/revoke/close/new, settings/help/privacy/offline/terminal. UI dùng API/broker và RoomDO authoritative; không có nút khai báo thành công giả. Renderer đóng gói local, không phụ thuộc server localhost/Web Controller hoặc UI remote. Main/preload, encrypted vault, giới hạn IPC/HTTP, exact native WS ticket origin và electron-builder NSIS x64 đã triển khai. Mouse/keyboard/shared focus/fullscreen code có, native behavior chưa chạy.

**Hai blocker riêng:** official Electron `install.js` thất bại `fetch failed`, không có `electron.exe` để chạy/đóng gói. Ngoài ra official adapter hiện fail closed với local `karaoke://desktop` vì chưa có chiến lược native identity/referrer được kiểm chứng từ M0. Chỉ bổ sung YouTube key/Cloudflare sau này **không đủ** làm native playback chạy. Không spoof HTTPS/Referer, đổi MSIX hoặc remote-only để tuyên bố xong. Chi tiết ở [ADR-0007](ADR-0007-M6-WINDOWS.md).

Đã đọc quy tắc/master, docs01–09/deployment/acceptance, trạng thái M5 và M0 identity ADR, contracts/config/schema, seed, prompt M6 và UI H09 cùng shared host screens; reference-original chỉ style. Không thay docs01–08, SQL schema/migrations, seed, prompts, config defaults, cache TTL, idle60m, quyền Web/host hoặc kiến trúc Hono/SQLite DO/native WS. Không dùng dữ liệu fixture làm catalog thật. Owner hoãn YouTube/Cloudflare; TV chưa có. Không deploy/push/dispatch/upgrade/đăng ký dịch vụ.

## Environment, versions và changes

[Preflight](evidence/M6/desktop-preflight.json): Windows11 Home Single Language10.0.26300 x64, có Node; không có Electron binary hoặc installer. Không có clean VM được kiểm chứng; WindowsSandbox không tìm thấy trên PATH. Node24.18.0 LTS, npm11.16.0, Electron45.6.1; thêm electron-builder26.18.0 và override tar8.0.2. Lockfile cài lại thành công, external pins còn lại so baseline trong [inventory](evidence/M6/inventory.json). Pack nguồn không có Git commit, `gitSHA:null`; source/build/evidence dùng SHA256 thay vì bịa commit.

Danh sách **61 file tạo/sửa (23 mới,38 sửa), before/after SHA256 và lý do**: [changed-files.json](evidence/M6/changed-files.json). So với [baseline M5 được giữ nguyên](evidence/M6/baseline-M5-inventory.json). Tổng225 source files và18 build artifacts;75 source files thuộc scope bảo vệ và50 M5 evidence records được đối chiếu không đổi. Nhóm chính:

| File/nhóm | Thay đổi và lý do |
|---|---|
| `apps/desktop/src/electron-main.ts`, `preload.ts`, `local-assets.ts` | Secure local protocol/window/main-frame IPC, service config, narrow bridge, deny navigation/popup/permissions/download, OS fullscreen/exit |
| `apps/desktop/src/broker.ts`, `vault.ts` | Main-only bearer, safeStorage encrypted origin-bound credential, runtime DTO/path/method/size/timeout/redirect guards |
| `apps/desktop/src/main.tsx`, `package.json`, `resources/icon.ico` | Real shared host UI launcher/setup, Windows workspace dependencies/original icon, no fake browser credential fallback |
| `packages/contracts/src/desktop.ts`, `index.ts`; `packages/platform/src/desktop.ts`, `index.ts`, `package.json` | Typed/runtime IPC contract, exact origin, native-host fetch/fullscreen/lifecycle adapter; TV credential path giữ nguyên |
| `packages/api-client/src/host.ts`, `room.ts` | Explicit injected native transport thay renderer bearer; server auth vẫn bắt buộc, cookie Web không đổi |
| `packages/host-ui/src/tv.tsx`, `desktop.css`, `playback.tsx`, `package.json` | Shared complete Windows/TV screens, outside-frame window/fullscreen layout, Windows help/mouse copy, visible identity failure reported, no fake153 observation |
| `apps/worker/src/index.ts` | Host-authenticated native-origin one-time WS ticket/upgrade; không nới HTTP CORS/guest cookie hoặc quyền admin |
| `electron-builder.json`, `scripts/package-win.mjs`, `platform-gate.mjs`, `desktop-icon.mjs`, `build.mjs` | Real NSIS invocation, appID/x64/asInvoker, fail-closed binary preflight, artifact hash only after actual build, local assets/preload/main metadata |
| `scripts/desktop-{e2e,integration,native,package-test,preflight,audit}.*`, `m6-test-runtime.mjs`, `tests/unit/desktop.test.ts` | Test production broker/UI/DO với fixtures cách ly, packaging/native blockers/audit evidence; không runtime fixture fallback |
| `.github/workflows/{ci,windows}.yml`, root package/lock/core version | M6 outputs, manual Windows build runner, pinned builder/tar, package/native test scripts; workflows chưa chạy remote |
| Regression runners, record/inventory/security/vitest | Giữ assertions M1–M5, output mới M6; shell Desktop cũ thay full host suite; scan native bundles/IPC và actual153 selector đúng copy |
| README/status/traceability,4 tài liệu M6 | Trạng thái thực, reproduction/ADR/compatibility/mandatory report; không sửa báo cáo hay evidence lịch sử M0–M5 |

## Commands và exit code thực tế

[commands.jsonl](evidence/M6/commands.jsonl) ghi đầy đủ executable/arguments/cwd/start-finishUTC/exit/log/gitSHA, gồm lần FAIL và rerun. Runner PowerShell có thể trả outer exit1 khi child2; **ledger giữ child exit2**. Bảng dưới là commands chọn làm bằng chứng cuối; không phải danh sách “dự kiến chạy”.

| Command | Exit đã ghi | Evidence label/log |
|---|---:|---|
| `node node_modules/electron/install.js` |1 | `electron-binary`: official fetch failed, runtime vẫn không có |
| `npm install --save-dev --save-exact electron-builder@26.18.0 --ignore-scripts` |0 | `install-builder`; tải package builder, không đồng nghĩa tải runtime |
| `npm install --package-lock-only --ignore-scripts` |0 | `lockfile`; tar override/security fix riêng ở `tar-security-fix` |
| `npm ci --include=optional --offline` |0 | `npm-ci`;493 packages, postinstall Electron không được auto-approve |
| `node scripts/desktop-icon.mjs` |0 | `desktop-icon` |
| `powershell -NoProfile -File scripts/desktop-preflight.ps1` |0 | `preflight`; script chạy thành công, native unavailable không thành PASS |
| `npm run migrations:check` |0 | `migrations-final` |
| `npm run lint`, `npm run typecheck`, `npm test` |0 từng lệnh | `lint-sealed`, `typecheck-sealed`, `unit-sealed` |
| `npm run build` |0 | `build-sealed`; JS/CSS/CJS/Worker assets, không EXE |
| `npm run test:integration` |0 | `integration-final`;94 scenarios, product server unchanged sau lần này |
| `npm run test:e2e` |0 | `e2e-sealed`;19 scenarios trên built assets cuối |
| `node scripts/desktop-package-test.mjs`, `node scripts/tv-package-test.mjs` |0 từng lệnh | `package-source-sealed`, `tv-package-final`; source/config only |
| `node scripts/desktop-native.mjs` |2 | `desktop-native-blocked`; no binary/no native screenshot |
| `npm run package:win` |2 | `package-blocked`; actual packager preflight, no NSIS artifact/hash |
| `node scripts/desktop-audit.mjs` |0 wrapper, audit-all1/runtime0 | `dependency-audit`; wrapper PARTIAL,11 moderate còn tồn tại |
| `node scripts/dev-smoke.mjs` |0 | `dev-smoke-final`; actual owned Worker health/assets200 và shutdown |
| `npm run test:security` |0 | `security-sealed`; heuristic/source scope, không native/audit release PASS |
| `npm run inventory` |0 | `inventory-sealed`; source/product SHA256 |
| `node docs/evidence/M6/finalize.mjs` |0 | `evidence-sealed`; assertions/hashes/links/protected-history/port-free summary |

Các lỗi đã sửa và kiểm lại: typecheck credentials optional, overload Electron fullscreen event, fixture crypto callback types; lint empty branch/unsafe finally; browser Windows headings/fullscreen label bị Unicode PowerShell pipe làm `?`, được sửa UTF-8; fullscreen controls/nav phải nằm trong1080; M4-E03 selector cũ sau copy lỗi identity được cập nhật mà giữ assertions actual153/no-drain/retry. Native asset CSP được rà soát bổ sung đúng official YouTube scripts, không relax unsafe/wildcard. Rerun unit/lint/typecheck/build và19 e2e cuối đều exit0. Lưu cả các failure log/ảnh, không xóa lịch sử hoặc bỏ case để pass.

## Tests, IDs và evidence

| Test IDs | Kết quả | Bằng chứng/phạm vi |
|---|---|---|
| M6-U01–08 +51 regressions |59 PASS | [unit-results](evidence/M6/unit-results.json); main auth/no renderer token, enrollmentWindows, native ticket/idempotency, bounded response/cancel, vault crypto injection/origin/restart, assets/CSP/traversal/sender, explicit transport và local identity fail before network |
| M6-I01–05 +89 regressions |94 PASS | [desktop5](evidence/M6/desktop-integration-results.json), [schema13](evidence/M6/scaffold-regression-results.json), [room28](evidence/M6/room-integration-results.json), [search26](evidence/M6/search-integration-results.json), [playback22](evidence/M6/playback-integration-results.json); actual local SQLite DO, FTS/fallback/migrations, transaction/state/auth, fixture upstream/fake clock |
| M6-E01–06 |6 PASS browser | [desktop-e2e](evidence/M6/desktop-e2e-results.json); HTTPS service/real production broker+DO, explicit create/QR/reload,0 search while typing/render10/filter, mouse/play/layout/hidden pause, admin/terminal, offline disable/reconnect/no replay |
| M1 Web2 +M4 player4 +M5 TV7 |13 PASS browser | [Web2](evidence/M6/e2e-results.json), [player4](evidence/M6/playback-e2e-results.json), [TV7](evidence/M6/tv-e2e-results.json); tổng19, Web còn scaffold, không T31 full controller |
| M6-P01–05 +M5-P01–05 |10 PASS source/config | [Windows5](evidence/M6/desktop-package-tests.json), [TV5](evidence/M6/package-tests.json); builder schema/appID/x64/icon/bundle/preload/flags, **không NSIS/WGT/native PASS** |
| T30 mock/local |PASS phần integration | Hai actual local DO rooms platformWindows/TV, cross403/no queue leak/shared cache+quota; fixture counts1 search/1 videos, actual calls0 |
| T29/T30 physical/T36Windows |BLOCKED | [installer](evidence/M6/installer.json), [native](evidence/M6/desktop-native-results.json), [matrix](M6_COMPATIBILITY.md); chưa install/no-Node/video/OS fullscreen/restart/update/uninstall/TV simultaneous |
| T33/T34 |PARTIAL | [secret/source scan](evidence/M6/security-results.json) PASS trong scope; [dependency audit](evidence/M6/dependency-audit-summary.json) PARTIAL11 moderate; native and actual policy validation missing |

Vault unit dùng crypto fixture được inject để kiểm encrypted-file boundary/restore; **không phải Windows DPAPI test**. Desktop e2e dùng browser bridge và memory vault, official adapter dưới script/player fixture, transport WS bridge vào local DO; không Electron runtime, real media, real network WSS hoặc screenshot native. Không actual YouTube Data API/video/audio, cloud account/quota benchmark hoặc actual TV test. G0/G4 vẫn BLOCKED.

## Screenshots và evidence integrity

52 ảnh kết quả cuối:15 Windows browser,29 TV regression720/1080,4 player và4 Web shell; ảnh `*-failure.png` giữ lại riêng, không đếm vào52. Danh sách/hash ở [evidence-manifest](evidence/M6/evidence-manifest.json), product/source hash ở [inventory](evidence/M6/inventory.json). Ảnh fixture có nhãn rõ, QR là QR thật từ room local test, dữ liệu/video là synthetic test-only. Không có native screenshot.

Ảnh Windows đại diện: [setup](evidence/M6/screenshots/windows-service-1280.png), [Home](evidence/M6/screenshots/windows-home-1280.png), [room/QR](evidence/M6/screenshots/windows-room-1280.png), [results1000](evidence/M6/screenshots/windows-results-1000.png), [window player](evidence/M6/screenshots/windows-player-window-fixture.png), [fullscreen layout](evidence/M6/screenshots/windows-player-fullscreen-layout-fixture.png), [terminal](evidence/M6/screenshots/windows-terminal-1280.png). Đã mở xem các ảnh đại diện trên; assertions layout/scroll/sidebar/controls riêng trong browser tests. Không nhận toàn bộ ảnh đã review thủ công hoặc đã phát video thật.

## Blockers, tái hiện và bước tiếp theo

1. Thiếu Electron binary: chạy official install command trên mạng cho phép; sau đó build/native smoke/NSIS và hash. Không retry mirror/TLS bypass. NSIS có thể cần build-tools downloads tiếp; ghi lỗi thật nếu xảy ra.
2. Native identity/referrer: M6-U08 tái hiện fail-closed; quay lại M0 kiểm chính thức với identity Windows hợp lệ, không dùng AUMID làm proof package identity. Adding keys alone không đóng blocker. Chỉ thay surface sau ADR/review và real test.
3. Clean Windows không Node/installer/update/uninstall, actual video/QR/keyboard/fullscreen/DPAPI và TV/EXE simultaneously đều thiếu máy/artifact/cloud được phép; owner protocol chi tiết ở [M6_SETUP](M6_SETUP.md). Không gỡ Node hoặc sửa PATH của máy build để giả nghiệm thu.
4.11 moderate dev/build advisories cần review; high tar đã sửa, runtime audit0 không loại rủi ro packaged dev tools. Unsigned/SmartScreen chưa quan sát trên installer; không disable bảo vệ hoặc mua signing service.
5. Owner tự thêm YouTube/Cloudflare sau; corpus/playlist coverage/Free account/physical TV vẫn pending từ milestone trước. Không tự deploy/push hay dùng key thật để “kiểm chứng nhanh”.

[Summary](evidence/M6/summary.json) và [IMPLEMENTATION_STATUS](IMPLEMENTATION_STATUS.md) là kết quả bàn giao; gate M6 PARTIAL/BLOCKED, không release-ready. Prompt kế tiếp đề xuất: [07_M7_WEB_CONTROLLER.md](../prompts/07_M7_WEB_CONTROLLER.md), chỉ khi owner yêu cầu riêng và chấp nhận các blocker; **chưa triển khai M7**.

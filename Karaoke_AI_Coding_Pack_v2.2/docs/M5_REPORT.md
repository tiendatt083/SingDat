# M5 — Samsung TV app: báo cáo và gate

08/12/2026, Asia/Saigon. Chỉ thực hiện `prompts/05_M5_TV_APP.md`. **Gate M5 PARTIAL / BLOCKED physical/native.** TV UI H00–H08 và kết nối nghiệp vụ local đã triển khai; không có signed WGT, chưa kiểm TV thật, chưa actual YouTube/sound/cloud/laptop-off. Không tuyên bố sản phẩm dùng hoàn chỉnh hoặc native tương thích.

Owner đã cho tiếp tục phần độc lập nền tảng, hoãn TV/YouTube/Cloudflare. Giữ TV UA55TU8100KXXV, firmware T-NKLUABC-2743.0, A2811712/011300, BT-S là owner-reported; target M0 Tizen5.5/Chromium69 là theo tài liệu, chưa đo UA. Preflight Windows11 hiện không có CLI/sdb trên PATH, không thấy SDK vị trí chuẩn và chưa có profile signing được cấu hình. Không quét private certificate store. Xem [preflight](evidence/M5/tv-preflight.json).

Đã đọc lại rules/master, docs01–09, trạng thái M4, contracts/config/reference/seed, M0 surface decision và UI H01–H08; giữ reference-original ở vai trò phong cách. Không đổi stack, schema/migrations, phân quyền, cache20d/15m/30m, room60m hoặc giới hạn5/100. Không tạo dataset giả trong production, không thêm provider/test routes vào app.

Phần thực hiện gồm setup/enrollment và host token mã hóa; Home explicit create/continue; QR/code/URL thật; waiting/search/IME/bàn phím fallback/suggestions/cancel; render10 trong50, local filter/paging, playlist chọn riêng, quota warnings/confirmation; queue/add/remove/move/priority/playNow confirm/pause/resume/skip; devices/lock/unlock warning/revoke/revokeAll/close/new; offline/terminal/retry/privacy/help. Một official IFrame, ticker/room và điều khiển nằm ngoài, pause khi ẩn; reconnect dùng snapshot, không replay mutation. Source metadata được server xác minh, ACK không là phát thật.

Quyết định và rủi ro: [ADR-0006](ADR-0006-M5-TV.md). Storage AES-GCM IndexedDB/non-extractable key là theo origin, không hardware keystore/chống XSS cùng origin. File/opaque/native surface vẫn fail closed; không nới CORS/Origin, không giả Referer. Cung cấp manifest/icon/scripts cho **local-packaged candidate**, không tự chuyển WGT sang hosted. Samsung có giới hạn hosted/external script/Tizen API theo nguồn official trong ADR. Đây là blocker native cần M0/device review, không giải quyết chỉ bằng thêm YouTube key.

Danh sách file thay đổi từng path, SHA256 trước/sau và **lý do từng file** tại [changed-files.json](evidence/M5/changed-files.json). So sánh với inventory cuối M4, không phải Git diff (source pack không có Git commit). Không xóa file nguồn cũ. Các nhóm file chính:

| File | Lý do |
|---|---|
| `apps/tv/src/main.tsx`, `apps/tv/index.html`, `apps/tv/src/polyfills.ts` | Launcher TV thực, initialize platform, polyfills trước dependencies, title |
| `packages/host-ui/src/tv.tsx`, `tv.css`, `packages/host-ui/package.json` | Toàn bộ H00–H08, state/errors/focus/QR/search/control/admin, safe dark TV layout; declare qrcode workspace dependency có sẵn |
| `packages/host-ui/src/playback.tsx` | Đọc visibility mới nhất nếu player init xong sau khi đổi màn hình |
| `packages/api-client/src/host.ts`, `index.ts` | Typed validated host API facade, bounded stream/timeouts, export cho TV |
| `packages/platform/src/tv.ts`, `packages/platform/package.json` | Credential encryption/visibility và remote focus/IME/back adapter |
| `apps/worker/src/index.ts`, `scripts/vite-shared.ts` | CSP cho QR data URL và official thumbnails ở host surfaces, giữ strict script/origin/iframe policy |
| `apps/tv/tizen/config.xml.template`, `package.example.json`, `icon.png` | Tizen5.5 least privilege manifest, null owner identity config, original512pxPNG |
| `scripts/prepare-tv.mjs`, `package-tv.ps1`, `tv-package-config.mjs`, `tv-preflight.ps1`, `tv-icon.mjs`, `tv-package-test.mjs` | Validate/configure/package candidate với input thật; refuse missing SDK/profile; preflight/icon/source checks; không cài TV |
| `tests/unit/tv.test.ts`, `tests/fixtures/tv-player.mjs`, `scripts/tv-e2e.mjs` | Unit API boundary và UI→local DO integration; synthetic media/catalog isolated test-only |
| `package.json`, `package-lock.json`, `packages/core/src/index.ts` | Version2.2.0-m5/scripts/workspace edges; không nâng dependency ngoài |
| `.github/workflows/ci.yml`, `vitest.config.ts`, `scripts/record.ps1`, `inventory.mjs`, `security.mjs` | Thu evidence M5, thêm TV cases/package checks/scan; remote CI chưa chạy |
| `scripts/{build,dev-smoke,e2e,local-worker,playback-e2e,playback-integration,room-integration,scaffold-integration,search-integration}.mjs` | Build/status/readiness version hiện tại và output evidence sang M5; giữ assertions hồi quy, thay TV scaffold case bằng7 full TV cases |
| `types/assets.d.ts` | Hợp đồng TypeScript tối thiểu cho qrcode browser API đang dùng |
| `README.md`, `docs/IMPLEMENTATION_STATUS.md`, `09_TRACEABILITY.md`, `M5_*.md`, `ADR-0006-M5-TV.md` | Trạng thái, traceability, gates, nguồn official, protocol owner/commands/limitations |

Đã chạy kiểm chứng sau sửa lỗi, số liệu và hashes đối chiếu bằng [summary](evidence/M5/summary.json), [inventory](evidence/M5/inventory.json), [evidence manifest](evidence/M5/evidence-manifest.json). Environment Windows x64/Node24.18.0/npm11.16.0 và dependency versions đầy đủ trong inventory; Chrome158.0.8127.108, **không phải Chromium69/Tizen runtime**.

| Test / acceptance ID | Kết quả và bằng chứng |
|---|---|
| M5-U01–05 + regressions | **51 unit PASS**; [unit-results](evidence/M5/unit-results.json): anonymous enrollment, proper fetch receiver, host auth/path validation, typed errors/false success/1MiB bound, suggest isolation/search idempotency keys |
| M1-I01–10/upgrade cases | **13 schema/DO PASS**; [schema](evidence/M5/scaffold-regression-results.json), real local SQLite/FTS5/fallback/upgrade, strict health/current version/SPA security |
| M2 T01–10/T24–25 | **28 PASS**; [room](evidence/M5/room-integration-results.json), auth/concurrency/lifecycle/QR/close/revoke/hibernation |
| M3 T11–19/T35 local | **26 PASS**; [search](evidence/M5/search-integration-results.json), hardTTL/cache/quota/fallback/counters; no actual API |
| M4 T07/T20–25 | **22 PASS**; [playback DO](evidence/M5/playback-integration-results.json); progress fake61m, skip+ENDED atomic, no actual media |
| M5-E01 / T01–04/T36 partial | QR encode/decode→join local DO, leading0, Home no auto create/search, storage/reload active-room, removed legacy globals restored |
| M5-E02 / T11/T13/T14/T26 partial | IME no premature request, debounce/cancel/sequence, suggestions≤8/typing0 upstream,50→10 render, filter/page0 upstream, safe paging720p, modal trap/cancel/restore |
| M5-E03 / T20–23/T26 partial | Canonical queue controls/playNow confirm, trusted browser OK, one official adapter/IFrame across navigation, hidden pause, outside controls/ticker,720/1080 rect checks |
| M5-E04 / T08–10/T32 | Devices localDO/revoke locks/unlock warning/close with open socket, quota/privacy/help, terminal clears/no auto join |
| M5-E05 / T17/T32 | Selected playlist on-demand0 search; visible network error then explicit retry |
| M5-E06 / T26/T36 partial | Direction/Enter/Back/IME Done/fallback keyboard, close→new uses new QR/room; giữ background join-info cũ tới sau khi phòng mới mở, actual410 cũ không làm terminal phòng mới |
| M5-E07 / T23–25/T32 |153 visible/no drain, offline commands disabled, ticket/snapshot reconnect, no stale mutation replay |
| Browser tổng | **14 PASS** =7 [TV](evidence/M5/tv-e2e-results.json) +4 [M4 player](evidence/M5/playback-e2e-results.json) +3 [Web/Desktop shell](evidence/M5/e2e-results.json). Các script/embed/upstream/clock/WS bridge là test-only, không audio/video/TLS proof |
| M5-P01–05 / T34 partial | **5 package source checks PASS**; [package-tests](evidence/M5/package-tests.json), reject absent/unsafe origin/ID, template least privilege,512pxPNG, polyfill order/no fixture marker in bundle; SDK validation/signing chưa chạy |
| T33/T34 local | [security](evidence/M5/security-results.json): repository heuristic+production graph/CSP/player/manifest/storage, không native/store certification |
| T26/T27/T28/T36 physical | **BLOCKED**, không physical remote/IME/scan, signed install, actual sound/video, laptop-off, reboot/update; [matrix](M5_COMPATIBILITY.md), [owner protocol](M5_SETUP.md) |

Ảnh UI thực của components trong browser, metadata/player có nhãn TEST ONLY. H00–H08 ở cả1280×720 và1920×1080, lỗi153 riêng1280; toàn bộ final paths/hashes trong evidence manifest. Ví dụ [Home](evidence/M5/screenshots/H01-home-1280.png), [QR](evidence/M5/screenshots/H02-room-1280.png), [Search](evidence/M5/screenshots/H04-search-1280.png), [Results720](evidence/M5/screenshots/H05-results-1280.png), [Results1080](evidence/M5/screenshots/H05-results-1920.png), [player fixture](evidence/M5/screenshots/H06-player-fixture-1280.png), [queue](evidence/M5/screenshots/H07-queue-1920.png), [devices](evidence/M5/screenshots/H07-devices-1280.png), [privacy](evidence/M5/screenshots/H08-privacy-1280.png), [terminal](evidence/M5/screenshots/H08-terminal-1280.png). Đã mở kiểm tra ảnh đại diện các màn hình/resolutions; danh sách dài được cuộn khi focus. Player không dùng screenshot làm nền.

Commands đã chạy đều có executable/arguments/cwd/start/end UTC/exit code/log tại [commands.jsonl](evidence/M5/commands.jsonl); các log cũ thất bại giữ lại, không xóa để báo PASS. Các lệnh chính:

| Command | Exit thực / diễn giải |
|---|---|
| `npm install --package-lock-only --offline --ignore-scripts` |0; workspace declarations/version, không nâng dependency |
| `npm ci --include=optional --offline` |0; lockfile reproducible trong cache máy này, không khẳng định advisory online |
| `npm run migrations:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` |0 ở bản đã sửa; logs có lần typecheck đầu1, không che lỗi |
| `npm run test:integration` |0 lần verified,89 cases; lần đầu1 vì health test còn literal m4, sửa expected release version giữ nguyên security assertions |
| `npm run test:e2e` |0 sau sửa,14 scenarios; lỗi focus/layout trước đó được ghi riêng và chạy lại |
| `node scripts/tv-package-test.mjs` |0,5 source checks, không là WGT SDK validation |
| `powershell -NoProfile -File scripts/tv-preflight.ps1` |0, ghi kết quả kiểm môi trường; kết quả hardware/signing vẫn BLOCKED |
| `npm run prepare:tv`, `npm run package:tv` |**2 trong commands ledger**; PowerShell tool ngoài trả1 khi child nonzero. BLOCKED khi thiếu config/SDK/profile, **không package PASS**, không có WGT tạo/ký |
| `node scripts/dev-smoke.mjs`, `npm run test:security`, `npm run inventory` |0 ở verification cuối, xem log/JSON tương ứng |

Các lỗi đã phát hiện/sửa: fixture catalog đầu có field ngoài schema bị422 (sửa fixture về đúng hợp đồng); test xóa globalThis quá sớm làm Playwright bootstrap lỗi (chuyển xóa ngay trước bundle, không nới runtime); host facade gọi native fetch với sai receiver (sửa function invocation, thêm unit); IME Done rơi focus khi search disabled (fallback enabled control); đóng modal restore trước commit (layout effect); pagination720p/safe controls (compact results, bounding assertion, settled resize screenshots); health regression expected version cũ (cập nhật release literal). Rà soát cuối sửa thêm fencing cho cả success/error của các background read theo room epoch: response phòng cũ không được đóng hoặc ghi vào UI phòng mới, có delayed actual410 test M5-E06. Các failure screenshots `M5-E*-failure.png` là lịch sử chẩn đoán, không final UI evidence; manifest final loại chúng.

Chưa thực hiện: tải/cài SDK, cấp app ID/chứng chỉ, ký/cài WGT, TV engine/IME/storage native, referrer/TLS/WSS và YouTube thực/âm thanh, test laptop tắt/reboot/update, Free account/quota thực, coverage catalog/playlist thực, remote CI. Không dùng pass browser để đóng các mục này. Source không có Git SHA; không push/deploy/upgrade/mua hay đăng ký dịch vụ.

Dừng sau gate M5. Đề xuất prompt tiếp theo: **`prompts/06_M6_WINDOWS_EXE.md`**, chỉ khi owner yêu cầu riêng; không coi native blocker đã được giải quyết khi chuyển phần độc lập nền tảng.

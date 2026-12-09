# M7 — Web Controller mobile/PC: kết quả và bằng chứng

09/12/2026 Asia/Saigon. Chỉ [M7](../prompts/07_M7_WEB_CONTROLLER.md). **Đã triển khai Web Controller và kiểm thử local; acceptance cloud/physical còn PARTIAL/BLOCKED. Không release-ready, chưa M8.** Owner tiếp tục hoãn cấu hình YouTube/Cloudflare; không gọi upstream thật, deploy/push/dispatch/nâng plan/đăng ký dịch vụ.

## Đã hoàn thành và phạm vi

W01 manual6 số/tên tùy chọn và auto QR exchange, strip fragment/query, cookie HttpOnly, same-origin CSRF, refresh/reconnect/multi-tabs một slot, leave confirmed, full/locked/closed/revoked/expired/no autorejoin. W02/W03 mobile/tablet tabs, W04 desktop split, W05 lỗi/terminal. Search catalog250ms/min2/max8/IME/cancel, explicit50→10, filter/page local, selected playlist và quota80/90/100. Current metadata/desired/observed, add/remove any/move/up/down/priority/playNow confirm/pause/resume/skip gửi HTTP canonical, snapshot realtime xác nhận. Pointer drag bắt version khi bắt đầu; không mutation/player status lạc quan. Không Web player/admin/host credential.

Đã đọc lại AGENTS/MASTER/README/docs01–09/deployment/acceptance/statusM6, schema/config/seed/prompt và5 ảnh W01–W05. Không dùng ảnh reference-original làm chức năng, không ảnh tĩnh làm UI. Không sửa docs01–08, migrations/schema/config/seed/prompts hoặc vòng đời/cache/quyền. Server nghiệp vụ M2–M4 giữ nguyên; thay Worker/Vite CSP cho thumbnail Web official và chặn frame/media Web. Thêm test-only `ws@8.23.1` direct devDependency từ version đã có trong graph; không production WS library mới.

Environment: Windows11 x64, Node24.18.0/npm11.16.0; Playwright1.65.2 với Chrome158.0.8127.108. Pack nguồn không có Git commit, dùng source/build/evidence SHA256 và `gitSHA:null`. [Inventory](evidence/M7/inventory.json), [file changes và lý do](evidence/M7/changed-files.json), [ADR-0008](ADR-0008-M7-WEB.md), [setup/manual protocol](M7_SETUP.md).

## File tạo/sửa và lý do

Từng path, create/modify, before/after hash và lý do đều ở [changed-files.json](evidence/M7/changed-files.json), so [baseline M6 nguyên bản](evidence/M7/baseline-M6-inventory.json). Nhóm chính:

| File/nhóm | Lý do |
|---|---|
| `apps/web/src/{main.tsx,web.tsx,web.css,session.ts}`, `index.html`, `package.json` | Thay scaffold bằng full responsive Controller/entry/QR cleanup/room restoration/mouse-key-touch/state-errors/dialog/drag; chỉ shared contracts/core/API, không host UI/player |
| `packages/api-client/src/{web.ts,index.ts}` | Cookie-only runtime-validated facade join/leave/search/quota/playlist; không host/admin/report/enrollment; bounds/timeout/cancel/no blind retries |
| `apps/worker/src/index.ts`, `scripts/vite-shared.ts` | Official thumbnail CSP cho Web và explicit frame/media none; host script/frame allowlist giữ nguyên, không đổi auth/CORS/CSRF/DO |
| `tests/unit/web.test.ts`, `tests/integration/m7-worker.ts` |6 meaningful unit; browser test wallclock với explicit fake-boundary override, provider fixture không production |
| `scripts/{m7-test-runtime,web-e2e,web-integration}.mjs` | Actual network/browser/strict-TLS test harness, fake provider/clock/host reports có nhãn, ảnh và upstream counters; không product mock bindings |
| root package/lock/core version, CI | M7 version, test:web, explicit test-only ws pin; CI chạy full suites mới; không remote execution |
| Regression/record/inventory/security scripts, Vitest | Evidence mới M7, giữ assertions và lịch sử M0–M6; thay2 Web shell cases cũ bằng10 full Controller cases; thêm6 TLS cases sau94 DO regression |
| README/status/traceability/3 tài liệu M7 | Trạng thái thật, mandatory report, ADR/runbook và các blocker carry-forward |

## Commands và exit code đã chạy

[commands.jsonl](evidence/M7/commands.jsonl) chứa **tất cả** executable/arguments/cwd/timestampsUTC/child exit/log/gitSHA, kể cả lỗi và rerun. Thời gian local09/12 có log UTC08/12; không đổi timestamp thô. PowerShell outer exit có thể1 khi child2, ledger giữ child code.

| Command | Exit cuối | Label/log |
|---|---:|---|
| `npm install --package-lock-only --ignore-scripts --offline` |0 | `lockfile`, `lockfile-ws` |
| `npm ci --include=optional --offline` |0 | `npm-ci`;493 packages; warning cũ/deprecated/build install scripts chưa approve giữ nguyên |
| `npm run build` |0 | `build-final`; thực build Web/TV/Desktop/Worker assets, không EXE/WGT |
| `npm run lint`, `npm run typecheck`, `npm test` |0 mỗi lệnh | `lint-final`, `typecheck-final`, `unit-final`;65 unit |
| `npm run test:integration` |0 | `integration-final`;94 DO +6 verified HTTPS/WSS network=100 |
| `npm run test:e2e` |0 | `e2e-final`;10Web +4player +7TV +6Windows=27 |
| `npm run migrations:check` |0 | `migrations-final`;schema provenance unchanged |
| `node scripts/desktop-package-test.mjs`, `node scripts/tv-package-test.mjs` |0 mỗi lệnh | `package-source-final`, `tv-package-final`;10 source/config checks, không native artifacts |
| `node scripts/desktop-audit.mjs` |0 wrapper | `dependency-audit`; audit all raw1/runtime0; wrapper PARTIAL11 moderate, không all-security PASS |
| `node scripts/dev-smoke.mjs` |0 | `dev-smoke-final`; owned local Worker health/assets200, process cleanup |
| `npm run test:security` |0 | `security-final`; source/bundle/secret heuristic, actual auth/CSRF/Origin tests ở suites riêng |
| `npm run inventory` |0 | `inventory-final`; current source/build/version hashes |
| `node docs/evidence/M7/finalize.mjs` |0 | `evidence-final`; hashes/counts/protected-history/local doc links/port-free verify |

Các lần phát hiện/sửa và retest giữ đầy đủ trong ledger/log: nullable reconnect ref typecheck2; Node eval diagnostic kế thừa ESM flag không phù hợp Miniflare runner (chuyển sang script file); fixture owner create cần HTTPS URL đúng contract, không nới schema cho HTTP; TLS test đọc socket sau end bị null (capture tại response); health selector qua PowerShell pipe bị mất Unicode; browser fake clock đứng yên làm refresh/tab ping bị rate-limit (wallclock riêng cho browser, không nâng limit production); native draggable button không phát drag event nên thay bằng Pointer Events và test chuột thật; stale drag target errors được catch; retry join giữ nonce/receipt khi response/cookie bị mất. Các lần FAIL không bị xóa hoặc biến thành PASS; source/app và suites cuối được chạy lại thành công.

## Test IDs, kết quả và phạm vi bằng chứng

| IDs / gate | Kết quả local | Evidence |
|---|---|---|
| M7-U01–06 +59 regressions |65 PASS | [unit-results](evidence/M7/unit-results.json): QR cleanup/entry, unsafe origins/path guards, cookie-only headers, response bounds/errors, strict join/no false success, unique search nonces, captured move version/IDs |
| M7-I01 |PASS | [network results](evidence/M7/web-integration-results.json): actual HTTPS, trust certificate test cụ thể, missing CA rejected, hostname/TLS validation bật, không sửa OS trust |
| M7-I02 |PASS | HTTPS join/receipt/cookie flags; WSS thực nhận snapshot sau HTTP command; observed loading vẫn loading dù desired playing |
| M7-I03–04, T25/T34 |PASS local scope | Wrong/null Origin403, correct ticket101/replay401, guest admin/report/join-info403, CSRF403; actual WSS revoke event, server expire cookie/admissions lock |
| M7-I05, T03 |PASS |6 concurrent actual HTTPS joins→5 accepted,1 ROOM_FULL, RoomDO webCount5 |
| M7-I06, T04–06 |PASS fake clock |315 phút hoạt động bằng valid actions, cùng QR/code/guest session; deadline-1 active, exact deadline410/cookie clear. Không actual video315 phút |
| M7-E01–03, T03/T04/T31 |PASS | [Web10](evidence/M7/web-e2e-results.json): actual browserHTTP/WS,390/768/1440, touch/key/0 đầu, QRstrip, refresh/multi-tab1slot, revoke/nojoin,6profiles5slots, leave/manual retry |
| M7-E04, T11/T13/T14/T17/T32 |PASS | IME/debounce/max8, stale suggestion ignored,0 upstream typing,50→10, filter/page0search, playlist,80warning/90confirm/100new-searchblocked/cache works |
| M7-E05–06, T20/T22/T31 |PASS | All song commands/foreign-item removal/up/down/priority/mouse drag, cancel/modal focus restore, realWS sync; stale reorder409/no blind retry và stale playNow không doubleadvance |
| M7-E07–10, T24/T25/T32/T34 |PASS local scope | Real browser offline/online disable+resync, same cookie, no replay/join; locked/closed/revoked/expired, actual server permissions/CSRF/cookie flags/frameCSP; lost join response/cookie retry same requestId1slot |
| M1–M6 regressions |94 DO,17 browser,10 package-source PASS | [schema13](evidence/M7/scaffold-regression-results.json), [room28](evidence/M7/room-integration-results.json), [search26](evidence/M7/search-integration-results.json), [playback22](evidence/M7/playback-integration-results.json), [desktopDO5](evidence/M7/desktop-integration-results.json), [player4](evidence/M7/playback-e2e-results.json), [TV7](evidence/M7/tv-e2e-results.json), [Windows6](evidence/M7/desktop-e2e-results.json), [TV package5](evidence/M7/package-tests.json), [Windows package5](evidence/M7/desktop-package-tests.json) |
| T33/T34 scan/audit |Source scan PASS trong scope; audit PARTIAL | [source scan](evidence/M7/security-results.json), [audit](evidence/M7/dependency-audit-summary.json);11 moderate dev/build,0 high/critical/runtime; không security certification hoặc physical proof |

Browser Web suite **không giả API response hoặc bridge WebSocket** trong các luồng bình thường: production built UI dùng network thực tới Miniflare Worker/SQLite DO. Test delay/drop ở race/lost-response được ghi riêng. Browser dùng loopback HTTP/WS development, riêng6 network cases dùng certificate-verified HTTPS/WSS. Synthetic provider/catalog/clock/host observation và ảnh thumbnail có nhãn, không actual YouTube API/video/sound/cloud.

## Screenshots và file integrity

69 ảnh cuối:21 Web,29 TV,4 M4 player,15 Windows browser regression. Failure screenshots giữ riêng, không đếm vào69. [Evidence manifest/hash](evidence/M7/evidence-manifest.json), [summary](evidence/M7/summary.json), [source/build inventory](evidence/M7/inventory.json). Đã mở xem đại diện W01/W02/W03/W04/quota-confirm; không nhận tất cả69 ảnh đã review tay. Assertions horizontal overflow, no player, cookie/role isolation, layout/control actions riêng trong tests. Đây là components render thật với fixture data, không screenshot nền.

Ảnh chính: [join390](evidence/M7/screenshots/W01-join-390.png), [tablet768](evidence/M7/screenshots/W02-empty-768.png), [PC1440](evidence/M7/screenshots/W04-desktop-1440.png), [mobile search](evidence/M7/screenshots/W02-suggestions-390.png), [mobile queue](evidence/M7/screenshots/W03-controls-390.png), [quota90 confirm](evidence/M7/screenshots/W05-quota90-confirm-390.png), [full](evidence/M7/screenshots/W05-full-390.png), [revoked](evidence/M7/screenshots/W05-revoked-390.png), [offline](evidence/M7/screenshots/W05-offline-390.png). Khác wireframe: hiển thị thêm source/quota/error/ACK-vs-observed để người dùng hiểu, danh sách dài dùng scroll; không đưa history/favorites/QR expiry cũ vào UI.

## Chưa hoàn thành, cần xác minh và gate

| Mục | Trạng thái / bước tái hiện tiếp |
|---|---|
| Public HTTPS/WSS từ browser/Cloudflare account/Free limits |NOT RUN/BLOCKED theo owner; cần authorized deployment M8, TLS/Origin/cookie/routing/account measurements trên URL thật, không dùng local Node proof thay public proof |
| Điện thoại/tablet vật lý, Safari/iOS |NOT TESTED; Playwright Chrome mobile emulation có touch không chứng minh các browser/device này |
| Actual YouTube/key/catalog/playlist coverage |Owner hoãn, actual provider calls0; cần cấu hình/import có nguồn duyệt và coverage thật, không seed mẫu thay corpus |
| TV/WGT/EXE/native playback identity và âm thanh |Các blocker M0/M5/M6 giữ nguyên; không có signed WGT/EXE/clean Windows proof. Thêm cloud/key chưa đủ giải quyết native identity |
| Security release |11 moderate build/dev advisories vẫn cần review; source scan/runtime audit0 không loại mọi rủi ro packaged dependencies/native/cloud |

G1 local checks có bằng chứng, remote CI NOT RUN. G2/G3 chỉ local/network/browser scope được kiểm; T07 physical, native UI và public deployment còn thiếu. G0/G4/G5 release chưa đạt. **Dừng sau M7**. Prompt kế tiếp chỉ đề xuất [08_M8_RELEASE.md](../prompts/08_M8_RELEASE.md), chưa chạy và không cấp quyền deploy tự động. [Runbook](M7_SETUP.md) ghi commands/owner protocol để đóng từng blocker.

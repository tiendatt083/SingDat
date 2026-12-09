# M8 — Kiểm chứng phát hành

Ngày 09/12/2026, Asia/Saigon. **RELEASE BLOCKED, G4 chưa đạt.** Đã hoàn tất phần kiểm chứng có thể chạy local trong M8; chưa phát hành sản phẩm. Owner hoãn YouTube/Cloudflare, TV không có tại chỗ; không deploy, push/tag, dispatch CI, đăng ký dịch vụ hoặc nâng gói. Không có live URL, Git commit, signed WGT, EXE hay bằng chứng video/âm thanh thật. Các trường này giữ `null` trong [release manifest](evidence/M8/release-manifest.json).

Đầu vào đã rà soát: AGENTS, MASTER, README, docs01–09, trạng thái M0–M7, deployment/acceptance, contracts/config/schema/seed, prompts và các giới hạn native đã ghi trước. M8 không thay đổi TTL, phân quyền, vòng đời phòng, migrations hay công nghệ. Trước thay đổi, 237 source hashes khớp inventory M7. Lịch sử M0–M7 được giữ nguyên.

## Lỗi thực đã sửa

`OfficialYouTube` gọi `this.fetcher(...)`, khiến native `fetch` trong workerd nhận receiver sai. Fixture function trước đây không phát hiện. Bundle production M7 được giữ nguyên tái hiện lỗi trước outbound (0 request); production M8 tách local function trước khi gọi, gửi đúng 1 request tới **upstream fixture** trong runtime thật. Không gọi Google.

`M8-U01` có red run exit1 trước sửa; unit cuối 66 PASS. `M8-R01` kiểm bundle production dùng native fetch, không thay fetch bằng mock trong provider. **Bản M7 lưu trữ không đủ điều kiện rollback** vì vẫn chứa lỗi này. Upgrade/rollback local chỉ chứng minh bất biến dữ liệu/auth/schema; không chứng minh có bản phát hành cũ an toàn. Xem [hướng dẫn rollback](ROLLBACK.md).

## Kết quả kiểm thử

| Nhóm | Kết quả đã chạy | Evidence và phạm vi |
|---|---|---|
| Unit |66 PASS | [JSON](evidence/M8/unit-results.json), gồm regression receiver M8-U01 |
| SQLite DO / network integration |100 PASS |13 schema/FTS +28 room +26 search +22 playback +5 desktop +6 HTTPS/WSS; [TLS](evidence/M8/web-integration-results.json) kiểm certificate thật local, không bypass |
| Browser |27 PASS |10 Web,7 TV,6 Windows,4 player; [Web](evidence/M8/web-e2e-results.json), built components với HTTP/WS local; metadata/catalog/player/clock có fixture ghi nhãn |
| Packaging source/config |10 PASS | [TV5](evidence/M8/package-tests.json), [Windows5](evidence/M8/desktop-package-tests.json); không phải WGT/EXE |
| M8 release checks |4 PASS trong scope | [M8-R01/R02/B01/B02](evidence/M8/release-checks.json); rollback target vẫn BLOCKED |
| Build/lint/types/migrations/dev smoke |local PASS | [commands/exit codes](evidence/M8/commands.jsonl), [dev health](evidence/M8/dev-smoke.json) |
| Secret/policy source scan |PASS trong scope heuristic | [security](evidence/M8/security-results.json); không phải audit độc lập hoặc native runtime PASS |
| Dependency audit |PARTIAL | [audit](evidence/M8/dependency-audit-summary.json):11 moderate dev/build,0 high/critical; omit-dev0. Audit-all child exit1 được giữ; wrapper exit0 chỉ ghi nhận báo cáo |
| Staging / production bundle |dry-run exit0 cả hai | [staging](evidence/M8/staging-dryrun.log), [production](evidence/M8/production-dryrun.log):14 assets; upload dự tính1045.14KiB/gzip183.49KiB. Không deploy/login/đọc account |
| Native/package |BLOCKED exit2 | [TV](evidence/M8/wgt-blocked.log), [EXE](evidence/M8/installer-blocked.log), [native](evidence/M8/native-blocked.log); thiếu SDK/cert và Electron binary |

69 screenshot mới là ảnh từ UI render thật trong browser:21 Web,29 TV regression,15 Windows regression,4 player. Đã mở kiểm tra đại diện [mobile join](evidence/M8/screenshots/W01-join-390.png), [desktop split](evidence/M8/screenshots/W04-desktop-1440.png), [TV waiting](evidence/M8/screenshots/H02-room-1280.png), [Windows Home](evidence/M8/screenshots/windows-home-1280.png). Nhãn TEST ONLY còn nguyên; không thay ảnh này cho ảnh TV/EXE/điện thoại vật lý. Không sửa UI trong M8; không tuyên bố đã kiểm thủ công toàn bộ69 ảnh.

## Benchmark và coverage

[M8-B01](evidence/M8/benchmark.json): actual local SQLite DO,2 room độc lập,5 khách/room,20 lệnh search;5 cold đồng thời cùng query →1 fixture search; tổng6 fixture searches,0 actual provider.10 hits/20=50% cache hit; tránh14/20 upstream=70% nhờ cache cộng single-flight. p50=19.94ms, p95=67.53ms, max=67.59ms cho20 mẫu local. Logical cache73551B/50 metadata/6queries, database434176B. Không suy ra production p95, năng lực tối đa hoặc chi phí cloud.

[M8-B02](evidence/M8/cleanup.json): fake-clock đúng20 ngày + alarm SQLite DO thật xóa metadata/query/logical bytes về0. File database còn315392B; không cam kết reclaim ổ đĩa hoặc VACUUM. Defaults500MB/100kvideo/2kqueries giữ nguyên. Quota101st/reset PT/rate/TTL/FTS fallback tiếp tục qua suite M3.

[Coverage](evidence/M8/coverage-review.json) **BLOCKED**: seed chỉ6 dòng mẫu valid, không catalog hoàn chỉnh; namespace thử mới có0 catalog/0 playlists. Không inspect dữ liệu remote; không kết luận remote thực tế trống. Chưa có corpus được owner duyệt, playlist thật, tập query đại diện hay tỷ lệ coverage.

Theo [Cloudflare pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), Free SQLite DO có ngân sách request, duration, rows read/write và storage; giới hạn tài khoản cần xác minh dashboard. Benchmark local không đo billed rows/GB-s, không xác nhận account đang Free. Các số live giữ null. [Quota YouTube](https://developers.google.com/youtube/data/determine_quota_cost) phải đối chiếu console project; cấu hình100 search/ngày và reset PT không đổi. [Nguồn đã tra](evidence/M8/provider-sources.json).

## Commands, lỗi và tái hiện

[Ledger đầy đủ](evidence/M8/commands.jsonl) ghi arguments/cwd/UTC/child exit/log cho cả lần fail và rerun. Toolchain từ lockfile, `npm ci --include=optional --offline` exit0,493packages; không nâng version theo cảnh báo Wrangler. Các nhóm lệnh cuối: lint/typecheck/unit/build/integration/e2e/migrations/package-source/security/inventory/dev-smoke đều exit0; `test:release`4case exit0; `release:manifest`exit0 tạo bản audit và `release:check`exit2 vì release BLOCKED. `deploy:staging` không flag approval exit2 trước gọi Wrangler deploy.

Lần đầu release spike lỗi đường dẫn persistence Windows quá dài; runner dùng worker name ngắn và isolated namespace rồi chạy lại. Diagnostic/red-run và lỗi unit expectation ban đầu còn trong log; không xóa bằng chứng fail. Lỗi provider đã sửa và full suite chạy lại. [Runbook](RELEASE_RUNBOOK.md) có commands tương ứng; [inventory](evidence/M8/inventory.json) ghi actual versions/source/build SHA256, [changed files + lý do](evidence/M8/changed-files.json), [evidence hashes](evidence/M8/evidence-manifest.json), [summary](evidence/M8/summary.json). Pack hiện không có `.git`, GitSHA null, không tạo commit giả.

## Gate và việc còn lại

[T01–T36](evidence/M8/acceptance-matrix.json) ghi rõ scope local, evidence test IDs và BLOCKED. Không hiểu dòng local PASS là G4 PASS.

| Gate | Trạng thái | Còn thiếu |
|---|---|---|
| G1 |PARTIAL |local checks đạt; remote CI chưa chạy, chưa Git commit |
| G2 |PARTIAL |local auth/queue/search đạt; actual progressing video >60m và upstream thật chưa kiểm |
| G3 |PARTIAL |browser screenshots/actions đạt trong scope; native/device/public nghiệm thu chưa có |
| G4 |BLOCKED |authorized cloud, real YouTube/quota/corpus, signed TV WGT, EXE clean install và T27–31/T36 |
| G5 |PARTIAL |runbooks/build hashes có; native hashes/live URL/Git/release owner signoff chưa có |

Owner đã cung cấp model UA55TU8100KXXV, firmware T-NKLUABC-2743.0 (thông tin owner, chưa thiết bị xác minh); không ghi serial vào báo cáo public. Tizen engine/registered app identity chưa xác nhận. M0 đã chọn Studio6.1 Windows x64, TV Extension10.0.0, Certificate Extension>=2.0.73, target Tizen5.5/Chrome69; chưa cài SDK hoặc đo engine trên TV. SDK/certificate/identity không thể bỏ qua bằng đổi config. Electron binary chưa có; installer/clean install/DPAPI/SmartScreen/uninstall chưa kiểm. Thêm API key/cloud **chưa giải quyết được** native player identity và installer.

Không có prompt M9. Dừng tại M8. Đề xuất task tiếp: khép blockers compatibility/native của M0/M5/M6 và corpus; sau đó owner cho phép môi trường cụ thể để chạy lại M8 staging rồi production. Cần bản build và kế hoạch rollback đã xem xét trước khi xin phép deploy. Không tự tiếp tục hay coi tài liệu triển khai là quyền deploy.

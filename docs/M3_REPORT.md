# M3 — Báo cáo Smart Search/cache/quota

**08/12/2026, Asia/Saigon. Chỉ thực hiện M3 theo yêu cầu riêng của owner, đã dừng trước M4.** Backend search/cache/quota và công cụ data đã triển khai; local validation PASS. Đây chưa là sản phẩm karaoke đầy đủ.

**Gate M3 PARTIAL ở mức nghiệm thu sản phẩm:** backend portions T11–19 và local storage/cleanup T35 có bằng chứng; actual owner catalog/playlist coverage, real YouTube/key/Console/Free benchmark và UI IME/debounce/render chưa kiểm. G0 vẫn BLOCKED, CI G1 NOT RUN, G2 toàn hệ thống PARTIAL. Giữ search budget100/ngày, TTL20d/15m/30m, room lifecycle/quyền và stack theo đặc tả.

## 1. Phạm vi đã triển khai

- CSV parser UTF-8/BOM/RFC4180, report duplicates/missing provenance/rows/sample/SHA và minimum estimated row writes; operator-only begin/batch/commit staged import, atomic version swap, active catalog giữ nguyên nếu upload lỗi. Production reject sample/synthetic/test data; seed không auto-import. Catalog/playlist production mặc định rỗng.
- Catalog NFKC/collapse/lowercase + accent fold riêng, FTS5 hoặc indexed prefix/token, bounded bigram candidate retrieval, Fuse.js7.5.0 trên≤100 full records; exact/title/artist trước fuzzy, max8 suggestions, versioned30m LRU.0 provider calls khi suggest. Client debounce250ms/IME/cancellation chưa nối UI.
- OfficialYouTube HTTP adapter: fixed HTTPS endpoints, minimal fields/max50, key header, strict parsers, original text/order, timeout8s/max2MiB, reject redirects và sanitize errors. Request contract đã test bằng service fixture, **chưa actual API**; không proxy/lưu media, scrape hoặc ad changes.
- SearchQuotaDO singleton`project`: query-specific persistent cache/metadata/playlist20d, bounded shared32MiB L1 query/metadata15m, negative30m chỉ legitimate0 và suggestions30m. Read không extend expiry; metadata-only refresh không kéo membership; unavailable mark/ref invalidation/partial explicit, không stale.
- Atomic PT quota100 search/day + ordinary10000 riêng, DST23h/25h;80 warning/90 confirmation/100 hard stop, upstream quotaExceeded block đúng bucket/reset. Cache/catalog/ordinary browse tiếp tục khi search exhausted; không key rotation/paid upgrade.
- Single-flight + owner-checked45s durable lease, count failed/uncertain attempts, không implicit retries. Request UUID bind payload trước await, concurrent different payload409 không gọi thêm upstream; fixed24h receipts/cap10k. Không claim exactly-once qua crash.
- Owner playlist config≤10, selected list on-demand≤5 pages, cursor scoped/issued, local filter, không scrape/mirror/load tất cả playlists. API quota/status safe counters, cleanup/caps/logical usage/databaseSize.
- Room auth trước/sau async handoff, successful search activity một lần, không revive closed/expired room; guest/cross-room/CSRF guards giữ M2. Queue/player còn503 sau auth, không triển khai M4 hoặc UI milestones.

Chi tiết quyết định/retention/contract: [ADR-0004](ADR-0004-M3-SEARCH.md). Cài đặt, API, owner import/recovery/cost limits: [M3_SETUP](M3_SETUP.md). FR/module paths: [09_TRACEABILITY](09_TRACEABILITY.md).

## 2. File tạo/sửa và lý do

Danh sách từng đường dẫn và before/after SHA256 trong [changed-files.json](evidence/M3/changed-files.json), so với [baseline M2](evidence/M3/baseline-M2-inventory.json). Không giả Git diff: source pack không `.git`, Git SHA N/A, không tự init/push. [Inventory](evidence/M3/inventory.json) ghi versions/source/build hashes. References/schema/config/seed/prompts/ảnh spec không sửa; M0–M2 evidence giữ nguyên.

| File / nhóm | Lý do |
|---|---|
| `apps/worker/src/authority/search.ts` | SearchQuotaDO thật: handlers/cache/quota/flight/lease/receipts/config/cleanup/status |
| `apps/worker/src/search/{catalog,cache,lru,quota}.ts` | Import/index/ranking, cache refs/usage/caps/TTL/LRU, PT quota/reservation |
| `apps/worker/src/providers/{types,youtube}.ts` | Typed official search/videos/playlist adapter với bounded HTTP/security/parsing |
| `apps/worker/migrations/search/0003_search_service.sql`, `migrations/manifest.json`, `src/storage/migrations.ts` | Additive v3 Search schema/refs/usage backfill, giữ v1/v2 checksum và M2 Directory/Room migrations |
| `apps/worker/src/{durable-objects,index,service}.ts`, `security/rate.ts`, `authority/room.ts` | Route/private handoff, operator tools, auth/activity post-await, typed safe error details và rates |
| `packages/core/src/{catalog,search,index}.ts` | Reusable normalization/CSV/local filters/page10, version2.2.0-m3 |
| `packages/contracts/src/index.ts` | Optional quota confirmation/partial response/ordinary estimates, owner playlist validation; không thay role hoặc lifecycle defaults |
| `scripts/search-admin.mjs` | Offline validation và explicit owner import/config CLI, report/error/sample guards, no secret argv/stdout |
| `tests/integration/m3-worker.ts`, `scripts/search-integration.mjs`, `tests/unit/search.test.ts` | Explicit fixture service/fake clock/lower caps,26 search DO scenarios +7 unit tests |
| `tests/{fixtures/youtube,integration/worker}.ts`, `scripts/{integration,scaffold-integration,room-integration}.mjs` | Provider interface fixture compatibility, schema v2→v3 upgrade assertions, integrate suites, giữ M2 regressions |
| `package.json`, `package-lock.json`, `apps/worker/package.json` | Version M3/Fuse.js7.5.0 pinned, không đổi stack/SDK hoặc force peer |
| `scripts/{record,inventory,security,e2e,local-worker,dev-smoke}.*`, `vitest.config.ts`, `.github/workflows/ci.yml` | Tách evidence M3, version readiness, graph isolation checks/versions; workflow chưa remote run |
| `README.md`, `docs/{M3_SETUP,M3_REPORT,ADR-0004-M3-SEARCH,IMPLEMENTATION_STATUS,09_TRACEABILITY}.md` | Setup/report/decisions/status/FR/evidence và blockers hiện tại |
| `docs/evidence/M3/**` | Commands/logs/JSON/screenshots/provenance/SHA; giữ cả failure logs, không biến fixture thành real-data claim |

## 3. Commands, môi trường và lỗi đã sửa

Windows11 Home x64, Node24.18.0 LTS, npm11.16.0, TS6.0.3, React19.3.1, Vite8.4.1, Hono5.0.0, Wrangler4.171.1, Miniflare5.20261203.0-beta, workerd1.20261203.1 như M2; thêm Fuse.js7.5.0. Không native sqlite driver, Express/Socket.IO/Redis hoặc dịch vụ mới. Actual versions trong inventory, không coi package metadata là native TV compatibility.

Lệnh chạy từ root có package.json. [commands.jsonl](evidence/M3/commands.jsonl) là bản ghi exact executable/args/cwd/start–end UTC/exit/log. Ngày báo cáo theo Asia/Saigon; clock epoch trong tests là fake, không thời gian chạy thật. Log trong bảng ở `docs/evidence/M3/`.

| Lệnh đã chạy | Exit | Evidence |
|---|---|---|
| `npm install --workspace apps/worker --save-exact fuse.js@7.5.0` |0| `install-fuse.log` |
| `npm ci --include=optional` |0| `npm-ci.log`,266 packages installed/277 audited,0 vulnerabilities tại thời điểm chạy; node-domexception deprecation còn ghi log |
| `npm run migrations:check` |0| `migrations-final.log`, Search v3 manifest/provenance; console caption cũ không thay các assertions v3 |
| `npm run lint` |0 sau sửa| `lint-verified.log`; `lint-final.log` exit1 trước đó giữ lại |
| `npm run typecheck` |0 sau sửa| `typecheck-final.log`; `typecheck-01.log` exit2 trước đó |
| `npm test` |0| `unit-final.log`,28 unit tests PASS |
| `npm run build` |0| `build-final.log`; real Worker +3 client shells +Electron main/preload; không WGT/NSIS |
| `npm run test:integration` |0 sau sửa| `integration-final.log`,66 scenarios PASS:12 schema +28 M2 +26 M3 |
| `node scripts/search-integration.mjs` |0 sau sửa| `search-05.log`, `search-06.log`; initial `search-01…04` exit1 còn giữ; final root suite chạy toàn bộ version cuối |
| `npm run test:e2e` |0| `e2e-final.log`,4 shell regression scenarios/7 ảnh, không business/native UI proof |
| `node scripts/dev-smoke.mjs` |0| `dev-smoke.log`, health/assets200 cùng npm run dev entrypoint, HTTP shell/health only |
| `node scripts/search-admin.mjs validate-catalog --input=seed/catalog.example.csv --report=docs/evidence/M3/catalog-validation.json` |0| `catalog-validate-sample.log`, report6 accepted/limitedSample=true; không production corpus PASS |
| `node scripts/search-admin.mjs validate-catalog --input=.test-dist/invalid-catalog.csv --report=docs/evidence/M3/catalog-invalid-report.json` |**2 expected**| `catalog-invalid.log`, structured CSV_HEADER error report |
| `node scripts/search-admin.mjs import-catalog --input=seed/catalog.example.csv --origin=https://no-network.invalid --owner-approved=true` |**2 expected**| `catalog-sample-guard.log`; sample bị chặn trước network |
| `node scripts/search-admin.mjs configure-playlists --input=.test-dist/empty-playlists.json --origin=https://no-network.invalid --owner-approved=false` |**2 expected**| `playlists-approval-guard.log`; chặn thiếu explicit owner approval trước network |
| `npm run test:security` |0| `security-final.log`, `security-results.json`; heuristic/production graph/native dependency scan trong phạm vi ghi rõ |
| `npm run inventory` |0| `inventory-final.log`, source/build/version SHA256 |

Các dòng scan/inventory đối chiếu commands lúc bàn giao. Không chạy actual cloud CLI import, real YouTube Data API, deploy/push/registration/upgrade. CI workflow có nhưng chưa remote run.

Lỗi thực đã sửa, không xóa hoặc đổi assertion cho qua:

1. Typecheck ban đầu exit2: SQL exec generic cần record-shaped type, interfaces không thỏa constraint; đổi SQL row aliases, strict giữ nguyên.
2. Fuzzy test với150 prefix fixtures lấn mất bài gần đúng: retrieval counts đơn thuần ưu tiên gram phổ biến. Đổi trọng số theo bounded gram sample rarity, giữ max100 full candidates; FTS/fallback tests chạy lại PASS.
3. `redirect:'error'` bị runtime compatibility date hiện tại reject **trước I/O**. Diagnostic `search-04.log` ghi lỗi yêu cầu `fetch_redirect_error` flag. Chọn manual+reject3xx thay vì tắt TLS/allow redirect hoặc đổi SDK ngầm; final request tests dùng private service binding để transport/parser/counters kiểm độc lập Internet. Key không vào URL/log, không gọi fake response là YouTube thật.
4. Runner ban đầu có unhandled assertion khi held request fail trước fixture callback. Sửa wait race để giữ failure evidence/cleanup, không hạ các status expectations. Initial logs exit1 không được tính PASS.
5. Lint cuối phát hiện CLI catch ném symptom Error mất cause. Thêm cause nội bộ, CLI vẫn chỉ in safe code/report, không raw file/network diagnostics; lint chạy lại exit0.

## 4. Test IDs và evidence

[Search results](evidence/M3/search-integration-results.json) ghi từng scenario expected/observed và fixture search/videos/playlist counters. [Schema results](evidence/M3/scaffold-regression-results.json), [room results](evidence/M3/room-integration-results.json), [unit results](evidence/M3/unit-results.json), [browser results](evidence/M3/e2e-results.json) là bằng chứng thực, không inferred PASS.

| IDs | Quan sát / scope | Kết quả |
|---|---|---|
| M3-T11,FALLBACK | Default empty, accents/artist/fuzzy đúng fixture, max8/100, FTS và forced prefix/token fallback trên DO thật;0 search/videos/playlist calls | PASS backend; IME/debounce/cancel UI NOT TESTED |
| M3-T12 + M3-U05 | Missing provenance/duplicate reject, atomic old version giữ khi import lỗi, suggestion version invalidated, production class chặn sample; seed6 chỉ limitedSample | Validator/service PASS, actual corpus/source coverage BLOCKED owner data |
| M3-T13 |5 concurrent identical normal requests→1 search attempt;50 items giữ title/channel/order gốc fixture | PASS DO; UI render10 chưa nối, localPage helper unit PASS |
| M3-T14,U01,U02 | Accent query key riêng, explicit cursor/variant, invented cursor/URL bị reject; pure local filter/page không network | PASS backend/helpers; không claim actual pitch hoặc UI state |
| M3-T15 | Day19 hit sau eviction và dispose/start runtime cùng persistence;0 thêm search, fetchedAt/expiry giữ nguyên | PASS local DO |
| M3-T16,L1 | Metadata refresh1 ordinary call không kéo query TTL;20d exact refetch, L1 fixed15m không sliding | PASS fake clock; L1 distinguish test dùng unsafe SQL fixture mutation rõ nhãn |
| M3-NEGATIVE | Legitimate empty expiry1799999hit/1800000miss; error không negative cache | PASS DO |
| M3-T17,PLAYLIST-TTL | Selected list on-demand5 pages, metadata batch ordinary, local q/cache không upstream; day19 hit/day20 refetch; owner removal drops cache | PASS fixtures; không actual owner playlist proof |
| M3-T18,THRESHOLDS,UPSTREAM,U04 |100 misses/101 blocked;80 warning/90 confirm flag/100 stop; quotaExceeded blocks đúngPT; DST23h/25h unit | PASS configured local counters, Console thực NOT TESTED |
| M3-T19,LEASE,IDEMPOTENCY,RATE | Failed HTTP/schema/HTML/actual8s abort count4/no retry; lease owner check/eviction/expiry charge new attempt;5 same nonce1 attempt/different payload409 trước upstream; rates | PASS local, no exactly-once claim across external crash |
| M3-ORDINARY,UNAVAILABLE | Other quota độc lập, no stale items khi hết metadata budget; observed missing video không resurrect từ snippet mới, partial/omitted explicit | PASS fixture errors/metadata |
| M3-HTTP,ROOM-CLOSE,ROOM-EXPIRY,GUEST-GLOBAL | Search activity once, no suggestion activity; host/guest/two rooms share cache/quota, cross-room403; after await closed/expired không revive | PASS Room/Search DO integration |
| M3-T35,METRICS | Lower test caps enforce bytes/videos/queries/memory; expired rows/refs deleted, actual local databaseSize;3 requests đo2 hits/1 miss | Local search/storage PASS; actual Free billing/quota/sustained workload NOT TESTED |
| M3-MIGRATION + M1/M2 regressions | Search v2→v3 preserves membership/fetchedAt/expiry, refs/usage backfill;3 authority schemas/rollback/drift/FTS và M2 auth/lifecycle/WS còn đạt | PASS12 schema +28 room cases |
| M3-U06/U07 | Fixed HTTPS/header key/minimal fields, original metadata, bounded error parsing/redirect rejection/no config call | Unit provider contract PASS; actual external API NOT TESTED |

Test class `TestSearchQuotaDO` có fake clock/lower caps/sample bypass/TEST_UPSTREAM, chỉ bundle vào `.test-dist`. Production chỉ OfficialYouTube, không fixture factory/test route/clock knob. Các keys fixture sinh trong memory hoặc literal TEST_ONLY không phải real key; report không QR/bearer/query logs. Native SQLite driver không dùng.

## 5. Ảnh/UI

M3 không tạo full app/search UI. Đã mở/kiểm trực quan cả7 ảnh từ shell build thật2.2.0-m3: Web [390](evidence/M3/screenshots/web-390.png)/[768](evidence/M3/screenshots/web-768.png)/[1440](evidence/M3/screenshots/web-1440.png), TV Chrome [1280](evidence/M3/screenshots/tv-1280.png)/[1920](evidence/M3/screenshots/tv-1920.png), Windows renderer Chrome [1280](evidence/M3/screenshots/windows-1280.png), [error/retry injected network abort](evidence/M3/screenshots/web-offline-test.png).

UI vẫn ghi “BẢN KHUNG M1”, một health action thật; không catalog/QR/player giả. TV1280 fullPage có scroll như M1, không T26 remote/clipping PASS. Browser images không thay actual WGT/Electron/T27/T29/T31.

## 6. Blockers, vấn đề cần xác minh và tái hiện

| Phần còn thiếu | Cách xử lý khi đủ điều kiện |
|---|---|
| Real catalog/playlist coverage | Owner cung cấp/duyệt CSV provenance và playlist IDs thật; chạy offline validator, xem limitedSample/minimum write estimate, phê duyệt endpoint/import cụ thể rồi operator CLI. Seed report không đủ release. |
| Real YouTube/key/account quotas | Nạp Worker secret sau permission phù hợp, thực hiện deliberate search nhỏ và videos/selected playlist requests, ghi actual Console delta/reset/errors/source; không log key/URL secret. Hiện mạng công ty và provider checks owner defer, không bypass. |
| Actual Free/T35 benchmark | Trên endpoint/account được phép: đo hit rate/workload/source storage/read/write/cleanup failures và Console quotas. Không suy từ local3-request fixture hoặc lowered caps thành production PASS/0đ tùy tải. Import lớn có thể vượt Free write budget; không auto upgrade. |
| UI input/IME/debounce/render/filter/confirm states | M5/M7 dùng helpers/contracts, actual browser/device screenshots và counters. M3 cố ý không thêm nút demo hoặc giả UI đã hoàn thành. |
| Queue/player/observed state | M4 chưa bắt đầu; T07 official video progress và T20–23 không được nâng nhãn từ search activity/hooks. |
| CI/Git/hardware/native/cloud | Source pack Git SHA N/A, GitHub blocked/no push authorization, M0 TV/identity/YouTube actual/WSS và WGT/EXE còn pending. Khi owner cho phép, push đúng reviewed inventory/run CI/device/account tests; không coi local build là hardware proof. |

Tái hiện: [M3_SETUP](M3_SETUP.md) hoặc commands mục3; evidence giữ failure logs và typed errors. Native/file origin compatibility không sửa bằng mở CORS hoặc tắt CSP/TLS. Dev cổng8877 collision guard giữ service của owner; runner chỉ dừng process nó tạo. Source/build hashes và [summary](evidence/M3/summary.json) chốt lúc bàn giao.

**Dừng sau M3.** Đề xuất prompt tiếp theo `prompts/04_M4_QUEUE_PLAYER_REALTIME.md`, chỉ thực hiện khi owner yêu cầu riêng sau xem kết quả/gate. Không deploy/push/paid upgrade/đăng ký dịch vụ hoặc giả full product PASS.

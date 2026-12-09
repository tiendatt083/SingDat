# Implementation status — v2.2
**Cập nhật09/12/2026 (Asia/Saigon): M8 local release audit đã chạy; RELEASE BLOCKED, G4 chưa đạt.66 unit,100 integration,27 browser,10 packaging source checks và4 release checks PASS trong scope. Sửa production native fetch receiver defect; thêm regression. Chưa cloud deployment, actual provider/media/corpus coverage, WGT/EXE/native/device acceptance; G1/G2/G3/G5 PARTIAL, G0/G4 BLOCKED. Không tuyên bố sản phẩm hoàn chỉnh.**

Đầu vào owner: model **UA55TU8100KXXV**, firmware **`T-NKLUABC-2743.0, A2811712/011300, BT-S`**; TV chưa có để test, owner sẽ tự cấu hình **YouTube/Cloudflare sau khi dự án hoàn thành**. App/cloud OK là **owner-reported**, không thay acceptance. Xem [OWNER_UPDATE.md](../spikes/m0/OWNER_UPDATE.md). Owner yêu cầu M8 có điều kiện permission cho deployment; chưa có quyền đó. Không deploy/push/nâng plan/đăng ký/gọi actual Data API; chỉ dry-run staging/production. Dừng sau M8, không M9 tự động.

**Báo cáo hiện tại M8:** [M8_REPORT](M8_REPORT.md), [runbook](RELEASE_RUNBOOK.md), [rollback](ROLLBACK.md), [privacy](PRIVACY.md), [commands/exits](evidence/M8/commands.jsonl), [inventory](evidence/M8/inventory.json), [changed files](evidence/M8/changed-files.json), [release manifest](evidence/M8/release-manifest.json), [T01–36](evidence/M8/acceptance-matrix.json), [summary](evidence/M8/summary.json). M8-R01/R02 kiểm schema/auth/state local qua runtime restart, nhưng archived M7 native provider lỗi receiver nên **không phải rollback target an toàn**. Benchmark20requests/6fixture upstream, cache50%, avoidance70%,20day cleanup local; Free account chưa đo. Coverage seed6 SAMPLE_ONLY; production corpus/playlists chưa cung cấp, remote không inspect.11moderate dev/build advisories còn tồn tại. Không signedWGT/EXE/hash/liveURL/GitSHA; các field null. Thêm key/cloud chưa giải quyết native identity/installers.

**Snapshot cuối M7:** [M7_REPORT](M7_REPORT.md), [runbook](M7_SETUP.md), [ADR-0008](ADR-0008-M7-WEB.md), [commands/exits](evidence/M7/commands.jsonl), [inventory](evidence/M7/inventory.json), [file changes/reasons](evidence/M7/changed-files.json), [summary](evidence/M7/summary.json). Web cùng origin, QR strip/cookie/one slot/leave/terminal, search/queue/all guest song controls và real HTTP/WS local; TLS WSS riêng đã verify certificate không bypass. Không Web player/admin/host secret. Audit11 moderate dev/build còn tồn tại (0 high/critical/runtime); source scan riêng, không security release PASS. M0–M6 dưới đây là lịch sử.

**Snapshot cuối M6:** [M6_REPORT](M6_REPORT.md), [runbook](M6_SETUP.md), [compatibility/gate](M6_COMPATIBILITY.md), [ADR-0007](ADR-0007-M6-WINDOWS.md), [commands/exit codes](evidence/M6/commands.jsonl), [source/build SHA256](evidence/M6/inventory.json), [changed files và lý do](evidence/M6/changed-files.json), [summary](evidence/M6/summary.json). Main-only encrypted credential, local packaged renderer, no local server, host-only exact native WS tickets và hai phòng TV/Windows độc lập đã có local evidence. Native origin serialization/DPAPI/OS fullscreen/restart/update/installer chưa kiểm. Audit còn11 moderate dev/build (0 high/critical, runtime0); source scan PASS riêng không là security release PASS. M0–M5 bên dưới là snapshot lịch sử.

**Báo cáo M5:** [M5_REPORT](M5_REPORT.md), [runbook](M5_SETUP.md), [compatibility/gate](M5_COMPATIBILITY.md), [ADR-0006](ADR-0006-M5-TV.md), [commands/exit codes](evidence/M5/commands.jsonl), [SHA256](evidence/M5/inventory.json). Có TV host UI thực, typed API facade, mã hóa host theo origin, QR thật, IME/debounce/filter/playlist, queue/admin/terminal và một official player pause khi ẩn. Fixtures chỉ trong tests; không upstream thật. WGT mới là template/candidate: **Origin/identity local vẫn fail closed theo M0, không có signed WGT hoặc phương án hosted đã được nghiệm thu**.

**Snapshot cuối M4:** [M4_REPORT](M4_REPORT.md), [M4_SETUP](M4_SETUP.md), [ADR-0005](ADR-0005-M4-PLAYBACK.md), [commands/exit](evidence/M4/commands.jsonl), [SHA256](evidence/M4/inventory.json). Có authoritative queue/advance/idempotency/version, metadata verification, observed host reports/progress/error limits, reconnect client và official IFrame adapter/shared host surface. ACK không là physical playback. Khi đó chưa nối full launcher/screens của M5–M7; không dùng fixture làm app data.

**Snapshot cuối M3:** [M3_REPORT](M3_REPORT.md), [M3_SETUP](M3_SETUP.md), [ADR-0004](ADR-0004-M3-SEARCH.md), [commands](evidence/M3/commands.jsonl), [SHA256](evidence/M3/inventory.json). Staged catalog import, bounded suggestions, official provider, cache/quota/owner playlists và Room search auth đã có; lúc đó queue/player còn503. Phần queue/player được triển khai M4; default catalog/playlists vẫn rỗng, seed không auto-import. Real coverage/provider/account còn chờ owner.

**Snapshot cuối M2:** [M2_REPORT](M2_REPORT.md), [runbook](M2_SETUP.md), [ADR-0003](ADR-0003-M2-AUTH-LIFECYCLE.md), [commands](evidence/M2/commands.jsonl), [SHA256](evidence/M2/inventory.json). Enrollment/revoke/saga/join/cookie/lifecycle/alarm/WS đã có; tại thời điểm M2 search/queue/player còn503. Phần search được triển khai M3 ở trên, queue/player vẫn chờ M4. Không gọi app “dùng hoàn chỉnh”.

**Báo cáo M1:** [M1_REPORT.md](M1_REPORT.md), [setup/tái hiện](M1_SETUP.md), [ADR-0002](ADR-0002-M1-CONTRACTS.md), [commands/exit code](evidence/M1/commands.jsonl), [SHA256/versions](evidence/M1/inventory.json). Đã tạo 4 apps + 6 packages, strict TypeScript, runtime DTOs/config, ba schema DO/migration upgrades, Hono health/assets, shell health thật, CI workflow và runners. API nghiệp vụ/WS chưa triển khai trả lỗi503 rõ ràng, không mock success. Mọi màn hình ghi bản khung M1; chưa có app karaoke dùng hoàn chỉnh.

**Rà soát theo prompt M0 owner gửi lại:** [M0_RECHECK.md](../spikes/m0/M0_RECHECK.md) ghi file sửa, commands/exit code và bằng chứng mới. Đã cài lại từ lockfile, build/typecheck, kiểm dependency đã cài/schema provenance, port-collision guard, DO integration, hibernation và browser local PASS; Electron vẫn BLOCKED thiếu binary. Không thử lại YouTube/GitHub hoặc TV đang hoãn. Log/JSON/ảnh trước ở `spikes/m0/evidence/before-m0-recheck/`. Chỉ M0, G0 vẫn PARTIAL/BLOCKED.

| Milestone | Status | Evidence / blocker |
|---|---|---|
| M0 compatibility | PARTIAL / BLOCKED (G0) | [Báo cáo](../spikes/m0/REPORT.md), [matrix](../spikes/m0/COMPATIBILITY_MATRIX.md), [commands/exit/timestamp](../spikes/m0/evidence/commands.jsonl). DO/FTS/alarm/restart/hibernation/browser local PASS; TV/player/native identity/HTTPS/WSS/account còn BLOCKED. |
| M1 scaffold | IMPLEMENTED / LOCAL CHECKS PASS; G1 PARTIAL | 16 unit + 10 DO integration + 4 browser scenarios PASS; npm ci/lint/typecheck/build PASS. CI từ xa NOT RUN, TV/Electron runtime không xác minh. [Report](M1_REPORT.md). |
| M2 room/security | IMPLEMENTED / LOCAL BACKEND CHECKS PASS; acceptance PARTIAL | 21 unit,39 DO integration (28 M2 +11 schema regressions),4 scaffold browser scenarios PASS. T07 full actual progressing player và UI phần sau chưa kiểm; G2 toàn hệ thống chưa đạt. [Report](M2_REPORT.md). |
| M3 smart search | IMPLEMENTED / LOCAL BACKEND CHECKS PASS; acceptance PARTIAL |28 unit,66 DO integration (26 M3 +28 M2 +12 schema),4 browser regression PASS. Actual provider/key/account/catalog/playlist coverage và UI chưa nghiệm thu. [Report](M3_REPORT.md). |
| M4 queue/player | IMPLEMENTED / LOCAL CHECKS PASS; acceptance PARTIAL |46 unit,89 DO integration (22 M4 +26 M3 +28 M2 +13 schema),8 browser scenarios PASS. Actual video/sound/>60m, native/identity và cloud WSS/Free chưa kiểm. [Report](M4_REPORT.md). |
| M5 TV | IMPLEMENTED LOCAL UI; M5 PARTIAL / BLOCKED native |51 unit,89 DO integration,14 browser,5 packaging source checks; ảnh720/1080. Chưa SDK/profile/TV/signed WGT/native identity, actual media/TLS/WSS/laptop-off/reboot. [Report](M5_REPORT.md). |
| M6 EXE | IMPLEMENTED LOCAL HOST; PARTIAL / BLOCKED installer/native |59 unit,94 DO,19 browser,10 source/config checks. Official binary `fetch failed`; package/native exit2, no EXE/hash, native player fail closed. T29/T30physical/T36Windows chưa đạt. [Report](M6_REPORT.md). |
| M7 Web | IMPLEMENTED / LOCAL CHECKS PASS; acceptance PARTIAL |65 unit,100 integration,27 browser,10 source/config checks. Actual local HTTP/WS browser +verified Node HTTPS/WSS; public/device/cloud/native/media còn pending. [Report](M7_REPORT.md). |
| M8 release | LOCAL AUDIT EVIDENCED / RELEASE BLOCKED |66 unit,100 integration,27 browser,10 source checks,4 release checks. Dry-runs only, no deploy. G4 missing native/device/media/account/corpus; archived M7 rollback target defective. [Report](M8_REPORT.md). |

## Test evidence

| Test M7 | Kết quả thực | Evidence/giới hạn |
|---|---|---|
| Toolchain | npm ci/lint/typecheck/unit/build/migrations PASS | [commands](evidence/M7/commands.jsonl); pinned toolchain, ws8.23.1 test-only; remote CI NOT RUN |
| Unit |65 PASS,6 M7 +59 regressions | [unit](evidence/M7/unit-results.json), QR cleanup/strict HTTP/cookie/nonces/captured reorder |
| Integration |100 PASS,6 M7 network +94 DO | [TLS HTTPS/WSS6](evidence/M7/web-integration-results.json); no certificate bypass; prior auth/cache/lifecycle/queue regression |
| Browser |27 PASS,10 Web +17 host/player | [Web10](evidence/M7/web-e2e-results.json); networkHTTP/WS thật, provider/catalog/clock/host fixtures; Chrome mobile emulation không phone/Safari thật |
| Package source |10 PASS regression | [Windows5](evidence/M7/desktop-package-tests.json), [TV5](evidence/M7/package-tests.json); không EXE/WGT/native |
| Secret/source/audit |Source scan PASS scope; audit PARTIAL | [security](evidence/M7/security-results.json), [audit](evidence/M7/dependency-audit-summary.json);11 moderate dev/build,0 high/critical/runtime |
| Native/cloud/provider/device |BLOCKED/NOT RUN | M0/M5/M6 blockers giữ nguyên; owner hoãn services. [M7 owner protocol](M7_SETUP.md), [M6 native identity](ADR-0007-M6-WINDOWS.md) |

Các phần M6 và trước dưới đây là snapshot lịch sử.
Snapshot M6 theo T01–T36: backend M2–M4 giữ coverage và chạy lại. M6 bổ sung desktop broker/vault/assets/IPC, host UI mouse/fullscreen layout, hai roomsWindows/TV và origin-bound native tickets. T29/T36Windows chỉ source/browser portion; clean installer/native proof BLOCKED. T30 local integration PASS, physical BLOCKED. M5 TV browser regressions chạy lại; T27/T28/T36TV physical vẫn BLOCKED, không thay bằng fixture. T07 vẫn **chưa actual video >60m**. T31/M7, real corpus/provider/Free account pending; T33–34 local/source scope và dependency audit PARTIAL. Không ghi toàn G2/G3/G4 hoặc product PASS.

| Test M6 | Kết quả thực | Evidence / giới hạn |
|---|---|---|
| Toolchain/checks | npm ci/lint/typecheck/build/migrations local PASS | [commands](evidence/M6/commands.jsonl); thêm builder26.18.0/tar8.0.2, remote CI NOT RUN |
| Unit |59 PASS, gồm8 M6 | [unit-results](evidence/M6/unit-results.json); native broker/credential boundary/crypto injection/assetCSP/identity failclosed; không DPAPI thật |
| DO integration |94 PASS, gồm5 M6 | [desktop5](evidence/M6/desktop-integration-results.json) +89 regressions; two rooms/shared quota/cross403/ticket replay/guest rejection |
| Built Windows browser |6 PASS | [desktop-e2e](evidence/M6/desktop-e2e-results.json); actual broker+DO, IPC/memoryvault/media/WS bridge fixtures, không native |
| Browser regression |13 PASS |7 TV +4 M4player +2 Webshell; root19; obsolete Desktop shell thay full6cases |
| Package source/config |10 PASS | [Windows5](evidence/M6/desktop-package-tests.json) +[TV5](evidence/M6/package-tests.json); builder schema/icon/bundle/flags, không buildEXE |
| Source/security/audit |Source scan PASS trong scope; audit PARTIAL | [security](evidence/M6/security-results.json), [audit](evidence/M6/dependency-audit-summary.json):11 moderate dev/build,0 high/critical/runtime |
| Installer/native/physical |BLOCKED | [installer](evidence/M6/installer.json) artifact/sha=null; [native](evidence/M6/desktop-native-results.json) no binary; [matrix](M6_COMPATIBILITY.md), [owner protocol](M6_SETUP.md) |

Bảng M5 và trước bên dưới là snapshot lịch sử. Evidence mới chạy lại xuất M6, không sửa lịch sử M0–M5.

| Test M5 | Kết quả thực | Evidence / giới hạn |
|---|---|---|
| Toolchain/checks | npm ci/lint/typecheck/build/migrations local | [commands](evidence/M5/commands.jsonl); giữ pins, thêm workspace declaration qrcode có sẵn; CI remote NOT RUN |
| Unit |51 PASS, gồm5 M5 | [unit-results](evidence/M5/unit-results.json); typed responses/auth/bounds/fetch receiver/suggestions/search keys |
| DO integration |89 PASS |13 schema +28 room/auth +26 search/cache/quota +22 playback; có FTS5/fallback local DO |
| TV built UI |7 PASS | [tv-e2e-results](evidence/M5/tv-e2e-results.json); metadata/player/clock fixture, actual production UI + local DO routes |
| Browser regressions |7 PASS |3 Web/Desktop shell +4 M4 player; cùng root e2e14; TV shell được thay bằng full TV test, không bỏ coverage |
| Package source checks |5 PASS | [package-tests](evidence/M5/package-tests.json); template/ID validation/PNG/polyfill order; không SDK/WGT validation |
| Native/device |BLOCKED | [preflight](evidence/M5/tv-preflight.json), [matrix](M5_COMPATIBILITY.md); không cài SDK/cert/device, không deploy |

Các bảng M4 và trước bên dưới là snapshot lịch sử. Trạng thái hiện tại và bằng chứng M6 ở trên.

| Test M4 | Kết quả thực | Evidence / giới hạn |
|---|---|---|
| npm ci/lint/typecheck/build | PASS local, exit0 | `evidence/M4/npm-ci.log`, `lint-generation.log`, `typecheck-verified.log`, `build-verified.log`; versions giữ M3, chỉ workspace dependency mới |
| Unit | PASS46 tests | [unit-results](evidence/M4/unit-results.json), gồm18 M4 cases reducer/merge/reconnect/API/host session/coalescing/cookie cleanup/strict errors |
| Queue/report/realtime DO | PASS22 scenarios | [playback-integration-results](evidence/M4/playback-integration-results.json); skip+ENDED1 advance,100 waiting, UUID, auth after await, invalidation failure giữ current, error limit2,61m fake progress, stale generation, close/restart/hibernate |
| Hồi quy M1–M3 | PASS67 scenarios |13 schema (gồm Room v3→v4),28 M2 auth/lifecycle,26 M3 search; cùng root integration89 cases |
| Browser | PASS8 scenarios |4 shell regressions +[4 M4](evidence/M4/playback-e2e-results.json); trusted keyboard OK/mouse controls, actual production adapter/component dưới official script/embed và API/WS fixtures, không actual media |
| Source/security/caps | PASS local source/bundle scan | [security-results](evidence/M4/security-results.json);380 files/0 findings trong phạm vi heuristic; prod Worker/client không test adapters/routes, CSP host-only, no player/ad bypass. Native/T34 còn PARTIAL |
| Dev/migrations | PASS local | [dev-smoke](evidence/M4/dev-smoke.json), HTTP health/assets200; migrations manifest và DO upgrade; không actual WGT/EXE/cloud |

Các bảng M3/M2/M1/M0 bên dưới là **snapshot lịch sử**, bao gồm các dòng chưa có queue/player của thời điểm đó.

| Test M3 | Kết quả thực | Evidence / giới hạn |
|---|---|---|
| npm ci/lint/typecheck/build/migrations | PASS local | `evidence/M3/npm-ci.log`, `lint-verified.log`, `typecheck-final.log`, `build-final.log`, `migrations-final.log`. Root giữ stack/pins, thêm Fuse.js7.5.0; config/schema reference nguyên trạng. |
| M3-U01…07 và regressions | PASS28 unit | [unit-results.json](evidence/M3/unit-results.json); accents/canonical keys, local filters/page10, bounded non-sliding LRU, PT DST23h/25h, CSV/provenance, fixed endpoint/header/redirect-safe provider errors. |
| M3-T11/T12/FALLBACK | PASS backend | [search-integration-results.json](evidence/M3/search-integration-results.json); default empty, <=8 suggestions/100 candidates, artist/accent/fuzzy, real SQL fallback, atomic catalog/version invalidation, sample blocked production. Client debounce/IME còn M5/M7. |
| M3-T13/T14/T15/T16/L1/NEGATIVE | PASS local DO |5 identical→1 search; preserve50/order/title, scoped accent/cursor/variant, restart day19 hit,20d exact miss, metadata-only refresh không extend membership, L1 fixed15m/negative30m. Render10 UI chưa có. |
| M3-T17/PLAYLIST-TTL/ORDINARY/UNAVAILABLE | PASS local DO fixtures | On-demand selected playlists5page cap, ordinary riêng; day19/day20, owner removal cleanup, missing/deleted metadata suppressed/partial; không mirror hoặc actual playlist IDs. |
| M3-T18/THRESHOLDS/UPSTREAM/T19/LEASE/RATE/IDEMPOTENCY | PASS local DO fixtures |100 attempts/101 blocked,80/90 confirmation, quotaExceeded resetPT, failed HTTP/schema/timeout counted/no implicit retries, lease owner/eviction/expiry, concurrent nonce conflict before upstream, bounded rates. |
| M3-HTTP/ROOM-CLOSE/ROOM-EXPIRY/GUEST-GLOBAL | PASS auth/activity | Host/Web/two rooms share query cache/global quota, cross-room403, search activity once, no suggestion activity, post-await close/deadline không resurrect. |
| M3-T35/METRICS | PASS local scope; actual Free PARTIAL | Test-only lower caps, expiry/refs cleanup, databaseSize đo thật local; workload3 requests đo2 hits/1 miss. Không extrapolate production hit rate/storage/Free limits. |
| Schema/Room regressions | PASS40 scenarios | [schema](evidence/M3/scaffold-regression-results.json)12 gồm Search v2→v3 TTL/ref/usage preservation; [room](evidence/M3/room-integration-results.json)28 giữ M2 auth/lifecycle/WS. |
| Catalog CLI | Offline validate PASS; guards expected exit2 | [sample report](evidence/M3/catalog-validation.json):6 accepted nhưng limitedSample=true/production NOT VERIFIED. CSV invalid report, sample quarantine/owner-approval guards chặn trước network. Chưa remote owner import. |
| Browser regression/dev | PASS4 scenarios + smoke | [e2e](evidence/M3/e2e-results.json), [dev-smoke](evidence/M3/dev-smoke.json),7 screenshots; UI vẫn shell, health2.2.0-m3, không native/search UI proof. |
| Secret/fixture scan | Xem kết quả bàn giao | [security-results](evidence/M3/security-results.json); no test binding/classes/clock in Worker graph, không thay toàn T34. |

Các bảng M2/M1/M0 bên dưới là snapshot lịch sử và giới hạn lúc thực hiện; M3 không sửa evidence cũ.

| Test M2 | Kết quả thực | Evidence / giới hạn |
|---|---|---|
| npm ci/lint/typecheck/build/migrations | PASS local, exit0 | `evidence/M2/npm-ci.log`, `lint-final.log`, `typecheck-final.log`, `build-final.log`, `migrations-final.log`; giữ lock/pins/reference schema/config. |
| M2-U01…05 + M1 unit regressions | PASS21 tests | [unit-results.json](evidence/M2/unit-results.json): progress witness bounds, AES-GCM AAD/tamper/key, HMAC pseudonym, cookie/CSRF, streaming8192byte cap và contracts/transport. |
| M2-T01,T02/ENROLL/SAGA | PASS backend | [room-integration-results.json](evidence/M2/room-integration-results.json): Home không create, secret một lần/platform/expiry,5 concurrent same-key creates, collision000123, một room/host, injected crash/reconcile. |
| M2-T03,T04/JOIN-RETRY | PASS backend | 6 concurrent→5 success+1 ROOM_FULL, QR thật qrcode/jsqr round-trip memory, cookie refresh/same request retry cùng slot. Chưa camera/QR consumer UI. |
| M2-T05,T06,HEARTBEAT,ALARM | PASS lifecycle với fake clock |5h accepted-action witness giữ QR/code và guest;3599000active/3600000closed; ping/read không extend; workerd alarm tự deliver không client request. Witness không giả search/player đã triển khai. |
| M2-T07 | PARTIAL product; primitive PASS | Synthetic playback row/protected hook kiểm6 invalid reports và valid progress; official host report route còn503/M4, chưa real advancing video>60m. |
| M2-T08,T09,T10,LEAVE,REVOKEALL,HOST-REVOKE | PASS backend/auth | Close xóa queue/player fixture có dữ liệu, sessions/QR/tickets; old QR/cookie/socket fail; revoke khóa mới; host-only/cross-room403; revoked bearer401. UI confirm/unlock warning thuộc M5–M7. |
| M2-T24,T25,WS-GENERATION,RESTART | PASS local auth/presence |119999vs120000grace; giữ queue/snapshot/reconnect; one-use30s/origin/replay/concurrent ticket/generation; same socket forced hibernate; runtime restart cùng persistence giữ session/QR. Cloud WSS/native chưa đo. |
| M2-IDEMPOTENCY,RATE,CLEANUP,SAGA-TERMINAL,OUTBOUND | PASS local | Close/leave/admin retry, changed-payload409,429/Retry-After, HMAC IP no plaintext,7d tombstone/marker, compensation trước init không resurrect,0 external fetch. |
| M1 schema regression + M2-MIGRATION | PASS11 scenarios | [scaffold-regression-results.json](evidence/M2/scaffold-regression-results.json);3 schemas, v1→latest/v2→v3 bảo toàn dữ liệu/identity, rollback/drift/downgrade, FTS/fallback DO thật, unauth API401 thay503 cũ. |
| M1-E01/E02 chạy lại | PASS4 browser scenarios | [e2e-results.json](evidence/M2/e2e-results.json),7 screenshots dưới `evidence/M2/screenshots/`; health2.2.0-m2, shell M1; không product UI/native PASS. |
| Owner CLI | Help/invalid origin guard đã chạy | `owner-help.log` exit0, `owner-invalid-origin.log` exit2 đúng expected; chưa gọi actual cloud issue/enroll/revoke CLI. API quản trị đã kiểm qua integration. |
| Secret/fixture/native dependency scan | Xem kết quả scan bàn giao | [security-results.json](evidence/M2/security-results.json); không thay thế toàn T34. |

Bằng chứng M1/M0 bên dưới là snapshot lịch sử, không dùng dòng “chưa auth/M2” của thời điểm trước để mô tả code hiện tại.

| Test M1 | Kết quả thực | Bằng chứng / giới hạn |
|---|---|---|
| npm ci, migrations:check, lint, typecheck, build | PASS local, exit0 | `evidence/M1/npm-ci-02.log`, `migrations-final.log`, `lint-final.log`, `typecheck-final.log`, `build-03.log`; lockfile pinned, không force peer. |
| M1-U01…05 | PASS, 16 unit tests | [unit-results.json](evidence/M1/unit-results.json), `unit-final.log`; config/DTO/events/response/transport fail closed. Không auth/lifecycle nghiệp vụ. |
| M1-I01…04 | PASS local SQLite DO | [integration-results.json](evidence/M1/integration-results.json), `integration-final.log`; ba authority/schema riêng, upgrade v1→v2 giữ dữ liệu/idempotent, rollback atomic, drift/downgrade rejected. |
| M1-I05…07 | PASS local SQLite DO | FTS5 có thật ở runtime; forced missing-module branch chỉ mô phỏng lỗi capability, queries/index fallback vẫn trên DO thật, bound100/long prefix; lỗi storage khác không fallback. |
| M1-I08…10 | PASS local | health thật + headers/Origin403, API/WS503, public test404, SPA/static routing; ASSETS fixture trong integration, assets build thật kiểm bằng browser/dev smoke. |
| M1-E01-web/tv/windows, M1-E02 | PASS, 4 browser scenarios | [e2e-results.json](evidence/M1/e2e-results.json), [ảnh](evidence/M1/screenshots/web-390.png); widths390/768/1440 Web,1280/1920 TV,1280 desktop. Health thật, loading/error/retry/keyboard/focus; TV/Windows chỉ renderer trong Chrome, không native. |
| Dev entrypoint | PASS local | [dev-smoke.json](evidence/M1/dev-smoke.json): cùng script của npm run dev, health/assets200, dừng đúng process của runner. |
| M1 secret/dependency/fixture isolation scan | PASS trong phạm vi scan | [security-results.json](evidence/M1/security-results.json); T34 vẫn PARTIAL, native/auth/rate chưa có. |
| build:tv | PASS assets only | `evidence/M1/build-tv.log`; target69, không WGT/signing/physical playback. |
| package:win / deploy:staging default | BLOCKED đúng gate, exit2 | `package-win-gate.log` / `deploy-staging-gate.log`; chưa bộ cài M6, không deploy khi chưa được phép. Không tính thành công packaging/deployment. |
| GitHub Actions CI | NOT RUN | `.github/workflows/ci.yml` có lint/typecheck/unit/build/integration/e2e/security; chưa push và mạng GitHub đang bị chặn. Vì docs07 yêu cầu CI green, chưa tuyên bố toàn G1 PASS. |

Bằng chứng M0 dưới đây giữ nguyên phạm vi spike và thời điểm chạy; các phát biểu “chưa monorepo/ứng dụng” chỉ mô tả artifact M0.

| Test M0 / acceptance liên quan | Kết quả thực | Bằng chứng / phạm vi |
|---|---|---|
| Toolchain/build/strict typecheck | PASS local | `spikes/m0/evidence/npm-ci-02.log`, `typecheck-final-02.log`, `browser-target69.log`, `scripts-check.log`; lockfile pinned. Chưa có G1/CI/monorepo. |
| M0-TOOLCHAIN-01, M0-SCHEMA-01, M0-RUNNER-01 | PASS offline/local | [offline-audit.json](../spikes/m0/evidence/offline-audit.json); `recheck-audit.log`, `recheck-runner.log`. Phiên bản cài khớp pins/lock, schema sinh khớp nguồn, cổng bận không dùng nhầm/dừng server khác. |
| M0-DO-01…05 | PASS local | [integration-results.json](../spikes/m0/evidence/integration-results.json): ba schema riêng, migration1,12 commits đồng thời/rollback,FTS/index fallback,alarm,restart persistence. Không phải room lifecycle/auth tests. |
| M0-WS-01…02 / nền cho FR13 | PASS local | [hibernation-results.json](../spikes/m0/evidence/hibernation-results.json): same socket qua forced Miniflare eviction, instance mới/attachment còn; local WS và reconnect; cloud WSS chưa thử. |
| M0-UI-01…04, M0-SEC-01…02 | PASS trong scope M0 | [browser-results.json](../spikes/m0/evidence/browser-results.json); ảnh390/1280/1920, keyboard/export/WS, no-video fail closed,0 upstream, CSP/Origin guard. Không phải TVremote/product UI/auth acceptance. |
| Heuristic secret scan / T34 partial | PASS trong phạm vi scan | [security-results.json](../spikes/m0/evidence/security-results.json); đọc repo text/bundle/log, không secret files/dependencies/binary; product role/rate/token chưa có. |
| M0-PLAYER-WEB-01 | BLOCKED | [youtube-results.json](../spikes/m0/evidence/youtube-results.json), [ảnh attempt](../spikes/m0/evidence/m0-youtube-attempt.png): thử video mẫu official sau owner cho phép; request thật bị `net::ERR_CONNECTION_RESET`, chưa tới ready/play/ended/sound/153. |
| M0-ELECTRON-01 | BLOCKED | [electron-results.json](../spikes/m0/evidence/electron-results.json), `electron-binary.log`, [network.json](../spikes/m0/evidence/network.json); không tải được binary GitHub nên chưa launch/identity/playback. |
| T27 / native TV | BLOCKED — owner hoãn | Owner đã cung cấp UA55TU8100KXXV và firmware; [SDK/target](../spikes/m0/TV_TARGET.md): dự kiến2020/Tizen5.5/Chrome69. Chưa có TV để đo engine hoặc chứng minh SDK/appID/cert/WGT/actual playback. |
| Actual cloud/quota/HTTPS/WSS/T35 | OWNER-REPORTED OK / NOT TESTED | Owner báo cloud OK; chưa có endpoint/log/actual quota evidence hoặc staging authorization trong lần làm việc này. Không deploy hoặc gọi Data API thật. |

Lệnh đã chạy, exit code và timestampUTC nằm trong `spikes/m0/evidence/commands.jsonl`; log lỗi ban đầu giữ lại và báo cách sửa tại `REPORT.md`. Git SHA **N/A**, pack không có `.git`, có [SHA256 inventory](../spikes/m0/evidence/inventory.json). Chưa init/push Git. Không coi audit/build PASS là hardware PASS.

## Decisions / unresolved
Xem [ADR-0001](../spikes/m0/ADR-0001-host-surface.md), [TV_TARGET](../spikes/m0/TV_TARGET.md), [sources](../spikes/m0/SOURCES.md) và [kế hoạch](../spikes/m0/PLAN.md).

- Chọn Node24.18.0 LTS, versions M0 pinned; targetJSChrome69 theo model-year Samsung, không cam kết firmware thực. Studio6.1 Windowsx64 + TVExtension10.0.0 + Certificate>=2.0.73 đã chọn theo quyền owner cho chọn công cụ, chưa cài.
- HTTPS host surface là candidate nếu local không đạt Referer; ADR còn PENDING. Không giả registered appID; NSIS/AUMID chưa chứng minh Windows package identity theo tài liệu YouTube.
- GitHub và YouTube reset kết nối trong môi trường chạy test; owner xác nhận Wi-Fi công ty chặn và hoãn truy cập. Giữ TLS/CSP/security, không thử vượt chính sách mạng; test lại khi môi trường cho phép, không ghi ready/play/153 hay hardware PASS chưa quan sát.
- Owner đã yêu cầu riêng M1, M2 rồi M3. **Không có quyền M4/deploy/push/đăng ký/paid upgrade**. Dừng sau M3; giữ G0 BLOCKED, CI G1 NOT RUN và toàn G2 PARTIAL; không triển khai player M4 hoặc UI milestones để đổi nhãn nghiệm thu khi chưa được yêu cầu.
- Config/cache/lifecycle/permissions V2.2 và schema gốc giữ nguyên. Seed6 dòng vẫn là mẫu; catalog/playlist/quota/account còn chờ xác minh. Không có service purchase/upgrade/production/WGT/EXE release.

# M4 — Báo cáo queue/player/realtime

**08/12/2026, Asia/Saigon. Chỉ M4 theo yêu cầu riêng của owner; dừng trước M5.** Owner sẽ tự thêm YouTube và Cloudflare sau dự án. Đã triển khai backend queue/player-report, client reconnect, official IFrame adapter và shared playback surface. Main apps vẫn shell M1; chưa sản phẩm karaoke hoàn chỉnh.

**Local checks PASS:46 unit,89 DO integration và8 browser scenarios. Gate M4 acceptance PARTIAL:** actual YouTube/sound/progress>60m, registered native identity, WGT/EXE và cloud HTTPS/WSS chưa kiểm. T07 có fake61m qua HTTP thật, không actual video proof. G0 BLOCKED/partial, G1 CI remote NOT RUN, toàn G2/G3/G4 chưa đạt. Không deploy/push/nâng plan/mua dịch vụ/đăng ký hoặc chạy actual Data API. Không thay defaults, kiến trúc, quyền hay TTL để vượt gate.

## 1. Kết quả triển khai

- RoomDO authoritative một current +100 waiting, item UUID cho từng lượt kể cả trùng video. FIFO/add first/remove waiting/move/priority/playNow confirmed/skip/pause/resume thật, reducer thuần trong transaction; vị trí UNIQUE reindex bằng offset. Xóa played/skipped/removed/old current, không history.
- UUID scoped actor, hash parsed payload, durable pending bind trước metadata await + in-isolate single-flight, atomic mutation/ACK receipt. Optional HTTP Idempotency-Key phải trùng body. Duplicate same key giữ outcome/version, khác payload409; expectedVersion và expectedPlaybackId enforce, conflict có safe snapshot. Recheck session/host/deadline sau await; close/revoke trong khi fetch không tạo late mutation.
- Server xác minh metadata/status thông qua SearchQuotaDO verified-video: snippet status unknown phải ordinary videos.list, cached fresh true dùng lại, không search để thêm/phát. Thiếu key/dữ liệu/ordinary budget fail closed. Queue metadata hết20d bị xóa trước snapshot/on alarm, không trả stale hoặc tự drain; selected item cần chọn lại khi hết hạn. Không bịa embeddability của migration legacy.
- Host reports actual adapter observations theo generation/playbackId/instructionId, UUID/hash dedupe. Desired khác observed; ACK không fake playing. Clamp/finite/plausibility, recent host/visible và≥30s progressing mới gia hạn room60m. Heartbeat/poll/typing/reconnect/stale/paused/error không gia hạn. Sub30s non-material report không rewrite playback/broadcast mỗi tick.
- ENDED/skip compare-and-advance atomic, sự kiện cũ không bỏ thêm bài. Definite100/101/150 tối đa2 auto advances; lần tiếp theo giữ current/error/paused đợi host.153/2/5/network/autoplay blocked không drain. Error giữ qua callback paused, manual retry chủ động mới re-cue. Shared cache phải ACK definite invalidation trước destructive transaction; shared lỗi503 giữ current, report retry không bị ghi giả thành công.
- Native WS tickets/attachments/generation của M2 giữ nền; thêm RoomApiClient/RoomRealtimeClient typed HTTP + WSS lifecycle, initial ping/heartbeat chỉ presence, timeout, jitter1–30s, ticket mới + GET snapshot khi reconnect/gap. Lower/older events bị bỏ, same-version newer observedAt được merge. Không queue/replay commands offline, terminal/takeover xóa controller state/no auto-join; Web cleanup read nhận terminal cookie-clear.
- OfficialPlayer chỉ public IFrame API, one iframe/doc, HTTPS actual origin/referrer, controls/ads/branding giữ nguyên. CUED gate/playing witness trước ENDED, autoplay attempt bounded/instruction, real host gesture, visibility/viewport/offline pause, sticky errors. Shared host surface ticker/room trên video, controls/status/errors ngoài iframe. Host-only CSP allowlist, Web không player import hoặc frame permission. Không dựng full launcher/queue/search/device UI của M5–M7.

Quyết định/retention/source refs: [ADR-0005](ADR-0005-M4-PLAYBACK.md). Tái hiện/API/native integration: [M4_SETUP](M4_SETUP.md). FR/module: [09_TRACEABILITY](09_TRACEABILITY.md).

## 2. Danh sách file sửa và lý do

[changed-files.json](evidence/M4/changed-files.json) liệt kê **từng file** created/modified cùng lý do và before/after SHA256, đối chiếu [baseline M3](evidence/M4/baseline-M3-inventory.json). Source pack không Git commit, Git SHA N/A; không tự init/push. [inventory](evidence/M4/inventory.json) ghi actual versions/source/build hashes; [summary](evidence/M4/summary.json) đối chiếu artifacts lúc bàn giao. Original specs01–08/config/reference/seed/prompts/UI images và migrations v1–3 giữ nguyên. Evidence M0–M3 không bị ghi lại.

| File / nhóm | Lý do |
|---|---|
| `packages/core/src/{queue,index}.ts` | Reducer queue/start/advance, typed faults và build version2.2.0-m4 |
| `packages/contracts/src/index.ts` | Optional conflict snapshot, Desired type, instruction/error report fields và mapping runtime strict |
| `apps/worker/migrations/room/0004_queue_player.sql`, manifest, storage/migrations.ts | Additive Room v4 metadata status/runtime/intent/report receipt; không sửa checksum cũ |
| `apps/worker/src/authority/room.ts` | Commands/report authority, metadata handoff/rechecks, atomic queue, error/progress/receipt/caps/cleanup |
| `apps/worker/src/authority/search.ts` | Private verified-video và definite unavailable cache invalidation, ordinary budget |
| `apps/worker/src/{http,service,index}.ts` | Safe conflict snapshot forwarding, translated player/queue errors, UUID header guard, host CSP |
| `packages/api-client/src/{index,room,realtime}.ts` | Typed no-auto-retry HTTP, bounded response/timeout, WSS reconnect/resync/terminal, CSPRNG UUID compatible browser path |
| `packages/player/src/{index,official,session}.ts` | Production official adapter + observed/session integration, không production fake export |
| `packages/host-ui/src/{playback.tsx,playback.css}` | Reusable actual host surface/controls; export subpath riêng, không đưa player vào Web |
| `packages/{player,host-ui}/package.json`, root package/lock | Workspace edges và M4 version; không thêm external dependency hoặc đổi SDK |
| `scripts/vite-shared.ts` | Official host script/frame/connect CSP allowlist, Web không frame player |
| `tests/unit/playback.test.ts`, `tests/fixtures/player.ts` |18 meaningful reducer/API/WS/session tests, explicit synthetic adapter test-only |
| `tests/integration/{worker,m2-worker,m4-worker}.ts` | Room v3→v4 upgrade fixture, expected error logging, private clock/socket/fault instrumentation; prod không import |
| `scripts/{playback-integration,playback-e2e}.mjs`, `tests/browser/m4-harness.{tsx,css}` |22 actual DO scenarios +4 browser fixture flows, clear no-real-media labels, no public fixture endpoints |
| `scripts/{integration,scaffold-integration,room-integration,search-integration,e2e,dev-smoke,local-worker,record,inventory,security}.*`, vitest.config.ts, CI workflow | Root suites/evidence M4, v4 expected schema, old deferred503→real stale409 regression, source/CSP/fixture scans; remote CI chưa chạy |
| `README.md`, docs M4/ADR/status/traceability | Current scope, commands, proof boundaries, blocker reproduction and next prompt |
| `docs/evidence/M4/**` | Logs/exit/timestamps/results/ảnh/SHA và baseline; giữ failures để audit |

## 3. Commands và kết quả thực

Windows11 x64, Node24.18.0 LTS/npm11.16.0, TypeScript6.0.3, React19.3.1, Vite8.4.1, Hono5.0.0, Wrangler4.171.1, Miniflare5.20261203.0-beta/workerd1.20261203.1 như M3. Chrome headless thực dùng installed channel; native SDK/browser engine chưa thay bằng kết luận từ Chrome. `npm ci` cài266/audit277,0 vulnerabilities tại thời điểm chạy; node-domexception deprecation warning giữ trong log. Không thay Free tier/account.

[commands.jsonl](evidence/M4/commands.jsonl) là exact executable/arguments/cwd/start/end UTC/exit/log, không chỉ danh sách dự kiến. Client date/timezone là08/12/2026 Asia/Saigon; epoch1900000000000 trong DO tests là fake clock rõ nhãn. Các log bên dưới ở `docs/evidence/M4/`.

| Command | Exit | Evidence |
|---|---|---|
| `npm install --package-lock-only --ignore-scripts` |0| `lockfile.log`; cập nhật workspaces/version, không thêm external package |
| `npm ci --include=optional` |0| `npm-ci.log`, warning/audit thật |
| `npm run migrations:check` |0| `migrations-final.log`; caption cũ nói M1/v1→v2, thực manifest Room4/Search3/Directory3 được check và DO upgrade test riêng |
| `npm run lint` |0| `lint-generation.log`/`lint-handover.log`; gồm scripts cuối và generation fence |
| `npm run typecheck` |0 sau sửa| `typecheck-verified.log`; `typecheck-02.log` exit1 giữ lỗi TS ban đầu |
| `npm test` |0| `unit-verified.log`,46 tests; `unit-final.log` trước đó44 tests |
| `npm run build` |0| `build-verified.log`; Worker M4 +3 client shells +Electron main/preload; console M1 nói shell, không WGT/EXE/install proof |
| `npm run test:integration` |0| `integration-final.log`,89 cases:13 schema +28 M2 +26 M3 +22 M4 |
| `node scripts/playback-integration.mjs` |0 sau sửa| `playback-04.log`19 cases tại thời điểm đó; root final chạy22 cases mới nhất. `playback-01…03` exit1 còn giữ |
| `node scripts/room-integration.mjs` |0| `rooms-01.log`,28 M2 regressions |
| `node scripts/scaffold-integration.mjs` |0| `schema-01.log`,13 cases gồm v3→v4; root final chạy lại cùng assertions |
| `npm run test:e2e` |0| `e2e-generation.log`,4 shell +4 M4 cases trên client mới nhất; screenshots fixture không actual player |
| `node scripts/playback-e2e.mjs` |0 sau sửa| `player-visual-verified.log`4 cases mới nhất, chờ fixture frame load/raster trước ảnh; `playback-browser-11.log`4 cases trước đó. Initial01…06/08…10 failure logs còn giữ;07 là một case filtered, không coi là full suite |
| `node scripts/dev-smoke.mjs` |0| `dev-smoke.log`, actual dev entrypoint health/assets200, dừng process mình tạo |
| `npm run test:security` |0| `security-verified.log`/`security-results.json`;380 files scanned,0 findings; source/bundle/CSP heuristic, không native platform PASS |
| `npm run inventory` |0| `inventory-final.log`/`inventory-verified.log`/`inventory.json`; source/build/version SHA256 |

Không chạy `wrangler deploy/login`, actual Data API hoặc live YouTube video, Samsung registration/WGT sign/install, NSIS installer, push/GitHub CI hoặc paid upgrade. Không chép secret vào argv/report.

### Các lỗi phát hiện và sửa

1. TypeScript generic response narrowing không suy ra nhánh Zod generic envelope; tách parse strict success envelope/data và failure schema, không cast body thành trusted DTO. DOM/Worker shared typings không nhận `head.append(script)`; đổi appendChild. Typecheck strict giữ nguyên và chạy lại PASS.
2. Integration đầu chạm rate limit vì fake clock chỉ đổi Room, Directory host-auth vẫn ở cùng phút sau>180 calls; tiến độ test nay đồng bộ clock authority trong ca61m rồi restore. Report lỗi được pace dưới4/s, không nới production rate. WS tests chờ actual initial ping/response trước takeover/close; forced eviction khai báo hibernate rõ. Không hạ auth/close expectations; server socket count/generation và peer-close được quan sát.
3. Browser fixture đầu tạo current position-1 bị runtime snapshot validator reject; sửa fixture thành0. `navigator.userActivation` bị tác động bởi automation evaluation nên fixture autoplay cần event trusted pointer/keyboard rõ ràng; đây là **simulated block policy**, không bằng chứng Chrome/YouTube thực chặn. Fixture scripts/embed đều intercept, không real media.
4. Pointer action đầu khi controls nằm ngoài viewport không tạo input events trong một số lượt automation; ghi input traces/failure screenshot. Final E01 kiểm click thật khi controls trong viewport1100px rồi chụp1280×720/1920×1080; E02 kiểm focus/Enter thật và mouse pause/resume/skip, E03 keyboard retry. Không gọi đây là remote/fullscreen/native focus PASS hoặc giấu scroll của component chưa final TV UI.
5. Lỗi sản phẩm thật: sau153/network error, lệnh pause làm callback paused xóa mất diagnostic; adapter/backend nay latch error đến explicit retry, browser E03 và DO T23 kiểm lại. Coalescing pending blocked có thể nuốt actual playing/error mới hơn; chỉ giữ pending ended/error ưu tiên, U14 kiểm ready-in-flight→blocked→playing không mất observation.
6. Definite invalidation ban đầu best-effort sau advance; đã chuyển thành awaited Shared ACK trước SQL destructive commit. Fault injection INVALIDATION kiểm503 giữ current và không ghi receipt thành công, retry cùng report advance một lần. Không thêm queue-history/outbox kéo dữ liệu sau close.
7. Rà soát client cuối phát hiện host cũ có thể auto reconnect khi WS báo STALE_PLAYBACK, hoặc HTTP resync nhận generation của host mới trước close frame. Client nay coi stale WS là terminal, bind generation theo initial WS snapshot và chỉ online sau cả WS+HTTP resync. U17/U18 kiểm không có reconnect takeover loop hoặc nhận generation của host khác. Sau sửa đã chạy lại46 unit, typecheck/lint/build và8 browser cases; Worker backend không đổi so với lượt89 integration, đối chiếu SHA trong [worker-continuity](evidence/M4/worker-continuity.json).

Failure logs/ảnh còn ở evidence, không đổi thành PASS. Final result JSON chỉ từ lượt chạy thành công cuối; filtered debug run không đại diện tất cả tests.

## 4. Test IDs và bằng chứng

| Gate/test IDs | Quan sát | Scope/status |
|---|---|---|
| T20 / M4-T20,VERSION,LIMIT | Host+2 Web đều thao tác queue;3 socket snapshots khớp; duplicate video khác item; stale version trả safe snapshot;100 waiting riêng current, concurrent final slot1 winner | PASS local real DO/HTTP/WS; full UI queue còn M5–M7 |
| M4-IDEMPOTENCY,HELD,ASYNC-REVOKE |5 same UUID→1 item/metadata call; changed payload/cross-route409 trước fetch; eviction retry ACK cũ; revoked guest trong await không commit | PASS authority, no exactly-once external request across crash claim |
| T21 / T21,DUPLICATE,PLAYNOW | Concurrent skip+ENDED1 advance; old report409; duplicate ACK không pop thêm; playNow confirm/compare; old current row xóa | PASS fake observations + real DO transactions |
| T22 / T22,U03,U13,U16 | ACK desired paused không đổi observed playing; old instruction/generation reject, takeover đóng old socket; invalid error mapping reject | PASS backend + adapter fixture, no physical playing claim |
| T07 / T07,HEARTBEAT,PROGRESS-THROTTLE |122 reports30s fake61m qua API thật giữ room; implausible/hidden reject; paused exact idle closes; pings/stale không gia hạn; sub30s không position/broadcast write | PASS local lifecycle/report; **T07 actual video>60m PARTIAL/NOT TESTED** |
| T23 / T23,INVALIDATION,E01,E03 |100/101/150 chỉ2 auto advances rồi hold;5/153/network/blocked không drain; sticky153, explicit retry; Shared failure giữ current | PASS fixtures; real video/account/network behavior chưa kiểm |
| T24–25 / AUTH,T24,T25,RESTART,U06–12/U15/U17–18,E04 | One-use/origin/revoke regressions; auth every command/message, hibernate same socket, grace120s, bound generation/no takeover retry loop, no stale offline commands/ENDED; close xóa queue/credentials/receipts, actual runtime restart giữ active state | PASS local native WS + browser fixtures; cloud TLS/WSS chưa kiểm |
| M4-METADATA,TTL | Missing/client forged metadata reject; fresh status metadata reused ordinary; error outcome không implicit retry;20d exact row purge không drain | PASS fixture provider/parser/cache + real Room storage |
| M4-MIGRATION | Room v3→v4 giữ title/fetchedAt/current playback/paused position/generation/command, embeddable null được giữ thay vì bịa | PASS real local SQLite DO, v4 apply idempotent |
| T33–34 / security | Source/production graphs no test mocks/routes, no ad/media/internal player APIs; strict host-only CSP/no Web player, Electron security flags, no prohibited native driver, heuristic credential scan | Source/local scope; **PARTIAL full native/security/policy acceptance**, không YouTube certification |

[22 M4 results](evidence/M4/playback-integration-results.json), [46 unit](evidence/M4/unit-results.json), [schema13](evidence/M4/scaffold-regression-results.json), [room28](evidence/M4/room-integration-results.json), [search26](evidence/M4/search-integration-results.json), [browser player4](evidence/M4/playback-e2e-results.json), [shell4](evidence/M4/e2e-results.json). Fixture provider counts đi kèm từng M4/M3 scenario; M4 không search calls. Snapshot test đo1491 UTF-8 bytes ở queue nhỏ và35794 bytes/100 waiting; không production p95/Free benchmark. Report throttling không đồng nghĩa0 receipt/rate writes; vẫn có bounded24h dedupe data.

## 5. Screenshots và kiểm UI

Đã mở/kiểm trực quan cả11 ảnh final (4 player fixture +7 shell). Ảnh player có nhãn fixture rõ: [player1280](evidence/M4/screenshots/player-fixture-1280.png), [player1920](evidence/M4/screenshots/player-fixture-1920.png), [153](evidence/M4/screenshots/player-fixture-153.png), [offline](evidence/M4/screenshots/player-fixture-offline.png). Frame HTML chỉ hiển thị dòng **TEST FIXTURE**, không lyrics/video/âm thanh thật. E01 đo rect xác nhận ticker trên và controls/status phía dưới iframe, một iframe, minimum viewport, không horizontal clipping. Các ảnh fullPage có controls dưới fold ở720p/1080p; fitting H06 toàn màn hình/focus navigation còn M5, không claim T26 PASS.

Shell regression: Web390/768/1440, TV1280/1920, Windows1280 và offline dưới cùng folder. Đây là UI build thật nhưng vẫn ghi BẢN KHUNG M1/health2.2.0-m4. Không fake QR/catalog/video trong launcher. `M4-E01-failure.png`, `M4-E03-failure.png`, startup-failure và các log cũ phục vụ chẩn đoán, không screenshot nghiệm thu final. Tất cả ảnh spec14 đã đọc/so sánh, không dùng reference-original làm chức năng cũ.

## 6. Phần chưa hoàn thành / blockers / tái hiện

| Blocker/verification | Cách thực hiện khi owner sẵn sàng |
|---|---|
| YouTube/key/catalog/playlist thực | Owner cấu hình secret/API permissions và duyệt data theo M3_SETUP. Chạy ít deliberate search/videos/playlist requests trên môi trường được phép, ghi actual Console delta/coverage. Thiếu key hiện fail closed, không sample success. |
| Physical player T07/T23/T27/T29 | Owner chọn video được phép, kiểm actual image/sound/ready/play/paused/ENDED/autoplay/error và>60m, model/firmware/registered identity/referrer. WGT/EXE certified surface chưa có; Chrome fixtures không thay thế. |
| Cloud HTTPS/WSS/Free/CI | Owner cấu hình account và cho phép deployment sau; kiểm origin/ticket/cookie/reconnect/storage/read/write/p95/quotas. Không suy từ local bytes/counters thành production Free PASS hoặc0đ mọi tải. Git source pack N/A, CI chưa remote run. |
| Full UI M5–M7 | Nối actual create/continue/queue/search/native credential store/lifecycle, TV remote/IME/safe area/fullscreen, Windows installer/mouse/key và Web responsive. Shared playback surface là module thật để nối, main apps hiện chưa là flow sử dụng hoàn chỉnh. |
| Native JS/referrer | Target69 build giữ nguyên nhưng SDK/model thật cần test. file/opaque origin bị reject; chọn authenticated HTTPS native surface khi được kiểm, không spoof khác app hoặc tắt TLS/CSP/webSecurity. |

Tái hiện local bằng [M4_SETUP](M4_SETUP.md) và exact commands log. Unknown cloud/native conditions vẫn PARTIAL/BLOCKED theo gate, không tự yêu cầu owner gửi key hay xác nhận thêm để làm local. Lint/typecheck/build/unit/DO/browser hiện không còn failure ở final runs. Không bắt đầu M5.

Prompt tiếp theo đề xuất: `prompts/05_M5_TV_APP.md`, chỉ thực hiện sau yêu cầu riêng của owner. Deployment/registration/paid actions vẫn chưa được cho phép.

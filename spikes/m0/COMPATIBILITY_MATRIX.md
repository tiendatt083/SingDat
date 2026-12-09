# Ma trận tương thích M0

08/12/2026, Windows11 x64, Node24.18.0 LTS/npm11.16.0. Git SHA: N/A — source pack không có `.git`; [inventory](evidence/inventory.json) thay bằng SHA256 theo file. PASS dưới đây chỉ áp dụng phạm vi ghi rõ; **G0 tổng thể: BLOCKED**.

Owner bổ sung firmware `T-NKLUABC-2743.0, A2811712/011300, BT-S`; hoãn TV và thử GitHub/YouTube do điều kiện thiết bị/mạng công ty. App/cloud được owner báo OK, chưa có phép thử trực tiếp bổ sung. Xem [OWNER_UPDATE](OWNER_UPDATE.md); không chuyển các dòng BLOCKED thành PASS.

Đã rà soát và chạy lại phần local theo [M0_RECHECK](M0_RECHECK.md); bảng dưới tham chiếu canonical result files mới nhất. Kết quả trước được giữ ở `evidence/before-m0-recheck/`.

| Hạng mục / test ID | Trạng thái | Quan sát thực / evidence | Còn thiếu |
|---|---|---|---|
| Toolchain/install/strict TS/build | PASS local | `npm-ci-02.log`, `typecheck-final-02.log`, `scripts-check.log`, `browser-target69.log`; pinned lockfile | G1/monorepo/CI chưa triển khai |
| M0-TOOLCHAIN-01 / M0-SCHEMA-01 installed versions/provenance | PASS offline | `offline-audit.json`, `recheck-audit.log`; installed packages khớp pins và lock, native workerd/TypeScript hiện diện, 3 SQL sinh khớp schema gốc | Electron npm package có nhưng binary thiếu; chrome69 build target chưa là runtime hardware evidence |
| M0-RUNNER-01 port collision | PASS local | `recheck-runner.log`; cổng bận bị từ chối trước spawn, server đã có không bị dừng | Không phải host room auth hoặc platform test |
| M0-DO-01 schema/migration tách ba DO | PASS local | `integration-results.json`: bảng Directory/Room/Search không trộn, migration v1 | Migration upgrade ứng dụng ở M1 |
| M0-DO-02 transaction/rollback/concurrency | PASS local | 12 commits nhận đúng các counter liên tiếp, rollback 0 row | Không phải test5 phiên hay room saga |
| M0-DO-03 FTS5 và fallback | PASS local | MATCH trả fixture, indexed range dùng `catalog_title_idx`, LIMIT100, xóa fixture | Catalog/fuzzy/import/provenance thật ở M3 |
| M0-DO-04 alarm | PASS local | Alarm thực workerd ghi SQL sau schedule; không fake clock | Room TTL60m chưa được viết/test |
| M0-DO-05 restart/persistence | PASS local | Counter và migration v1 tồn tại sau dừng/chạy lại Wrangler | Không phải lifecycle ứng dụng |
| M0-WS-01 native WS API/reconnect | PASS local | 2 kết nối, auto-response ping/pong, attachment sequence, no Socket.IO | Auth ticket/rate/product WS ở M2/M4 |
| M0-WS-02 hibernation/reconstruction | PASS local | `hibernation-results.json`: ép eviction trong Miniflare, cùng socket, instanceId khác, sequence1→2 | Cloud natural eviction/cost chưa đo |
| M0-UI-01…04/CSP M0-SEC-02 | PASS local | `browser-results.json`; ảnh390/1280/1920; disabled khi thiếu config,0 upstream, WS thật, export/focus; Chromium chặn inline script | Chrome hiện hành, không TV69 hay product UI |
| M0-SEC-01 Origin/header guard | PASS local | foreign/missing/null Origin và mutation thiếu header đều403 | Không phải auth/rate/CSRF product acceptance |
| Heuristic secret scan | PASS trong scope scan | `security-results.json`; repo text/generated/evidence, không findings | T34 đầy đủ còn role/rate/tokens/bundles ứng dụng; secret files/dependencies/binary không đọc |
| M0-PLAYER-WEB-01 official YouTube attempt | BLOCKED | `youtube-results.json`, `m0-youtube-attempt.png`: request IFrame API thật, Referer origin localhost, `net::ERR_CONNECTION_RESET` | Chưa tới ready/embed/play; không kết luận153/autoplay/ended/âm thanh |
| M0-ELECTRON-01 local packaged surface | BLOCKED | `electron-binary.log`, `electron-test-01.log`, `electron-test-02.log`, `network.json`: binary GitHub chưa tải được,ECONNRESET | Chưa chạy Electron; chưa có ảnh local Electron hay installed identity |
| TV target/SDK selection | PASS tài liệu, hardware BLOCKED | `TV_TARGET.md`, owner model UA55TU8100KXXV và firmware đã báo; dự kiến2020/Tizen5.5/Chrome69; Studio6.1+TV10.0.0+Certificate>=2.0.73 | Chưa đối chiếu firmware/UA trên thiết bị; SDK install/certificate/appID/sign/install chưa xác minh |
| T27 signed WGT + sound/video | BLOCKED | Chỉ có trang spike/code target và runbook | Chưa có TV kết nối, signed WGT/app identity; remote/IME/TLS chưa thử |
| HTTPS hosted/native identity + WSS | BLOCKED | `ADR-0001-host-surface.md`, `README.md` | Chưa có staging được phép/URL/auth/account, không deploy spike |
| Free tier/API quota actual | BLOCKED tài khoản | `SOURCES.md` đối chiếu tài liệu public | Dashboard account/quota chưa xác minh, chưa gọi Data API |
| T34 platform constraints | PARTIAL, chưa nghiệm thu | CSP/Origin/sandbox source/secret scan M0 có evidence; native identity vẫn mở | Product role/rate/token và platform runtime chưa đủ |
| T35 benchmark | NOT TESTED | Chưa có tải thật hay account metrics | Không suy từ12 increments thành chi phí/throughput production |

T01–T26, T28–T33, T35–T36: **NOT TESTED ở mức nghiệm thu sản phẩm**. T27 BLOCKED; T34 PARTIAL/BLOCKED. Các subtest M0 có ID riêng để tránh chuyển nhầm PASS cục bộ thành PASS acceptance.

# M5 — Compatibility và acceptance TV

Ngày 08/12/2026, Asia/Saigon. [Preflight thực](evidence/M5/tv-preflight.json), [báo cáo](M5_REPORT.md). Không có Git commit trong source pack; inventory SHA256 thay chứng cứ provenance.

| Hạng mục | Bằng chứng hiện tại | Trạng thái và giới hạn |
|---|---|---|
| Model/firmware | UA55TU8100KXXV; T-NKLUABC-2743.0, A2811712/011300, BT-S, owner cung cấp | OWNER-REPORTED; không đo engine/UA thật |
| Target | M0 chọn Tizen5.5/Chromium69; Vite/JS/CSS target69 | BUILD PASS; không có engine69/TV runtime test |
| SDK/certificate | `tv-preflight.ps1`: CLI/sdb không trên PATH, SDK chuẩn không thấy, profile chưa cấu hình | BLOCKED signing/SDK validation; không tìm/quét private cert |
| H00–H08 | Built React UI + actual local RoomDO/DirectoryDO/SearchQuotaDO; metadata/player fixtures có nhãn | LOCAL BROWSER evidence; xem tv-e2e-results.json |
| Remote/IME/focus | Mũi tên/Enter/Esc, Done code65376, composition/cancel, modal/restore trong Chrome Windows | T26 PARTIAL; physical Samsung remote/IME chưa kiểm |
| 720p/1080p | Actual UI screenshots, safe colors/focus/scroll, player/control bounding checks | Browser UI evidence; không screenshot thiết bị thật |
| QR/code | Encoder QR thật, decode bằng jsQR rồi join local DO; mã 000123 giữ số0 | LOCAL PASS; scan camera/khoảng cách TV BLOCKED |
| Playback | Official adapter + intercepted script/embed, real browser trusted key + observed report tới DO | T27 BLOCKED actual sound/video/YouTube compatibility |
| Origin/referrer | HTTPS-only official adapter, same-origin host API; file/opaque fail closed | Native surface PENDING ADR-0001; không giả Referer, không cho Origin null |
| Hosted/native API | Giới hạn Samsung đã ghi ADR-0006; không tự chuyển surface | BLOCKED decision/device proof; không hứa hosted dùng đủ Tizen API |
| WGT manifest/icon | Template least privilege, origin/SDK-ID validation, original512pxPNG; package test fixtures | LOCAL SOURCE CHECKS; không signed WGT hay install PASS |
| Storage/reboot | Ciphertext + non-extractable CryptoKey IndexedDB, browser reload recover active room | T36 PARTIAL; firmware/TV reboot/update/retention BLOCKED |
| Standalone | UI search/control/admin không cần Web/laptop trong test | T28 BLOCKED physical laptop-off + cloud |
| Cloud/TLS/WSS/quota | Local Miniflare DO + browser WS bridge, actual provider calls0 | BLOCKED live verification; owner tự cấu hình sau |
| Security/policy | Source/bundle/CSP/fixture/secret heuristic scan | T33/T34 local scope; không chứng nhận native/store/policy |

**Gate M5: PARTIAL / BLOCKED physical/native, không product-ready.** Các bước owner để tái hiện/đóng gate tại [M5_SETUP](M5_SETUP.md). Giữ nguyên toàn bộ blockers M0/G0; UI automation không chuyển T27/T28/T36 thành PASS.

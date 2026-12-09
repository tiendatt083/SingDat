# M6 — Compatibility và acceptance Windows

Ngày09/12/2026 Asia/Saigon; timestamp thô trong evidence là UTC. Chỉ M6. **Gate chưa đạt: không có bộ cài EXE, hash hoặc native playback evidence.**

| Phép kiểm | Kết quả đã quan sát | Evidence và giới hạn |
|---|---|---|
| OS/toolchain | Windows11 Home Single Language10.0.26300 x64; Node24.18.0/npm11.16.0 | [preflight](evidence/M6/desktop-preflight.json); đây là build machine có Node, không clean machine |
| npm reproducibility | `npm ci --include=optional --offline` exit0; lockfile giữ pins | [commands](evidence/M6/commands.jsonl); offline npm output không thay fresh audit |
| Shared host | UI Windows build thật; mouse, search, QR, queue, thiết bị, đóng phòng và reconnect nối broker/DO | [6 browser cases](evidence/M6/desktop-e2e-results.json); IPC/memory vault/player/upstream/WS transport là test fixture, không Electron/DPAPI |
| Unit và server regression |59 unit,94 DO scenarios | [unit](evidence/M6/unit-results.json), [desktop DO](evidence/M6/desktop-integration-results.json), [summary](evidence/M6/summary.json); SQL DO local thật, fake clock/provider có nhãn |
| WSS native binding/security | Host-only ticket bind custom origin, guest/foreign/null/replay/cross-room bị chặn | M6-I02–05; chưa Electron-origin serialization, HTTPS cloud/TLS/WSS thật |
| T30 hai host | Hai enrollment windows/tv, room khác nhau, cross-room403; chung query cache1 upstream và quota | M6-I01; fixture upstream1 search/1 videos, actual upstream0; actual TV/EXE đồng thời **BLOCKED** |
| Electron main/preload | Build CJS, local assets, flags/source/sender/DTO/credential boundaries được test | M6-U01–08/P01–05; actual sandbox/DPAPI/navigation runtime **BLOCKED** |
| Electron binary | Official `install.js` exit1 `TypeError: fetch failed`; `electron.exe` không có | [log](evidence/M6/electron-binary.log), [native runner](evidence/M6/desktop-native-results.json); không tải mirror hoặc bỏ TLS |
| NSIS config/icon |5 Windows source/config checks PASS (thêm5 TV regression) | [desktop package tests](evidence/M6/desktop-package-tests.json), [TV checks](evidence/M6/package-tests.json); không phải builder NSIS thành công |
| T29 installer/SHA256 | **BLOCKED**, packager exit2, artifact=null, sha256=null | [installer](evidence/M6/installer.json); không tạo file EXE placeholder hoặc hash source thay hash EXE |
| T29 clean Windows no Node | **NOT RUN / BLOCKED** | Không có VM/máy sạch đã kiểm chứng; Node trên máy này, WindowsSandbox không tìm thấy trên PATH. Không giả clean test bằng xóa PATH |
| T29 real room/QR/video/keyboard/uninstall | **BLOCKED** | Không có installer/cloud được phép, actual video/sound0; QR local là ảnh QR thật từ RoomDO nhưng chưa scan camera trên native |
| Native player identity | **BLOCKED chủ động trước network** | M6-U08: official adapter từ chối `karaoke:`/`file:`; không fake Referer. AUMID không đủ proof; [ADR](ADR-0007-M6-WINDOWS.md). Thêm key chưa đủ |
| OS fullscreen/keyboard | **NOT TESTED native** | Browser layout1280×800/1000×700/1920×1080 có assertions; F11/Esc main chỉ source/build proof |
| T36 restart/update | Browser reload hồi phục host/phòng với fixture vault; native restart/reboot/update **BLOCKED** | M6-E02; safeStorage unit dùng injected crypto, không DPAPI thật. NSIS giữ encrypted profile khi gỡ |
| Signing/SmartScreen | Chưa ký, chưa có artifact/signature để kiểm | Không có cert Windows được owner cung cấp; không mua/đăng ký cert, không tắt SmartScreen/Defender |
| Dependencies/T34 | Runtime audit0; all-graph audit11 moderate,0 high/critical | [audit](evidence/M6/dependency-audit-summary.json); source/secret scan riêng, không security release PASS |
| TV regression |7 browser scenarios và5 package checks PASS | [TV tests](evidence/M6/tv-e2e-results.json); actual TV vẫn không có, M5 hardware blocker giữ nguyên |
| Cloud/provider/remote CI | **NOT RUN / BLOCKED theo owner** | Không deploy/push/dispatch/nâng plan/gọi YouTube thật; owner sẽ cấu hình sau |

G0 tiếp tục PARTIAL/BLOCKED. G1 checks local có bằng chứng, remote CI chưa chạy. G2 server regression đã chạy local, T07 physical progressing playback >60m vẫn thiếu. G3 chỉ local TV/Windows browser evidence; Web controller M7 chưa triển khai. G4/G5 chưa đạt. Không gọi sản phẩm ready hoặc T29/T30/T36 PASS toàn phần.

Các bước owner/runner để đóng blocker và tiêu chí bằng chứng ở [M6_SETUP](M6_SETUP.md). Dừng M6; prompt tiếp theo chỉ là đề xuất [M7](../prompts/07_M7_WEB_CONTROLLER.md), chưa thực thi.

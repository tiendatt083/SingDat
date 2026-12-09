# ADR-0007 — Windows host độc lập, bảo mật native và gate còn thiếu

Ngày 09/12/2026, Asia/Saigon. Phạm vi M6. **Chấp nhận cấu trúc local host; native player surface vẫn PENDING theo M0, chưa nghiệm thu EXE.**

## Quyết định

Electron giữ Vite/React renderer, `host-ui/core`, API client và official player adapter dùng chung với TV. Renderer được đóng gói cùng app và tải từ `karaoke://desktop/index.html`, qua protocol chỉ đọc index/assets thuộc thư mục renderer đã kiểm tra realpath. Không `listen`, không backend localhost, không tải toàn bộ giao diện từ website. Chỉ dịch vụ HTTPS cloud, official YouTube và WSS cần Internet. Windows và TV enroll riêng, tạo phòng riêng; authority/cache/quota vẫn là ba SQLite DO của đặc tả.

App ID cố định `org.karaoke.system.v22`, product `Karaoke System V2.2`, profile `%APPDATA%\KaraokeSystemV22`. NSIS x64 cài theo user, `asInvoker`, không nâng quyền, không auto-run sau cài, không publish. Icon ICO256 được tạo từ artwork PNG gốc của dự án; không dùng ảnh wireframe làm UI. Chưa có certificate ký Windows. Không chuyển sang MSIX hoặc remote-only để né gate native identity.

## Ranh giới main/preload/renderer

Main dùng `safeStorage` để mã hóa credential cùng service origin vào `host-credential.bin`; không lưu plaintext dự phòng. Không có encryption, file hỏng hoặc origin lệch thì fail closed. `service.json` chỉ lưu URL HTTPS công khai, có giới hạn kích thước và kiểm tra symlink; ghi file tạm rồi rename. Không đổi dịch vụ khi credential còn tồn tại. Mất mã hóa/profile cần owner thu hồi credential phía server trước khi thiết lập lại; không tự enroll lại hay phục hồi quyền đã revoke.

Renderer không nhận long-lived host token. Preload chỉ có config/configure/enrolled/enroll/clear/request/cancel/fullscreen/exit và chỉ expose trong main frame. Main xác minh đúng webContents, đúng main frame và đúng URL local không query/hash. Broker whitelist từng API/method, validate DTO và command key, chặn operator/join/URL tùy ý, giới hạn8 request pending, body8KiB, response1MiB và timeout9s. Fetch từ main không gửi cookie, không giả HTTP Origin/Referer, từ chối redirect. Enrollment riêng dùng `platform: windows`; token trả từ server chỉ đi vào vault.

BrowserWindow bật sandbox/contextIsolation/webSecurity; tắt Node renderer/subframe, webview, devTools và insecure content. Chặn popup/navigation/redirect/download/permissions. CSP chỉ cho app scripts và official YouTube script/frame/thumbnail origins; WSS chỉ service origin được cấu hình. Không `unsafe-inline`, `unsafe-eval`, wildcard dịch vụ, TLS bypass hoặc quyền truy cập filesystem từ renderer. F11/nút fullscreen do main xử lý; Esc thoát fullscreen trước. Shared UI giữ controls ngoài iframe; rời màn player sẽ pause.

## HTTP auth, CSRF và WSS

HTTP cookie/CSRF/same-origin của Web/TV không thay đổi. Main HTTP dùng bearer từ vault; API tiếp tục authenticate mọi thao tác. Riêng endpoint host `ws-ticket` chấp nhận header nội bộ `X-Karaoke-Native-Origin: karaoke://desktop` khi actor đã authenticate **role host**. Ticket bind origin đó như ticket HTTPS hiện hữu; one-time, room/actor/role/lifecycle kiểm tra lại khi upgrade/hibernate. Native origin không là quyền truy cập: guest không mint được ticket native và ticket guest HTTPS không upgrade được bằng origin native. HTTP `Origin: karaoke://desktop` vẫn bị từ chối; `null`/foreign WSS origin vẫn bị từ chối. Đây là mở chính xác một origin WS cho host native, không nới CORS hoặc bỏ CSRF. Không thay schema, migration, cache TTL, idle60m hay phân quyền.

DO tests đã chạy cả broker thật và native-origin ticket. **Chưa quan sát Origin mà Electron runtime thực gửi qua custom scheme**, vì không có binary; runtime phải gửi đúng origin hoặc bị từ chối. Không đổi sang `null` nếu test sau thất bại.

## Player identity: blocker kỹ thuật độc lập với API key

OfficialPlayer hiện chỉ khởi tạo trên HTTPS thật (loopback HTTP riêng cho tests). Do đó `karaoke://desktop` và `file:` trả `PLAYER_IDENTITY` trước khi tải IFrame API. UI gửi observed error có playbackId/generation và giữ queue; không gán lỗi local thành một sự kiện YouTube153 đã quan sát. Không có fallback fake player trong production.

YouTube yêu cầu danh tính client/referrer hợp lệ, với các hướng dẫn riêng cho WebView/ứng dụng. Windows AUMID trong NSIS **không tự chứng minh** package manifest identity mà hướng dẫn Windows nhắc đến. Không đặt giả Referer bằng cloud origin, không giả trang HTTPS bằng protocol intercept và không sửa `origin` lệch trang thật. Nguồn: [YouTube Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality), [IFrame API](https://developers.google.com/youtube/iframe_api_reference).

**Thêm YouTube key/Cloudflare sau này không tự giải quyết blocker trên.** Cần quay lại compatibility spike M0 với binary chính thức, identity hợp lệ và video owner cho phép: kiểm ready/play/ended/blocked/153, âm thanh, quảng cáo/controls và WSS thật. Nếu surface local cần thay đổi, phải có ADR/review đúng deployment spec trước khi thay; không tự nhận hosted hoặc MSIX đã được chấp thuận. M6 không thể đạt T29/T36 playback với code hiện tại.

## Dependency và bằng chứng

Giữ Electron45.6.1 và Node24.18.0/npm11.16.0 từ baseline. Thêm electron-builder26.18.0 và lockfile transitive; override `tar: 8.0.2` tương thích toolchain để loại high advisory tìm thấy khi cài builder. Audit mới:0 high/critical,11 moderate trong dev/build graph; runtime `--omit=dev`:0. Không dùng `npm audit fix --force` để đổi cả chuỗi toolchain. Dev dependencies có thể đóng gói code vào artifact nên runtime audit0 không chứng minh installer an toàn. Còn moderate cần release review. Xem [audit](evidence/M6/dependency-audit-summary.json).

Binary Electron chính thức tải thất bại (`fetch failed`); source builder có nhưng không có runtime. NSIS/DPAPI/OS fullscreen/install/uninstall/signature chưa test. [Electron security checklist](https://www.electronjs.org/docs/latest/tutorial/security), [electron-builder NSIS](https://www.electron.build/nsis.html) là nguồn cấu hình, không là chứng cứ runtime. Xem [matrix](M6_COMPATIBILITY.md), [report](M6_REPORT.md), [runbook](M6_SETUP.md). Gate M6 **PARTIAL / BLOCKED**; không production/deploy/push/paid service.

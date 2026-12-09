# M6 — Tái hiện build, Windows host và kiểm chứng còn thiếu

Ngày09/12/2026 Asia/Saigon. Chỉ M6. Hiện **chưa có EXE cài được**, official Electron download fail và player native identity chưa giải quyết. Các lệnh dưới không là tuyên bố đã chạy thành công; kết quả đã chạy ở [commands](evidence/M6/commands.jsonl) và [report](M6_REPORT.md). Owner hoãn cấu hình YouTube/Cloudflare; không yêu cầu gửi secrets vào chat.

## 1. Build và test local

Chạy từ repository root trên Windows x64, Node24.18.0 LTS/npm11.16.0. `.node-version`, `.nvmrc`, lockfile và inventory ghi version. Npm workspace installs không tự cho chạy Electron postinstall; phải dùng script chính thức rõ ràng khi mạng cho phép.

```powershell
npm ci --include=optional
npm run lint
npm run typecheck
npm test
npm run migrations:check
npm run build
npm run test:integration
npm run test:e2e
npm run test:desktop:package
node scripts/tv-package-test.mjs
npm run test:security
node scripts/desktop-audit.mjs
```

Trên máy hiện tại đã dùng `npm ci --include=optional --offline` thành công với cache có sẵn. Máy mới cần registry/network. Không dùng dòng “0 vulnerabilities” từ npm offline làm kết luận audit: fresh online audit11 moderate,0 high/critical; `--omit=dev`0. Không đổi lockfile hàng loạt hoặc `audit fix --force` để che cảnh báo. Xem audit JSON trước release.

`npm run dev` mở Worker local ở8877, Web còn scaffold M1, `/tv/` là TV host. `/desktop/` qua browser báo cần mở ứng dụng từ bộ cài vì thiếu preload bridge; đây là hành vi đúng, không tự cấp fake host hoặc giữ bearer trong browser. E2E có harness IPC/crypto/player/provider/WS riêng trong test, không có route/binding fixture trong product Worker. API/cookie/CSRF và3 SQLite DO vẫn production code. `npm run test:desktop` là test browser, không native test.

## 2. Lấy runtime chính thức và tạo NSIS (chưa thực hiện thành công)

Khi mạng cho truy cập phân phối Electron chính thức, chạy:

```powershell
node node_modules/electron/install.js
Test-Path -LiteralPath node_modules/electron/dist/electron.exe
npm run build
npm run test:desktop:native
npm run package:win
```

Lần thử hiện tại `install.js` exit1 `fetch failed`, packager/native runner exit2 BLOCKED. Không cài từ mirror chưa xác minh, không dùng `--ignore-certificate-errors`, `NODE_TLS_REJECT_UNAUTHORIZED=0`, `--no-sandbox` hoặc tắt antivirus. Nếu NSIS/build tools cần download bổ sung, ghi lỗi và giải quyết kết nối chính thức; không báo installer PASS chỉ vì renderer build.

`desktop-native.mjs` khi có binary sẽ mở Electron từ `dist/desktop`, kiểm local URL/Node isolation/preload và chụp setup. Script từ chối đụng profile owner đã có config/credential. Đây vẫn là dev-runtime smoke có Node trên build machine, không thay clean-install/actual playback.

Packager gọi electron-builder26.18.0 thật, targetNSIS x64, local electronDist45.6.1, asar, `publish: never`. Output chỉ khi build thành công: `dist/installers/Karaoke-Setup.exe`, record SHA trong `docs/evidence/M6/installer.json`. Hiện record artifact/sha256 **null**. Sau khi có file, kiểm độc lập:

```powershell
Get-FileHash -LiteralPath dist/installers/Karaoke-Setup.exe -Algorithm SHA256
Get-AuthenticodeSignature -LiteralPath dist/installers/Karaoke-Setup.exe
```

So hash với record từ đúng build; ghi kích thước, UTC, source inventory/commit nếu có, OS/arch, publisher/signature. App unsigned là trạng thái dự kiến của cấu hình hiện tại, không cam kết SmartScreen cho chạy. Không hướng dẫn tắt SmartScreen/Defender; nếu policy chặn, dừng và xin owner phương án signing/test được tổ chức cho phép. Không mua cert hoặc đăng ký dịch vụ.

[Windows workflow](../.github/workflows/windows.yml) có workflow_dispatch, cài official runtime/build/test/package/upload, chưa push hoặc chạy. Chỉ owner cho phép sau mới đẩy/dispatch. Hosted runner cũng không chứng minh clean desktop installation, âm thanh hoặc TV thật.

## 3. Thiết lập host sau khi có dịch vụ và được owner cho phép

Dịch vụ phải là HTTPS origin chính xác, không path/query/username. Khởi chạy app: hiển thị form URL dịch vụ trước, kiểm health qua main, rồi nhập mã host một lần do operator tạo bằng quy trình [M2 setup](M2_SETUP.md). Không nhập YouTube key/Cloudflare token vào app. Worker secrets chỉ cấu hình theo [deployment](06_DEPLOYMENT.md) khi owner cho phép; tài liệu này không cấp quyền deploy.

Credential được main lưu `safeStorage` và bind URL; renderer chỉ nhận kết quả nghiệp vụ. Không có encryption thì dừng, không fallback plaintext. Home không tự tạo room hoặc tìm bài. Bấm Tạo phòng; UI nối join-info/QR/code thật, search/suggestions, playlist, queue, admin, terminal như TV. Catalog/playlists mặc định rỗng; không import seed như dữ liệu thật. Search cần provider đã cấu hình, không tạo kết quả giả khi vắng key.

Chuột chọn nút; Tab/Shift+Tab, mũi tên, Enter dùng điều hướng chung; có IME tiếng Việt. F11 hoặc nút Toàn màn hình/Cửa sổ gọi main; Esc thoát fullscreen trước khi Back/dialog. Native behavior chưa chạy. Player cửa sổ có sidebar ngoài iframe, fullscreen có ticker phía trên và controls phía dưới, không overlay. Rời player/ẩn app pause. Đóng cửa sổ dừng kết nối; server tự xử lý host grace và idle theo spec, không heartbeat gia hạn buổi hát.

**Blocker hiện tại:** official adapter từ chối `karaoke://desktop` trước network. Chưa video/âm thanh dù setup cloud/key xong. Quay lại M0 kiểm client identity/referrer Windows hợp lệ với official docs và video được phép, ghi ready/play/ended/blocked/153. Không gán cloud Referer giả. Thay surface/kiểu đóng gói cần ADR/review, không tự đổi kiến trúc. Xem [ADR-0007](ADR-0007-M6-WINDOWS.md).

Nếu `service.json` hỏng, app báo lỗi và không xóa credential. Khôi phục đúng URL dịch vụ cũ từ cấu hình owner; không gắn credential vào domain khác. Nếu vault hỏng/Windows account đổi, yêu cầu operator revoke host cũ rồi cấp mã mới. Không gửi file vault/token/password vào chat hoặc log. Khi phục hồi, đóng app và chỉ thao tác file trong profile owner đã xác nhận; không dùng recursive delete. Profile giữ `service.json`, `host-credential.bin` và Electron session cache trong `%APPDATA%\KaraokeSystemV22`.

## 4. Protocol nghiệm thu thực tế T29/T30/T36 — BLOCKED, owner làm sau

1. Có bản installer đã hash, Windows x64 sạch riêng không Node/Tizen SDK. Ghi Windows version/arch, installer hash/signature. Cài per-user từ Windows, chụp launcher/app, xác nhận chạy mà không `npm`/dev server. Không giả máy sạch bằng bỏ Node khỏi PATH máy build.
2. Với cloud/key/identity đã được phép và compatibility đã sửa/kiểm, enroll Windows riêng. Home không tạo/search tự động. Create, QR camera/manual join, add/priority/playNow/reorder/remove/pause/resume/skip, thiết bị/lock/revoke/close/new. Chụp QR cẩn thận vì link là quyền vào phòng; không public enrollment/credential. Kiểm video và âm thanh thật, autoplay gesture, lỗi network/153 giữ queue, controls/quảng cáo nguyên vẹn, IME/chuột/Tab/F11/Esc, minimize/ẩn pause.
3. TV Samsung owner báo UA55TU8100KXXV firmware `T-NKLUABC-2743.0, A2811712/011300, BT-S`: enroll hostTV khác, chạy hai phòng đồng thời bằng app thực. Tìm cùng query, dùng counters/quota server để xác minh shared cache/global quota, không chỉ nhìn UI; hành động phòng A không đổi B, credential/cookie/WS cross-room bị chặn. Không dùng fixture để PASS phần thiết bị T30.
4. Exit/reopen/reboot Windows; verify encrypted credential/phòng đang active khôi phục, phòng hết hạn/revoke không resurrect. Cập nhật installer cùng appID/profile; kiểm version và state. **Chưa có installer cũ/mới cho thử update**; rollback cần artifact tin cậy và schema server tương thích, không hứa downgrade dữ liệu tùy ý.
5. Trước gỡ, đóng room và nhờ operator revoke host nếu không dùng nữa. Gỡ bằng Settings → Apps → Karaoke System V2.2; xác minh app/shortcut mất, chạy lại không còn, ghi exit/result/screenshots. NSIS hiện **giữ profile mã hóa** (`deleteAppDataOnUninstall:false`) để tránh mất enrollment khi update; uninstall không tự revoke quyền server hoặc tự xóa profile. Nếu muốn bỏ enrollment, sau khi revoke và đóng app chỉ xóa đúng `host-credential.bin`/`service.json` trong profile đã xác nhận; đừng xóa đệ quy AppData. Kiểm reinstall/empty vs retained-profile behavior và ghi rõ kết quả.

Lưu evidence manual dưới thư mục riêng, mỗi test có ID, UTC, OS/model/firmware, version/hash, steps, expected/observed, screenshot/log đã redact, PASS/FAIL/BLOCKED. Không cần gửi secrets. Dừng nếu còn lỗi nghiêm trọng, không ký PASS bằng browser fixture. [Matrix](M6_COMPATIBILITY.md) hiện là nguồn trạng thái; prompt M7 chỉ [đề xuất](../prompts/07_M7_WEB_CONTROLLER.md), chưa triển khai.

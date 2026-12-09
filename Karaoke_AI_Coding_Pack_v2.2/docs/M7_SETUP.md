# M7 — Web Controller: chạy, kiểm thử và nghiệm thu còn thiếu

Ngày09/12/2026 Asia/Saigon. Chỉ M7, không deploy. [Report](M7_REPORT.md), [ADR](ADR-0008-M7-WEB.md), [status](IMPLEMENTATION_STATUS.md) phân biệt local proof và cloud/native blockers.

## Tái hiện local

Node24.18.0 LTS/npm11.16.0 theo `.node-version`/lockfile. Chạy tại root:

```powershell
npm ci --include=optional
npm run migrations:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:integration
npm run test:e2e
npm run test:security
node scripts/desktop-audit.mjs
npm run inventory
npm run dev
```

Lần chạy này dùng `npm ci --include=optional --offline` từ cache493 packages, exit0. Fresh audit vẫn11 moderate dev/build; offline npm “0 vulnerabilities” không thay audit online. Giữ toolchain/pins cũ, thêm declaration test-only ws8.23.1 có sẵn trong graph; không auto-approve electron-winstaller hoặc dùng audit fix --force.

`npm run dev` mở Worker local ở `http://127.0.0.1:8877/`. `/join` là form; `/room/:id` dùng cookie để phục hồi. TV tại `/tv/`, desktop browser cần native bridge như M6. Web không dùng API origin khác trang. Local app không tự tạo phòng/enroll host, không có catalog/quota/search mock trong product. Để tham gia phòng thật cần host đã enroll và dịch vụ/secrets theo [M2 setup](M2_SETUP.md), [M3 setup](M3_SETUP.md), [deployment](06_DEPLOYMENT.md); không gửi keys vào chat. QR URL production cần HTTPS; test harness riêng dùng owner fixtures, không đổi hợp đồng HTTPS để “cho qua” dev.

Có thể chạy suites riêng sau build:

```powershell
npm run test:web
node scripts/web-integration.mjs
node scripts/tv-package-test.mjs
npm run test:desktop:package
```

Browser suite cần Chrome đã cài, hoặc `PLAYWRIGHT_CHANNEL=chromium` khi Playwright Chromium đã có; CI cài qua Playwright step. Dùng port ephemeral do Miniflare cấp, không chiếm8877. Real browser HTTP/WS requests nối local Worker/SQLite DO, không API/WS mocks; fixtures chỉ provider/catalog/clock/host witness/thumbnail và faults có nhãn. Sau test runtime/sockets đóng. Kết quả/screenshot dưới `docs/evidence/M7`, không thay evidence M0–M6.

HTTPS/WSS suite cần OpenSSL: Windows runner hiện có `C:/Program Files/Git/usr/bin/openssl.exe`, Linux dùng `openssl` trên PATH. Script sinh certificate/private key **test ephemeral** trong `.test-dist/m7-tls-*` bị ignore, SAN localhost/IP. Client chỉ trust certificate của chính run, xác minh TLS/hostname và kiểm thiếu CA bị từ chối. Không import CA vào Windows/Chrome, không tắt TLS, không public key/cert private hoặc dùng chúng cho production. Nếu thiếu OpenSSL, ghi BLOCKED/setup error; không nhận TLS PASS từ dispatchFetch/mock. Public WSS và browser trực tiếp qua public HTTPS vẫn chưa chạy.

## Luồng sử dụng

Quét QR bằng camera ngoài ứng dụng sẽ mở `/join#token=…`; app xóa fragment/query ngay, exchange cookie rồi chuyển `/room/:id`. Không login hoặc quyền camera trong Web. Nếu mạng lỗi có thể retry QR thủ công trong memory của trang, hoặc nhập6 số từ host; không tự tạo guest mới sau terminal. Manual code giữ0 đầu, tên tùy chọn. Retry cùng form giữ requestId để receipt server không tiêu thêm slot khi mất response. Không chia sẻ ảnh QR/link riêng tư công khai.

Reload hoặc tab khác cùng browser profile dùng cùng HttpOnly cookie/slot; một profile chỉ tham gia một phòng. Muốn đổi phòng, Rời phòng và xác nhận thành công trước. Close tab/disconnect không giải phóng slot; owner revoke/leave/room close mới giải phóng. Room đang khóa/full/closed sẽ báo lỗi; không xoay QR hay tự enroll/join lại để né giới hạn.

Mobile/tablet: tabs Tìm bài/Hàng đợi. PC: search và queue/control cạnh nhau. Có vertical scroll để xem hết danh sách. Gõ từ2 ký tự để gợi ý catalog; Enter/chọn gợi ý/Tìm kiếm mới dùng search. Filter/paging chỉ trong50 kết quả đã tải,10 mỗi page. Playlist do owner chọn, filter trongpage hiện có; không tự scrape/bulk mirror. Quota ước tính/reset PT, confirm90%,100% còn cache hợp lệ/playlist; không hứa có mọi bài hoặc cache không hết hạn.

Trong Hàng đợi, mọi khách có quyền xóa bài của người khác, Lên/Xuống/Ưu tiên/kéo và Phát ngay. Kéo bằng chuột dùng handle; bàn phím/touch dùng nút44px. Play now có cancel/confirm và playbackId fence. Server quyết định queue/version; conflict resync rồi người dùng thao tác mới, không tự retry lệnh cũ. Pause/resume/skip gửi yêu cầu; chỉ dòng “Host báo” là observed state. Nếu blocked/153/network, nhờ chủ phòng xử lý player. Web không có video, host admin, fullscreen host hoặc player-report.

Offline: snapshot giữ để xem, mutation tắt, không gửi lệnh tích trữ khi có mạng. Reconnect lấy ticket/snapshot mới cùng cookie, không join lại. Revoke/close/idle terminal xóa controller/cookie qua server; chỉ nút Nhập mã mới mới về form. Help/riêng tư có trong phòng; chưa có liên hệ xóa dữ liệu của một deployment thực vì owner chưa cấu hình dịch vụ.

## Những việc owner làm sau, chưa nghiệm thu

1. Khi cho phép M8, cấu hình Worker/YouTube secrets ngoài repo, public HTTPS/Static Assets/DO bindings và verify account Free/quota; không auto-deploy từ tài liệu này. Import catalog và danh mục playlist có provenance owner duyệt, báo coverage thật; seed không là corpus.
2. Trên URL public, chạy PC Chrome và browser điện thoại/tablet thật (bao gồm Safari/iOS nếu muốn xác nhận nền tảng đó), scan QR camera, nhập0 đầu, refresh/multi-tabs6profiles/leave/revoke/close. Ghi browser/OS/viewport, version/commit/hash, steps/screenshot/log đã redact. Playwright mobile emulation không là physical phone test.
3. Xác minh WSS qua TLS public trực tiếp từ browser không proxy/mock: Origin/ticket replay/close/revoke, cookie/CSRF, real host presence và network loss/restore. Local Node CA proof không tự chứng minh routing/cert/cloud limits thực.
4. Với TV/EXE và native identity đã xử lý ở M0/M5/M6, xác minh Web controls thay đổi actual video/audio; desired/observed khác nhau khi autoplay blocked, mạng lỗi, stale skip/playNow; hai phòng không lẫn. Không thêm API key rồi mặc định native player đã chạy.
5. Review11 moderate build/dev advisories, account caps/corpus coverage/privacy operational contact trước release. Không disable SmartScreen/TLS/CSP/auth; không mua/đăng ký dịch vụ hoặc xin quota tự động.

`prompts/08_M8_RELEASE.md` chỉ là prompt kế tiếp được đề xuất sau báo cáo M7, chưa được thực hiện. Những blocker cloud/YouTube/TV/EXE từ M0–M6 giữ nguyên; sản phẩm chưa release-ready.

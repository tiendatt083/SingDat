# M5 — Chạy, build và kiểm TV khi owner có thiết bị

M5 cung cấp TV host UI/API integration và candidate packaging. **Chưa có WGT dùng được đã được xác minh.** Cloudflare/YouTube do owner cấu hình sau; không cần đưa secret vào chat. Surface local/hosted còn gate ADR-0001, không giải quyết bằng giả Referer hoặc nới Origin/CSP. Xem [ADR-0006](ADR-0006-M5-TV.md), [compatibility](M5_COMPATIBILITY.md), [report](M5_REPORT.md).

Từ root repository, PowerShell/Node 24.18.0 LTS, npm 11.16.0:

```powershell
npm ci --include=optional
npm run lint
npm run typecheck
npm test
npm run build
npm run test:integration
npm run test:e2e
node scripts/tv-package-test.mjs
npm run test:security
npm run inventory
```

Browser tests cần Chrome local, hoặc `PLAYWRIGHT_CHANNEL=chromium` sau khi owner cài browser Playwright. Test TV dùng built UI + SQLite DO thật tại local workerd, nhưng intercept HTTPS/WS và thay upstream/player bằng fixtures có nhãn. Không cần YouTube key thật, không tiêu quota thật, không chứng minh TLS/WSS native/media. `npm run dev` rồi mở `http://127.0.0.1:8877/tv/` xem setup/health của build; HTTP loopback không phải môi trường nghiệm thu room/QR HTTPS. Không dùng catalog mẫu để tuyên bố coverage.

Khi đã có cloud HTTPS được owner cho phép ở milestone deployment: build assets phục vụ `/tv/` cùng origin Worker. Bật YouTube secret/quota ở server theo M3/M8, không dùng VITE key. Cấp enrollment bằng CLI có sẵn:

```powershell
# Ví dụ, chưa chạy. Origin phải là dịch vụ của owner, file private nằm ngoài repo.
# HOST_OPERATOR_SECRET chỉ lấy từ môi trường riêng đã cấu hình; không in giá trị.
node scripts/owner.mjs issue-enrollment '--origin=https://YOUR-WORKER.workers.dev' --platform=tv '--out=C:/private/tv-enrollment.json'
```

Owner nhập mã một lần từ file private vào H00, TTL 10 phút; UI xóa input sau gửi, lưu host token mã hóa. Mở Home, chủ động Tạo phòng; không cần Web để tìm/chọn/phát. QR lấy từ join-info server và encoder thật; không dựng code/URL/video mẫu. Mở lại app: Home hiện Tiếp tục nếu active-room server còn hợp lệ. Operator revoke host khi mất thiết bị. Không xóa storage để giải quyết lỗi mạng tạm thời.

SDK giữ lựa chọn M0: Tizen Studio 6.1 Windows x64/Web IDE, TV Extension 10.0.0, Certificate Extension >=2.0.73; target Tizen 5.5 / Chromium 69. Máy hiện tại không tìm được CLI/sdb trên PATH và không có SDK tại vị trí chuẩn; chưa cấu hình certificate profile. Không có TV, DUID, app ID đăng ký hoặc origin deployment được kiểm chứng. Không tự tải SDK, đăng ký Samsung/cert/DUID hoặc cài TV.

Chuẩn bị candidate **sau khi owner có đầu vào thật**:

```powershell
$env:KARAOKE_API_ORIGIN = 'https://YOUR-WORKER.workers.dev'
npm run build:tv
New-Item -ItemType Directory -Path .state -Force | Out-Null
Copy-Item -LiteralPath apps/tv/tizen/package.example.json -Destination .state/tv-package.json
# Sửa origin, packageId, appId bằng dữ liệu thực từ SDK; không nhập credential vào JSON này.
npm run prepare:tv -- --config=.state/tv-package.json
# Chỉ dùng certificate profile đã có, không đặt mật khẩu/cert trong repo.
$env:TIZEN_SECURITY_PROFILE = 'YOUR_EXISTING_PROFILE'
npm run package:tv
```

`prepare:tv` kiểm origin HTTPS/IDs, build origin và path an toàn rồi tạo `dist/tv-package/config.xml`, assets, icon, package-info. Chưa có config thật thì BLOCKED; không tự chọn ID ngẫu nhiên để giả đăng ký. `package:tv` chỉ gọi Tizen CLI khi có SDK/profile/config. Không ký WGT trong lần triển khai này. Manifest local candidate vẫn bị Origin/identity gate; **không coi các lệnh trên là cách tạo app production hoạt động ngay**. Cần kiểm/chốt surface theo M0 trước acceptance; hosted còn hạn chế của Samsung, không được tự đổi kiến trúc.

Sau khi gate identity/surface đã giải quyết, có WGT ký thật và owner cho phép cài trên thiết bị của mình, dùng SDK theo [Samsung Testing on TV](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html). Ví dụ CLI (chưa chạy, thay placeholders bằng SDK target/filename/ID thật):

```powershell
sdb devices
tizen install -n 'YOUR_SIGNED_PACKAGE.wgt' -t 'YOUR_TV_TARGET' -- 'C:/private/tv-output'
tizen run -p 'YOUR_ACTUAL_APP_ID' -t 'YOUR_TV_TARGET'
```

Không hứa cài trực tiếp không developer mode/cert/account. Không bypass Developer Mode, store policy hoặc certificate restrictions. Nếu SDK/TV/YouTube yêu cầu phương án khác, ghi xung đột và review với owner trước thay đổi.

Protocol owner để đóng gate, mỗi bước có timestamp/model/firmware/app ID/public build hash, log đã redact QR/token:

1. T26: mọi H00–H08 với remote vật lý, 10009/OK/arrows, tiếng Việt IME Done/Cancel, modal Hủy mặc định, focus/scroll/query restore, QR scan từ khoảng cách dùng thật. Chụp 720p/1080p, không clipping, đọc được chữ.
2. T27: launcher mở signed WGT trên UA55TU8100KXXV, firmware owner đã báo. Ghi actual UA/engine; TLS/Origin/referrer/WSS thật, ready → playing → natural ended với video owner được phép và **âm thanh thật**. Autoplay blocked → OK, lỗi 153 nếu xuất hiện; không che controls/ads/branding, không mock API/embed.
3. T28: tắt hẳn laptop/PC phục vụ development; TV dùng cloud đã cấu hình để tạo phòng, tìm, chọn, queue, hát. Web không cần mở. Nếu vẫn cần local dev server thì FAIL T28.
4. T36: Home/rời app/tắt mở TV/reboot/update có kiểm soát, quay lại explicit Continue; queue/room còn đúng và không auto-create. Cùng app identity/author signature; ghi SDK install/update và dev-mode persistence thực, không suy đoán. Storage CryptoKey clone/read sau reboot phải đo.
5. Giữ riêng test actual progress >60m, network outage/reconnect, error không drain, quota/coverage và Google/Cloudflare Free thực. Các số liệu automated fake clock không thay bước này.

Tạo evidence physical riêng, không ghi đè fixture screenshots của M5. Redact URL QR/credential trước chia sẻ. M5 chỉ kết thúc phần local; M6 không được tự bắt đầu.

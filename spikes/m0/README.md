# M0 — Compatibility spike V2.2

Thư mục thử nghiệm tách biệt; không phải ứng dụng karaoke, không chứa các milestone M1–M8. Tất cả endpoint `/probe/*` chỉ phục vụ fixture chẩn đoán trên loopback. Không đưa Worker này lên cloud. Xem [báo cáo](REPORT.md), [ma trận](COMPATIBILITY_MATRIX.md), [ADR](ADR-0001-host-surface.md) và [bằng chứng](evidence/commands.jsonl).

## Tái hiện cục bộ

PowerShell, Node 24 LTS, npm 11; chạy từ `spikes/m0`:

```powershell
npm ci --include=optional
npm run build
npm run typecheck
npm run check:scripts
npm run audit:offline
npm run test:runner
npm run test:integration
npm run test:hibernation
npm run test:browser
node node_modules/electron/install.js
npm run test:electron
# Chỉ sau khi owner cho phép video thật và cấu hình config.local.json:
npm run test:youtube
npm run test:security
npm run inventory
```

`test:browser` dùng Chrome đã cài, không cần tải browser vào repo. `electron/install.js` tải binary chính thức có checksum của phiên bản pinned; cần truy cập GitHub, không bỏ kiểm TLS khi lỗi mạng. npm 11 `allowScripts` chỉ cho phép đúng phiên bản esbuild/workerd đã khóa. Nếu optional binary TypeScript/workerd không tải được, ghi lỗi, không xem `npm ci` exit 0 là runtime PASS.

Ghi lệnh/exit code/timestamp/log:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/record.ps1 -Label integration -Executable npm.cmd run test:integration
```

Chạy từng suite tuần tự vì Wrangler dùng cổng 8790. Runner từ chối chạy nếu cổng đã bị chiếm và kiểm tra scope của `/health`; không dùng nhầm hay dừng server khác. `test:runner` kiểm tra tình huống cổng bận này. `test:browser` và `test:electron` build cấu hình rỗng riêng cho nhánh missing-config; `test:youtube` build cấu hình local được owner duyệt và gọi provider thật. Lệnh build mặc định đọc `config.local.json` nếu có. Test runner chỉ dừng cây tiến trình Wrangler do chính nó tạo. `.state` là dữ liệu fixture cục bộ tách biệt, gồm profile Electron riêng; không có secret, video metadata thật hay catalog production. `generated/*.sql` sinh từ ba phần schema tham chiếu, không phải migrations production.

`audit:offline` đối chiếu phiên bản **đã cài** với package pins/lockfile, kiểm native binaries và provenance của ba bản SQL sinh; xuất `evidence/offline-audit.json`. Không gọi cloud/provider. Kết quả rà soát lại theo prompt M0 tại [M0_RECHECK.md](M0_RECHECK.md).

## Video, TV, HTTPS: việc cần owner xác minh

1. Model đã nhận là UA55TU8100KXXV, firmware owner báo `T-NKLUABC-2743.0, A2811712/011300, BT-S`; SDK/target được chọn trong [TV_TARGET.md](TV_TARGET.md). Owner đang hoãn hardware/network, xem [OWNER_UPDATE](OWNER_UPDATE.md). Khi có TV cần đối chiếu firmware/user agent/remote và kiểm `tizen version`, `sdb version`, `sdb devices` sau khi owner thiết lập SDK. Không đăng ký thiết bị/chứng chỉ trong lượt M0 này.
2. Owner đã cho phép thử YouTube; lượt này dùng video mẫu chính thức IFrame API `M7lc1UVf-VE`, bị reset kết nối trước ready (xem evidence). Khi thay video, owner chọn video được phép nhúng. Copy `config.example.json` sang `config.local.json`, điền video ID trong cấu hình kỹ thuật và `ownerApproved:true`; không có ô dán link/video ID trong sản phẩm. Không cần Data API key để nạp IFrame. Không dùng seed CSV làm nguồn video.
3. Điền `registeredAppId` đúng manifest/OS sau cài đặt thực. Trường này chỉ ghi nhận tên, **không tự tạo đăng ký và không tự đặt Referer**. Xem ADR về khác biệt NSIS appId/AUMID với Windows package identity.
4. `npm run build`, `npm run dev`, mở `http://127.0.0.1:8790`. Trang không gọi YouTube đến khi bấm “Nạp IFrame chính thức”; sau `ready` bấm “Phát / OK”. Quan sát `playing`, `paused`, `ended`, `blocked`, lỗi 153/100/101/150/5; xuất nhật ký. Nghe tiếng và xem hình trực tiếp, ghi model/âm thanh/quảng cáo riêng. Không tua tới cuối để tuyên bố natural ended.
5. Electron local: `node node_modules/electron/cli.js dist/electron.cjs`. Đây là Electron dev shell, chưa phải EXE cài đặt đã đăng ký. Local `file://` có opaque origin; không giả Referer. Không coi thất bại local là lý do tắt security.
6. WGT local: trong Tizen Studio đã được owner thiết lập, tạo project TV dùng app/package ID thật, chép **chỉ** `dist/index.html`, `style.css`, `config.js`, `player.js` vào content root. Cấu hình TV profile/version theo thiết bị, internet privilege, CSP và access domain tối thiểu cho official YouTube. Dùng `tizen build-web --help`, `tizen package --help`, `tizen install --help`, `tizen run --help` của SDK thực trước khi ký/cài. Ghi chính xác command/profile sau khi có SDK; không bịa tên chứng chỉ, DUID hay CLI flags.
7. Hosted HTTPS candidate: cần owner cho phép staging trước khi publish bất kỳ nội dung nào. Không deploy `/probe/*`. Host surface production về sau phải có auth/enrollment; spike này chưa có. Khi có URL tin cậy thật, cấu hình `trustedHostedOrigin`, đánh giá cùng assets trong app sandbox (`--hosted` cho Electron), không bridge privileged. Kiểm actual Referer, origin, TLS/CORS, WSS bằng DevTools có redaction. Không chọn domain/app identity giả.
8. Lặp trên TV thực và Electron đã cài: remote D-pad/OK/Back/IME, allow autoplay gesture, pause khi app hidden, phát trọn video tới ended, âm thanh, quảng cáo không bị sửa. Ghi ảnh thực, log events không URL/token nhạy cảm. Sau đó thử HTTPS/WSS trên mạng TV; không thay bằng WS local.

## Giới hạn bằng chứng

Ảnh `evidence/m0-*.png` là trang thử được render thực khi có bằng chứng, không phải UI hệ thống, không phải ảnh playback. Kết quả automated chỉ kết luận các phép thử đã chạy. G0 vẫn BLOCKED khi thiếu player identity/playback TV/Electron hoặc HTTPS/WSS thực. Chuyển M1 trong tình huống đó cần owner chấp thuận rõ ràng theo `MASTER_PROMPT.md` phần C và `docs/06_DEPLOYMENT.md` phần 2.

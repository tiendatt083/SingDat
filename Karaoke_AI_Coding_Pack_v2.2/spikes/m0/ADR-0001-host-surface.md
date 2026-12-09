# ADR-0001 — Host surface và identity

Ngày đánh giá: 08/12/2026 (Asia/Saigon). Trạng thái: **PENDING DEVICE VALIDATION**. Không thay đổi kiến trúc V2.2.

Rà soát M0 tiếp theo: firmware `T-NKLUABC-2743.0, A2811712/011300, BT-S` do owner cung cấp; TV/provider network hoãn. Build/typecheck, installed-version audit và các local probes đã chạy lại, xem [M0_RECHECK](M0_RECHECK.md). Electron harness nay có profile `.state/electron-profile` riêng và test cấu hình rỗng độc lập với video owner; binary/runtime vẫn BLOCKED. Các kết quả này không đủ để chốt local packaged hay hosted HTTPS là surface production; quyết định vẫn PENDING.

## Quyết định đã khóa

Giữ WGT Tizen và Electron NSIS là hai host độc lập; Web Controller không player. Player dùng một official YouTube IFrame trực tiếp, không media proxy, không overlay hay chỉnh quảng cáo. Giữ Hono/Workers + ba SQLite DO + native WebSocket Hibernation. Spike ở loopback, không có quyền deploy.

Toolchain M0 dùng Node 24.18.0 LTS trên máy hiện tại và dependencies pinned trong `package-lock.json`. Sau khi owner cung cấp UA55TU8100KXXV, chọn build target `chrome69` theo model-year 2020/Tizen 5.5 trong tài liệu Samsung; firmware/engine thực chưa đo. Chọn Studio 6.1 Windows x64, TV Extension 10.0.0 và Certificate Extension >=2.0.73 theo [TV_TARGET](TV_TARGET.md), chưa cài. Các phiên bản React/Vite/Vitest/electron-builder được khảo sát registry, chưa cài hay nghiệm thu trong M0; polyfills và runtime API phải kiểm trên thiết bị. Không thể xem hỗ trợ Node build là hỗ trợ engine TV.

## Hai surface cần đo

| Surface | Ưu điểm cần kiểm | Rủi ro / điều kiện |
|---|---|---|
| Trang đóng gói local trong WGT/EXE | Assets nằm trong package, không cần local server | `file://`/widget có thể opaque origin, thiếu Referer; cần app identity thật và cơ chế WebView được hỗ trợ. Không đặt `origin=https://...` giả. |
| Trang HTTPS tin cậy trong app đã cài | Origin/referrer web có thể do engine cung cấp tự nhiên | Cần thử TV thật, auth, CSP, TLS và app identity; không bridge Node/secret cho remote content. Chưa có URL staging được phép. |

Ưu tiên **đánh giá** HTTPS nếu local không đáp ứng identity, không tuyên bố đã chọn surface tương thích. Chưa có bằng chứng đủ để đóng quyết định. Giữ cả harness local và cấu hình HTTPS; không triển khai ứng dụng đầy đủ trước G0/owner approval.

## Điều kiện identity có ảnh hưởng kiến trúc

[YouTube Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality) yêu cầu identification qua HTTP Referer và quy định app ID đăng ký qua store/OS khi tự đặt header cho WebView. `origin` parameter và meta referrer không tự tạo HTTP Referer hợp lệ cho local opaque origin. [IFrame API](https://developers.google.com/youtube/iframe_api_reference) mô tả lỗi 153 khi thiếu Referer/equivalent identity và event autoplay blocked.

Tài liệu hiện hành nêu Windows non-store identity qua package manifest `Name`. `electron-builder appId`/AUMID đơn lẻ chưa chứng minh đáp ứng điều đó. Chưa có app đăng ký trên OS để kiểm tra, nên Windows packaged identity là **BLOCKED**, cần review trước M6; không tự đổi NSIS sang MSIX. Tizen cũng cần actual app ID từ manifest/SDK, không tự chọn một reverse-DNS để giả làm đăng ký. Các bề mặt hosted phải được xác minh theo thực tế; không giả định HTTPS tự giải quyết mọi yêu cầu native identity.

[Electron security](https://www.electronjs.org/docs/latest/tutorial/security): sandbox/contextIsolation, Node integration off, webSecurity giữ bật, deny popup/navigation/permissions, không IPC/preload trong harness. Không set autoplay bypass, không `ignore-certificate-errors`, không tắt CSP.

## Điều kiện đóng ADR

Model/firmware/engine và manifest/install identity thực; log actual Referer đã redacted; ready→playing→natural ended + âm thanh; blocked/user gesture và 153 nếu xuất hiện; remote/IME; TLS/CORS/WSS; signed WGT install. Electron cần installer/identity proof ở milestone tương ứng. Nếu không có tài nguyên, ghi BLOCKED và chờ owner phê duyệt phần độc lập nền tảng.

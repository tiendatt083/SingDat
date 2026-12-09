# TV mục tiêu và lựa chọn SDK

Owner cung cấp model **UA55TU8100KXXV** và cho phép chọn phiên bản công cụ phù hợp trong M0. Firmware owner báo: **`T-NKLUABC-2743.0, A2811712/011300, BT-S`**. Hiện không có TV để đo trực tiếp, user agent/engine thực chưa xác minh. Không lưu serial thiết bị trong source/evidence. Xem [đầu vào bổ sung](OWNER_UPDATE.md).

## Lựa chọn cho dự án

- **Tizen Studio 6.1 Windows x64 (Web IDE)** theo luồng Samsung TV SDK trong đặc tả: [bộ cài chính thức](https://download.tizen.org/sdk/Installer/tizen-studio_6.1/). Đây là phiên bản được chọn để tái lập luồng Studio/Package Manager hiện có, không gọi là bản SDK mới nhất toàn hệ sinh thái.
- **Samsung TV Extension 10.0.0** và **Samsung Certificate Extension 2.0.73 hoặc mới hơn**, từ [hướng dẫn Samsung TV](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html) và [TV Extension](https://developer.samsung.com/smarttv/develop/tools/tv-extension/download.html). Certificate extension cũ hơn 2.0.73 không tạo chứng chỉ được sau 09/2025 theo Samsung.
- **Runtime target dự kiến Tizen TV 5.5 / Chromium 69, model-year 2020**, dựa trên [trang hỗ trợ đúng model](https://www.samsung.com/vn/support/model/UA55TU8100KXXV/), [tài liệu Samsung 2020 có model này](https://images.samsung.com/is/content/samsung/p5/vn/edm/ce/8klaunch/w2/the-le-chuong-trinh-uu-dai-samsung-smart-tivi-2020.pdf?cid=vn_owned_email_marketing_ce_ecommerce_8klaunch-w4_image_edm-640x1280-20200424_genz-b1), [bảng model group](https://developer.samsung.com/smarttv/develop/specifications/tv-model-groups.html) và [web engine](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html). Cần đối chiếu firmware/UA thật; không coi bảng model-year là phép thử thiết bị.
- Build spike dùng `esbuild target: chrome69`, bỏ CSS `inset` để tránh phụ thuộc engine mới. SDK/emulator 10 không làm engine trên TV2020 thành Chromium130. Manifest app về sau phải target API thực tương thích TV5.5, không lấy mặc định 10.0 của template mới.

[Tizen tooling chung hiện nay](https://samsungtizenos.com/tools-download/) khuyến nghị VS Code extension/Tizen SDK10 CLI. Hướng dẫn Samsung TV vẫn chỉ Studio/TV/Certificate extensions. Đây là khác biệt giữa các luồng tài liệu chính thức; M0 chọn luồng Studio theo spec và giữ nguồn để review, chưa tuyên bố bộ này đã cài/chạy trên máy. Nếu extension registry không còn hỗ trợ Studio, cần ghi lỗi cụ thể và review công cụ CLI tương đương trước khi đổi luồng, không đổi kiến trúc ứng dụng.

## Tái hiện trên thiết bị khi sẵn sàng

1. Khi có TV, đối chiếu lại firmware owner đã báo trong Settings → Support → About This TV và ghi user agent thực. Không suy ra engine chỉ từ chuỗi firmware, không nâng firmware tự động vì có thể ảnh hưởng sideload.
2. Cài bộ công cụ nêu trên từ nguồn chính thức, owner tự đọc/chấp nhận license. Ghi `tizen version`, `sdb version` và phiên bản extensions thực tế. Chưa chạy installer trong lượt này.
3. Owner thiết lập Developer Mode và chứng chỉ theo [TV Device](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html), không gửi mật khẩu/certificate/private key qua chat. Chưa đăng ký thiết bị/tài khoản/chứng chỉ.
4. Tạo TV Web project và đọc app/package ID thực; dùng trang spike theo README. `registeredAppId` chỉ là giá trị ghi nhận, không tạo đăng ký và không giả Referer.
5. Chạy signed WGT, ghi UA, firmware, ảnh focus/remote, các event player, hình/tiếng; xác minh HTTPS/WSS trên TV. TV browser hoặc YouTube app có chạy được không thay cho signed WGT/IFrame.

**Trạng thái:** model và firmware owner báo đã biết; target/SDK đã chọn theo tài liệu; install, manifest identity, signed WGT và hardware playback vẫn **BLOCKED — owner hoãn đến khi có TV**. Luồng WGT development chính thức vẫn yêu cầu Developer Mode/chữ ký; tạo chứng chỉ Samsung TV cần tài khoản và DUID theo [Samsung](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html). Chưa xác nhận cài trực tiếp không cần các điều kiện này.

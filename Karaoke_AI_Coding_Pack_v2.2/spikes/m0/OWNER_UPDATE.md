# Bổ sung đầu vào M0 từ owner — 08/12/2026

Đây là thông tin owner cung cấp qua hội thoại; không phải kết quả chạy test tự động hay đo trên thiết bị.

| Hạng mục | Đầu vào mới | Trạng thái kiểm chứng |
|---|---|---|
| TV | Samsung UA55TU8100KXXV | Model owner cung cấp trước đó |
| Firmware / phần mềm | `T-NKLUABC-2743.0, A2811712/011300, BT-S` | OWNER-REPORTED; chưa đọc trực tiếp từ TV hoặc suy ra web engine từ firmware |
| Khả năng tiếp cận TV | Hiện owner không có TV; cài và thử sẽ thực hiện sau | T27/hardware/WGT/remote/actual audio-video vẫn BLOCKED, owner hoãn thử |
| Mạng | Owner cho biết Wi-Fi công ty chặn các trang giải trí; GitHub/YouTube sẽ truy cập sau | Giữ log ECONNRESET trước đó; hoãn thử lại, không tìm cách vượt chính sách mạng |
| App / cloud | Owner nói "app dùng ok rồi, cloud ok" | Ghi nhận owner xác nhận; chưa có URL, bản build, phạm vi thử hoặc log để chuyển các test acceptance thành PASS |
| Cách cài TV mong muốn | Owner muốn cài trực tiếp, không đăng ký developer Samsung | Cần phân biệt phát hành trên store với cài development WGT theo quy trình chính thức; xem phần dưới |

## Cài WGT cá nhân

Không cần đưa ứng dụng lên Samsung Store để thử cá nhân theo luồng development của spec. Tuy nhiên [Samsung TV Device](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) yêu cầu Developer Mode và certificate profile khi kết nối/cài từ SDK. [Creating Certificates](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html) yêu cầu ứng dụng có chữ ký hợp lệ; khi tạo profile Samsung TV, tài liệu liệt kê Samsung Developers Portal account và DUID thiết bị.

Vì vậy chưa xác nhận được phương án WGT không Developer Mode/chứng chỉ/tài khoản tạo chứng chỉ. Nếu owner không muốn dùng tài khoản/quy trình này, phần bàn giao WGT phải giữ BLOCKED cho tới khi có phương án được xác minh và review theo spec; không tự thay WGT bằng website TV, không root hay bypass chữ ký. Dùng chứng chỉ hợp lệ đã có là trường hợp khác, nhưng hiện chưa có bằng chứng về chứng chỉ đó.

## Phạm vi tiếp tục

Đã tiếp nhận việc hoãn TV và kết nối provider. **G0 vẫn PARTIAL/BLOCKED**, không đổi thành PASS. Thông tin "cloud ok" không tự cấp quyền deploy/push/đăng ký/nâng cấp. Phạm vi ban đầu vẫn chỉ M0; đang chờ owner yêu cầu rõ chuyển M1 độc lập nền tảng theo kế hoạch đã có trong `PLAN.md` và `prompts/01_M1_SCAFFOLD.md`.

Không chạy lại YouTube/GitHub hay hardware trong lần bổ sung này. `evidence/environment.json`, `network.json` và các result files trước đó giữ nguyên như ảnh chụp trạng thái lúc test; thông tin firmware mới chỉ được bổ sung ở đây và các tài liệu trạng thái.

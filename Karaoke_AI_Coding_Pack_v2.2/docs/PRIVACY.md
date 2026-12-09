# Thông báo riêng tư — bản dự thảo vận hành V2.2

Ngày 09/12/2026. Chưa có dịch vụ production phát hành. **Chủ vận hành và địa chỉ liên hệ quyền riêng tư chưa cấu hình**; owner phải bổ sung kênh liên hệ trước khi mời người dùng thật, không dùng email giả. Tài liệu này mô tả implementation hiện tại, không phải chứng nhận tuân thủ pháp luật.

## Dữ liệu và mục đích

Host đăng ký bằng enrollment một lần; backend giữ định danh host, hash credential và trạng thái thu hồi để xác thực. Enrollment và file credential là bí mật, không gửi chat/log hoặc đặt trong repository. TV lưu credential bằng adapter encrypted storage, Windows dùng secure storage qua main process; an toàn trên thiết bị thật còn chưa nghiệm thu.

Khách không cần tài khoản, có tên hiển thị tùy chọn, session ID/hash và cookie bảo mật để giữ một trong5 phiên của phòng. QR là quyền vào phòng: payload encrypted và secret hash phía server; người có QR/code có thể xin vào khi phòng mở. Không công khai ảnh QR sống. Web strip QR fragment ngay khi nhận, không lưu secret trong localStorage/sessionStorage; cookie HttpOnly và CSRF/same-origin áp dụng. Host có thể revoke khách và khóa nhận khách, khách có thể rời phòng.

Hệ thống giữ queue hiện tại, video metadata, playback observed/desired và command receipts phục vụ đồng bộ/idempotency. Không có lịch sử bài đã hát, favorites hoặc kho media. Không ghi access token/raw QR/API key vào log có chủ ý. Rate limiting dùng dữ liệu định danh băm/HMAC; review access/retention log của nền tảng trước khi bật observability.

## Vòng đời và xóa

Code/QR giữ nguyên trong room đang hoạt động, không hạn4h. Phòng hết hạn sau60 phút không hoạt động toàn phòng; typing/heartbeat/reconnect không gia hạn, không idle riêng từng guest. Close/new/revoke vô hiệu hóa quyền cũ; closed-room tombstone chống resurrect không phải history. Command receipts có cửa sổ idempotency24h; closed-room tombstone theo retention7 ngày của config. Alarm cleanup có giới hạn và có thể trễ, nên đây không phải cam kết thời điểm xóa vật lý toàn bộ disk.

Search/playlist/video metadata cache có hard TTL tối đa20 ngày từ fetch, L1 tối đa15 phút, negative/suggestion30 phút; không kéo dài bằng đọc. Stale không được trả và alarm dọn cache/index có giới hạn. Corpus catalog do owner duyệt nguồn/provenance, không được giả nguồn hoặc scrape. TTL không phải cam kết còn được truy cập video trong thời gian đó. Xem [config gốc](../contracts/config.example.json), [schema](../contracts/schema-reference.sql) và [benchmark cleanup](evidence/M8/cleanup.json).

## Bên xử lý bên ngoài

Khi được cấu hình thật, Cloudflare xử lý API, cookie/session state, DO và static assets. Tìm kiếm chủ động gửi query cần thiết qua Worker tới YouTube Data API; gợi ý khi gõ chỉ dùng catalog nội bộ. Player chính thức trên host và thumbnail kết nối YouTube/Google trực tiếp; các bên này có thể nhận IP, thông tin client và dùng cơ chế riêng của họ. Web Controller không player. Không proxy/tải/lưu audio/video, không sửa quảng cáo. Chính sách nền tảng: [Cloudflare privacy](https://www.cloudflare.com/privacypolicy/), [Google privacy](https://policies.google.com/privacy), [YouTube terms](https://www.youtube.com/t/terms). Đây là liên kết tham khảo để owner/người dùng đọc; không tuyên bố đã audit chính sách pháp lý của họ.

Tránh tên nhạy cảm và không chia sẻ QR/code ngoài người được mời. Rời phòng để kết thúc phiên; host đóng phòng để vô hiệu quyền vào của tất cả khách. Khi mất thiết bị, owner revoke host credential qua công cụ vận hành, xác minh đóng phòng và cấp enrollment mới. Yêu cầu truy cập/xóa hoặc phản ánh sự cố gửi kênh owner còn phải bổ sung; không có contact dùng được ở bản chưa phát hành này. [Runbook](RELEASE_RUNBOOK.md) hướng dẫn xử lý mà không xuất secret vào bằng chứng.

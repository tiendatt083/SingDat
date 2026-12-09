# Phân tích toàn bộ wireframe V2.2

Đã đọc trực quan cả 14 PNG trong `docs/ui/screens/` trước khi viết spike. Ảnh chỉ chỉ dẫn layout, không phải UI đã triển khai. `reference-original` chỉ được giữ làm moodboard theo README, không dùng yêu cầu cũ. Các mã phòng, QR, video, quota, tên người trong ảnh không được nhập vào dữ liệu thực.

| Ảnh / Screen | Kết luận triển khai về sau |
|---|---|
| 01-home / H01 | Hero tạo phòng chủ động, help/settings, focus cyan; không tự create/search, không history/favorites. Continue chỉ khi backend xác nhận room còn active. |
| 02-room / H02 | Hai cột code và QR, 0/5 browser; code sáu số/QR thật và URL thực, hiệu lực theo phòng, không đếm ngược hay regenerate. |
| 03-waiting / H03 | CTA tìm bài, khu QR thu gọn và preview queue; empty thật, join lock/count lấy snapshot, host không cần guest để bắt đầu. |
| 04-search / H04 | Input + catalog suggestions và keyboard TV/IME; focus tách list và keyboard. Playlist chỉ xuất hiện khi owner cấu hình; không tự tạo ba playlist minh họa. |
| 05-results / H05 | Grid bốn cột, local tone filters, menu Add/Play now. Ảnh vẽ tám card, hợp đồng vẫn tối đa 50 upstream/10 UI mỗi trang khi vừa viewport; không đổi searchMaxResults hay uiPageSize theo ảnh. Metadata và thumbnail phải nguyên gốc từ API. |
| 06-playing / H06 | Ticker bài kế bên trái và code bên phải, ngoài iframe16:9; không QR/sidebar/controls che player, không dùng PNG player placeholder thay video. |
| 07-queue / H07 | Queue khoảng 2/3, device/admin 1/3; thao tác any waiting item, focus/cancel confirm rõ. Revoke khóa nhận khách theo backend; unlock có warning; close/new confirm. |
| 08-settings / H08 | Quota ước tính/reset PT, cloud/version/privacy/help; 26/100 và trạng thái connected trong ảnh chỉ minh họa, không hardcode success. |
| 09-desktop / H09 | Windows window có vùng điều khiển ngoài iframe; chế độ hát tập trung dùng H06; EXE là host đầy đủ, không local backend bắt buộc. |
| 10-web-join / W01 | Form code chuỗi giữ zero đầu, display name tùy chọn, QR qua camera ngoài; không login; xử lý error thật. |
| 11-web-search / W02 | Mobile input/list/catalog/playlist với hai tab; debounce/IME/request cancellation; không upstream khi gõ. |
| 12-web-control / W03 | Now playing metadata, pause/skip, up/down/priority/remove; không video/admin. Dù ảnh chưa vẽ đủ nút, resume và play now confirm vẫn P0 theo PRD. |
| 13-web-desktop / W04 | Responsive split search và control; cùng quyền Web mobile, không player/host controls, có keyboard/touch. |
| 14-web-terminal / W05 | Thông báo kết thúc và quay lại join; khi revoked/closed xóa session, không auto-join bằng credential cũ. Full/locked/offline có thông báo theo hợp đồng. |

NFR UI giữ safe margin4%, tiếng Việt rõ, D-pad/OK/Back và IME, focus graph có restore, targets44px cho Web. Những chi tiết ảnh không đủ để bỏ tính năng trong PRD/API. Không thấy mâu thuẫn nghiệp vụ cần tự đổi scope; khác biệt số card được giải thích bằng layout minh họa và ưu tiên hợp đồng.

Ảnh thực M0: `evidence/m0-browser-390.png`, `m0-browser-1280.png`, `m0-browser-1920.png`, `m0-youtube-attempt.png`. Đã mở ảnh baseline để kiểm tra chữ, focus, disabled config state và không tràn ngang. Đây là trang diagnostic có event log ngoài viewport, không nghiệm thu TV screens H01–H09 hay Web W01–W05.

# 01 — Đặc tả sản phẩm (PRD)
## 1. Ý tưởng và mục tiêu
Karaoke cá nhân, tiếng Việt, trải nghiệm như Music Box/YouTube TV: bật app, nhập vài ký tự, chọn video karaoke, hát và xếp hàng. Không kho video; lời hát có sẵn trong video YouTube. Người dùng có thể hát chỉ bằng remote TV hoặc chuột/phím laptop. Điện thoại/máy tính mở cùng website để chọn bài và điều khiển nếu muốn. Không cần đăng nhập cho khách, không mua tên miền/VPS. Không cần bật laptop khi TV chạy: backend cloud-first.

## 2. Sản phẩm bàn giao
| Sản phẩm | Vai trò | Bản bàn giao |
|---|---|---|
| Samsung TV | Host phát video, tìm bài, quản lý phòng, remote D-pad | WGT ký chứng chỉ cài cá nhân nếu model hỗ trợ |
| Windows | Host độc lập đầy đủ, không phải server bắt buộc hoặc remote TV | Bộ cài NSIS Karaoke-Setup.exe, app icon, uninstall |
| Web Controller | Trình duyệt mobile/tablet/PC; điều khiển phòng TV hoặc EXE | URL HTTPS workers.dev, không cài app |
| Backend | Room/auth/queue/search/cache/quota, bảo mật | Cloudflare Worker + DO + static assets |
| Handoff | Tái lập build, test, deploy | Source + lockfile + migrations + config mẫu + guide + evidence |

## 3. Quyết định bắt buộc
| ID | Yêu cầu |
|---|---|
| D01 | TV .wgt Tizen cài cá nhân; Windows .exe Electron ngang hàng; không yêu cầu store công khai. |
| D02 | Mỗi host một phòng; TV và EXE có thể hát đồng thời ở phòng khác nhau; không tự tạo phòng khi mở app. |
| D03 | Web dùng được trên điện thoại và PC; cần join QR hoặc code, không phát video thực tế. |
| D04 | Tối đa 5 phiên browser hợp lệ/phòng, tự nhận nếu còn slot và host không khóa; host không tính. |
| D05 | Code ngẫu nhiên 6 chữ số, giữ số 0 đầu; QR token ngẫu nhiên riêng; hiệu lực suốt phiên phòng. Không tự đổi mã/QR. |
| D06 | Phòng tự kết thúc sau 60 phút không hoạt động; không hard TTL; không idle riêng browser. Host close/new thu hồi tất cả. |
| D07 | Web toàn quyền thao tác bài hát: thêm/xóa bất kỳ bài chờ, reorder, ưu tiên, phát ngay, pause/resume, skip. Host-only: tạo/đóng phòng, thiết bị, khóa join, revoke. |
| D08 | Chỉ YouTube Data API + IFrame API chính thức. Không lưu media/lời, không proxy media, không chặn quảng cáo; có thể có ads. |
| D09 | Smart Search: gợi ý nội bộ theo tên/ca sĩ khi gõ, có dấu/không dấu, fuzzy nhẹ; không gọi search.list cho từng ký tự. |
| D10 | Cache Search/Playlist/Metadata tối đa 20 ngày, L1 RAM 15 phút, Suggestion/Negative 30 phút; dữ liệu API được dọn đúng hạn. |
| D11 | 100 search.list/ngày mặc định; không cần xin tăng; 1000 chỉ tùy chọn nếu Google duyệt. Duyệt tuyển tập YouTube trong app; hết quota không dừng phát. |
| D12 | Không history, favorites, recent searches theo người dùng, dán link/ID, hoặc yêu cầu mở YouTube để chọn bài. |
| D13 | Cloudflare Free + Hono/DO/native WS; không phụ thuộc LAN/laptop; Internet cần cho các nền tảng. Không tự mua dịch vụ. |
| D14 | UI dark, TV 16:9, player lớn với ticker bài kế + mã phòng ngoài player; không QR/queue/card/overlay che YouTube khi phát. |

## 4. Ma trận quyền
| Thao tác | Host TV/EXE | Web đã join |
|---|---|---|
| Tìm, gợi ý, duyệt tuyển tập, lọc tone | Có | Có |
| Thêm cuối queue, xem bài hiện tại | Có | Có |
| Xóa bất kỳ bài chờ, đổi thứ tự, ưu tiên | Có | Có |
| Phát ngay (xác nhận ngắt bài hiện tại), pause/resume, skip | Có | Có |
| Video, fullscreen và player reports | Có | Không |
| QR/code, thiết bị, khóa join, revoke từng/tất cả | Có | Không |
| Tạo, kết thúc, mở phòng mới | Có | Không |
| Rời phòng của mình | Đóng/thoát host | Có |

## 5. Chức năng chi tiết (P0 cho cả ba nền tảng)
| ID | Chức năng | Kết quả yêu cầu |
|---|---|---|
| FR01 | First-run host setup | Enrollment một lần do chủ app cấp; không nhúng secret; health check, Home, tiếp tục nếu phòng còn hoạt động. |
| FR02 | Tạo phòng | Explicit, idempotent, code/QR, URL nhập mã, 0/5; không phụ thuộc guest. |
| FR03 | Web join | Camera scan QR hoặc nhập 6 số; tên tùy chọn, tự cấp session; refresh/reconnect không thêm slot. |
| FR04 | Vòng đời | Room idle 60 phút; mọi credential cũ vô hiệu; close/new không mang queue cũ. |
| FR05 | Quản lý browser | 5 phiên tối đa; online/offline, revoke, revoke all, khóa/mở nhận khách. |
| FR06 | Gợi ý | Debounce 250ms, 2 ký tự mặc định, tối đa 8 gợi ý; có dấu/không dấu, prefix, theo ca sĩ, fuzzy; không gọi upstream. |
| FR07 | Tìm kiếm karaoke | Explicit chọn gợi ý/Enter; tự thêm karaoke vào truy vấn; kết quả thực có YouTube attribution, title/channel/thumbnail gốc. |
| FR08 | Phiên bản | Tất cả/Tone nam/Tone nữ/Song ca/Beat; lọc ngay danh sách đã nhận, nhãn suy đoán không bảo đảm đúng tone; tìm thêm theo tone chỉ khi chủ động. |
| FR09 | Tuyển tập | Duyệt playlist đã cấu hình; tìm trong playlist đang tải; không bulk thu thập toàn YouTube. |
| FR10 | Cache/quota | L1/L2, TTL, de-dup, rate limit, counter PT, cảnh báo 80/90/100%, fallback nội bộ; không retry vô hạn. |
| FR11 | Queue | FIFO, mỗi lượt thêm item ID riêng (có thể hát trùng video); tối đa đề xuất 100 bài chờ; priority/reorder/remove nguyên tử. |
| FR12 | Player | Một IFrame trên host; bài đầu/auto-next khi visible và được phép; báo ready/buffering/blocked/playing/paused/ended/error; không tự tìm bài ngẫu nhiên. |
| FR13 | Realtime | Host/Web cùng snapshot version, reconnect/resync, lệnh idempotent, không double skip, không lẫn phòng. |
| FR14 | TV UX | D-pad/OK/Back, IME/keyboard, focus có thể thấy và reachable, đọc từ xa, no overlay. |
| FR15 | EXE UX | Chuột/phím, Enter/Esc, fullscreen; khởi động độc lập, no local server; bộ cài thật. |
| FR16 | Web UX | Join, search/suggest/results, now playing info/queue, drag + nút lên/xuống, pause/resume/skip, leave, responsive. |
| FR17 | Help/settings | Version, cloud status, quota ước tính, privacy, hướng dẫn, không hiển thị API key; host có điều khiển phòng. |
| FR18 | Error recovery | Loading/empty/network/revoked/full/closed/quota, player blocked/153/unembeddable; không fake success, không mất toàn queue. |

## 6. Luồng chính
- Host: launcher -> setup nếu cần -> Home -> Tạo phòng -> QR/code -> Bắt đầu -> Chờ -> Tìm -> Gợi ý -> Kết quả -> Thêm/Phát ngay -> Player -> Queue/Thiết bị. Back từ player đến màn riêng phải pause nếu player không còn visible. Đóng phòng -> confirm -> Home; mở mới -> close trước, create sau.
- Browser: mở link `/join` hoặc QR -> nhập code nếu không có token -> join -> cookie -> search hoặc controller -> gửi lệnh HTTP -> backend ACK + snapshot -> host xử lý video -> observed state trở lại browser. Rời phòng chỉ revoke chính phiên đó.
- Hết quota: gợi ý/catalog, cache hợp lệ, playlist đang duyệt, queue và player vẫn có thể dùng; nếu bài mới không có dữ liệu, báo thời điểm reset và không giả kết quả.
- Mất host: khóa join/mutation từ web sau grace 120s (đề xuất); hiển thị offline, giữ queue cho tới room expiry. Host reconnect trước expiry lấy snapshot, reconcile player. Không drain queue khi mất mạng.

## 7. Không thuộc phạm vi
Native Android/iOS, Android TV/LG, login Gmail cho khách, mua nhạc, chấm điểm/ghi âm/micro/mixer/tone-shift âm thanh, phát offline, thương mại, history/favorites, external link paste, nhiều nhà cung cấp, tự điều khiển âm lượng vật lý. Không hứa ad-free, tìm kiếm vô hạn, 100% uptime hoặc tương thích mọi Samsung.

## 8. Chỉ tiêu phi chức năng
TV nhẹ: 1 iframe, 10 kết quả hiển thị/lần, lazy thumbnail, không tải toàn cache xuống TV, CSS đơn giản, không fetch từng ký tự tới YouTube. Mục tiêu đo p95 cập nhật queue <1s sau ACK, gợi ý backend p95 <300ms ở mạng tốt (không phải cam kết). Test 720p/1080p, zoom Web, font Việt, touch 44px, keyboard. Bảo mật TLS, token, quyền server, rate limits, dữ liệu tối thiểu, privacy. Mọi lỗi/gate phải có evidence.

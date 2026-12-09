# ADR-0008 — Web Controller cùng origin, cookie và realtime

09/12/2026 Asia/Saigon; chỉ M7. Local implementation/tests có bằng chứng; chưa nghiệm thu cloud/physical/native hoặc release toàn sản phẩm.

## Quyết định

Thay scaffold `apps/web` bằng responsive React/Vite Controller W01–W05. Không dùng shared host UI/player/platform native trong Web; dùng `core/contracts/api-client` chung và WebApiClient riêng không có host/admin/enrollment/player-report methods. Không thêm backend/server framework, không đổi DO/schema/migration/TTL/quota/lifecycle/phân quyền. Windows/TV vẫn là host độc lập.

WebApiClient luôn dùng origin của trang và cookie `credentials: same-origin`; không nhận bearer, không lưu credential trong URL/localStorage/sessionStorage. Requests có DTO runtime validation, path guard, body JSON/custom CSRF header, timeout10s/response1MiB/redirect:error; server tiếp tục check Origin/role/room/session/deadline mọi HTTP/WS action. CSP Web chỉ scripts/styles self, thumbnails official; `frame-src 'none'; media-src 'none'`. Việc cho ảnh YouTube không cho IFrame/script player vào Web. Worker và Vite CSP nhất quán.

## Join và vòng đời

QR fragment được consume đúng một lần ở entrypoint, validate cấu trúc rồi xóa fragment/query bằng replaceState **trước network**. Token chỉ ở memory cho exchange/retry thủ công; không log/copy/lưu. Đây là xóa sớm hơn yêu cầu “sau exchange” để tránh reload/history giữ credential. QR không đặt tên bắt buộc; manual giữ code chuỗi6 số và tên tùy chọn. Join cùng payload giữ requestId qua retry khi response/cookie bị mất; receipt server bảo đảm không thêm slot. Payload khác dùng requestId khác.

Sau join URL chỉ còn `/room/:id` (ID không là credential), cookie HttpOnly/Secure/SameSite Strict là quyền truy cập. Reload/tab mới cùng profile gọi state/ticket, **không gọi join**; browser tabs cùng một slot. Số phiên5 do RoomDO transaction, không do UI. Leave chỉ chuyển về join sau HTTP ACK và Set-Cookie xóa phiên. Offline không giả leave thành công.

RoomRealtimeClient nhận snapshot/version, reconnect/backoff/resync và terminal events có sẵn từ M4. UI dừng transport khi browser offline, giữ snapshot để xem, disable mutation và mở lại transport khi online; không queue/replay command hoặc join. Revoke/close/unauth clear controller/query/drag/confirmation state, server expire HttpOnly cookie, hiển thị terminal. Không online event/retry timer nào tự cấp lại session. Trở lại form là thao tác riêng của người dùng.

## Điều khiển và UI

Mobile/tablet dùng tabs Tìm bài/Hàng đợi; desktop>=1024px có hai cột. Nội dung dài dùng vertical scroll; không horizontal overflow ở390/768/1440. Touch targets44px, keyboard Tab/Enter/arrows/IME, modal native dialog có cancel trước, focus trap/restore. Wireframes là bố cục tham khảo, không hardcode tên/code/danh mục hoặc dùng PNG làm component.

Suggestions250ms/min2/max8, IME cancellation và sequence guard, chỉ catalog server. Search explicit50→10, filter/paging nội bộ, playlist on-demand/lọc trong page đã tải, quota80/90/100 với confirmation/reset/context. Không auto-search khi join/reconnect. Catalog/playlists production mặc định rỗng, không seed mẫu thành dữ liệu thật.

Queue dùng canonical HTTP command, UUID/payload, expectedVersion cho remove/move và expectedPlaybackId cho skip/pause/resume/playNow. Pointer Events drag handle chụp snapshot/version khi bắt đầu kéo, server quyết định commit; vẫn có Lên/Xuống/Ưu tiên/Xóa cho mọi bài chờ. Lựa chọn phát ngay chụp playbackId vào modal, xác nhận cũ sau host skip bị từ chối. Không sửa queue/observed lạc quan trước ACK/snapshot. “Server đã xác nhận” tách riêng “Host báo …”; Web không gửi observation hoặc giả playing.

## Chiến lược kiểm chứng

Browser suite chạy **built UI → HTTP/WS socket thật → Worker/SQLite DO local**, không route mock API/bridge WS. Chỉ catalog/provider/host observed witness và thumbnail là fixture có nhãn; delay/drop response riêng cho fault tests. Browser dùng loopback development transport vì không cài CA vào OS/browser và không bỏ TLS verification. Cookie flags giữ nguyên; việc Chrome chấp nhận Secure cookie ở loopback không là proof Safari/cloud.

Suite riêng dùng HTTPS/WSS network thật với chứng chỉ test ephemeral SAN localhost/127.0.0.1. Node test client trust đúng certificate đó bằng CA option, `rejectUnauthorized:true`, hostname validation vẫn bật; thiếu CA bị từ chối. Không sửa trust store toàn máy, không ignore certificate errors, không tắt TLS/sandbox/CSP/auth. `ws@8.23.1` đã nằm trong lock graph M6, nay khai báo devDependency trực tiếp chỉ để làm **test client**, không vào Worker/browser production.

Production Worker không import các lớp M7 test. Browser suite dùng wall clock để rate window tiến bình thường khi refresh/multi-tab; fake-clock SQL override chỉ dùng exact-boundary tests. Network suite kiểm fake315 phút active, QR/code không đổi, guest không idle riêng và exact room idle deadline. Đây không là315 phút video thật.

Xem [report](M7_REPORT.md), [runbook](M7_SETUP.md), [network evidence](evidence/M7/web-integration-results.json), [browser evidence](evidence/M7/web-e2e-results.json). Audit còn11 moderate dev/build,0 high/critical/runtime; source scan riêng. Public HTTPS/WSS/browser physical, YouTube/corpus coverage, Free account, signed WGT/EXE/native identity còn pending. Không tự deploy/push/nâng plan hoặc chuyển M8.

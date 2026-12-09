# M7 — Web Controller mobile/PC

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Build one responsive website with full song controls.

## Công việc
- Join from QR fragment or 6 digits/name, cookie exchange, no login, refresh/reconnect retains slot, leave. Handle full/locked/closed/revoked, strip QR fragment, no auto rejoin. Same-origin app with proper CSRF.
- W02/W03 mobile tabs and W04 desktop split, autocomplete local catalog, filters/playlist/result, add, current observed status, remove any/reorder/up/down/priority/playNow confirm/pause/resume/skip. No player/admin/secret. All operations backend enforced and confirmed.
- Playwright mobile 390, tablet768, PC1440, 6 sessions, keyboard/touch, race and offline. Screenshot actual rendered components and verify layout.

## Gate
T03–05, T20,T25,T31–34. Responsive and real WSS/control integration.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

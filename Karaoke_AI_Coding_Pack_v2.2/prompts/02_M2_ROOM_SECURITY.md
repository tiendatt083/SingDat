# M2 — Room/auth/lifecycle

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Implement directory and room authority before UI.

## Công việc
- One-time host enrollment/credential revocation; create saga unique code/host; stable encrypted QR, hash, manual code, automatic join, cookie/CSRF, 5 slots under transaction.
- Lifecycle 60m room-wide, no guest idle, no fixed QR TTL. Host presence/grace, lock/revoke/leave/close/new, stale index cleanup/tombstone. Auth before every API/WS/command; rate limits. No rejoin on old session, lock admissions after revoke.
- Fake clock tests 59:59/60:00, >4h activity, 6 concurrent joins, restart/alarm delay, leading zero, idempotent create/cross-room, host-only admin. Use real QR generation library in integration test when available; no placeholder QR in final app.

## Gate
T01–10, T24–25 auth parts; no unauthenticated commands. Record concurrency and clock tests.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

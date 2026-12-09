# M4 — Queue / player / realtime

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Implement authoritative room state and playback adapter.

## Công việc
- HTTP commands canonical, idempotency key payload hash, expectedVersion, expectedPlaybackId, atomic reorder/remove/advance, limit100, no history. Add first, priority, playNow confirmation, skip pause resume. Validate video metadata server-side.
- WSS tickets, hibernation auth, snapshot/version/generation, reconnect and role-scoped events. Host reports actual progress/observed, no heartbeat idle extension. Player official adapter and fake adapter only for tests. Error handling 153/blocked/100/101/150/network, prevent drain; no overlays.
- Test simultaneous skip+ENDED, stale reports/generation, duplicate commands, room close while socket open, network resync, user gesture. Verify source refs to official policy.

## Gate
T07, T20–25, T33–34. Unit/DO integration/e2e fixture evidence.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

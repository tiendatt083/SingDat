# M0 — Compatibility spike

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Kiểm chứng khả năng chạy thật trước khi xây hệ thống. Đọc deployment và acceptance.

## Công việc
- Inspect OS/SDK/runtime; collect model/firmware and registered app identity. Build minimal official IFrame page (local WGT/EXE vs hosted HTTPS), actual permitted video, no mock claims. Record ready/play/ended/blocked/153, referrer strategy, actual video sound, remote keys, TLS/CORS and WSS. No ad changes.
- Check SQLite DO in local Wrangler: SQL migration, transaction, FTS5 or fallback, alarm/hibernation; Free tier and actual quota if account authorized. Verify actual dependency versions/Tizen JS target.
- Deliver spike directory, scripts, compatibility matrix and ADR describing chosen app surface; if blocked (no TV/key/cloud access), exact steps for owner and no hardware PASS. No full app UI yet.

## Gate
G0; T27 partial evidence only, T34 platform constraints. Owner explicitly approves continuing platform-independent work if physical checks blocked.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

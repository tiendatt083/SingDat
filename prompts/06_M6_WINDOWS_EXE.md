# M6 — Windows installer

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Build independent Electron host, not remote-only.

## Công việc
- Reuse host-ui/core, mouse/key/fullscreen, secure main/preload storage/navigation, no Node in renderer, sandbox/CSRF/auth. No local server dependency. Same search/queue/QR/device/room features as TV.
- Electron-builder NSIS, stable appID/icon/arch, Windows build runner. Verify installer SHA-256, clean install without Node, real video/room/QR/keyboard, uninstall. Document unsigned SmartScreen and signing limitations, never disable security.
- Run independent TV/EXE rooms (mock integration then real if available); no cross-room and shared quota.

## Gate
T29–30/T36 Windows; real installer evidence, not merely renderer build.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

# M5 — Samsung TV app

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Build host UI with actual Tizen compatibility.

## Công việc
- H00–H08 from UI spec/screens. Home/create/waiting/search suggestions/filters/results/queue/device/settings/terminal; no histories. Real QR; code + URL, no 4h. TV focus graph/IME/back, 720/1080, no clipping.
- Player top ticker/room text outside iframe only; no overlays. Real adapter, user gesture blocked, pause when hidden. Host admin and full local search/control without Web.
- Package config.xml/icon/target/polyfills per M0. Build signed WGT only if cert available; install on actual model with permission; capture remote/launcher/actual playback and laptop off tests. If unavailable mark BLOCKED, give build commands.

## Gate
T26–28/T36 TV; UI test and actual device proof separate.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

# M8 — Deploy / final acceptance

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Release only with evidence and authorization.

## Công việc
- Run all tests, secret/policy scan, migration and rollback checks, quota/storage/free plan benchmark, catalog/playlist coverage review. No sample corpus presented as complete.
- With permission deploy staging and production Cloudflare Free, secrets via dashboard/CLI, confirm HTTPS/WSS/health. Test actual YouTube under real quota. Owner enroll TV and EXE, test QR from mobile/PC, laptop OFF, independent rooms, full lifecycle, reboot.
- Generate release manifest WGT/EXE hashes, live URL, Git SHA, versions, screenshots/logs and test matrix. Complete installation/operation/privacy/troubleshooting and rollback guide. Mark hardware/credentials/coverage blockers explicitly; do not declare ready when G4 unmet.

## Gate
G1–G5 and T01–36. No outstanding critical auth/player/installer blocker for release.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

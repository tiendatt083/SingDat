# M1 — Scaffold and contracts

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Create reproducible monorepo and shared contracts.

## Công việc
- Create apps/tv, desktop, web, worker; packages/contracts, core, host-ui, player, api-client, platform; TypeScript strict, npm workspaces, lockfile, .gitignore.
- Runtime validation of DTOs/errors/events; config defaults from JSON; separate DO migrations per schema section, test upgrade, no native sqlite driver in worker. Worker Hono routes/asset fallback and bindings; mock provider test-only; /health.
- Root scripts exact from deployment; CI lint/typecheck/unit/build, integration test runner and fixtures; secret scan. Document env and versions. No dead production API stubs claiming success. Build minimal shells labeled scaffolding.

## Gate
G1 scaffold; lint/typecheck/build/unit pass; verify schema and FTS fallback in local DO, not just sqlite.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

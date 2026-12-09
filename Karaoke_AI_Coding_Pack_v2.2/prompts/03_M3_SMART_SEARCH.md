# M3 — Smart Search / cache / quota

Đọc AGENTS.md, MASTER_PROMPT.md, docs/01–09 và trạng thái milestone trước. Chỉ thực hiện milestone này, không sửa scope ngầm.

## Mục tiêu
Implement quota-efficient search independent of UI.

## Công việc
- Catalog import CSV provenance, validation report, normalization/FTS5/fuzzy bounded candidates; suggestions 2 chars max8 debounce client later. No API while typing. No fake corpus. Playlist owner config, on-demand page, not scrape/mirror.
- SearchQuotaDO query-specific cache + metadata/playlist TTL20d and L1 15m, negative/suggestion30m; cap/cleanup, no stale reads, no extend TTL on read. Preserve original title/channel/order/source; 50 upstream /10 UI; local filters; selected playlist browse.
- Atomic quota PT timezone, ordinary separate, lease/single-flight, rate limits, thresholds 80/90/100 and degraded mode. Validate real upstream only with permission/key; fixture counts tests all failures. Catalog/playlist gaps reported before release.

## Gate
T11–19, T35 search parts; 5 identical normal calls=1, expired boundary, 101st blocked, no upstream suggestions.

## Báo cáo bắt buộc
Danh sách file sửa + lý do, commands đã chạy/exit code, test IDs và evidence paths, screenshot nếu UI, blockers và hướng tái hiện. Cập nhật IMPLEMENTATION_STATUS.md. Không đánh PASS khi chưa chạy, không deploy/push/upgrade khi chưa cho phép. Dừng sau gate, đề xuất prompt kế tiếp.

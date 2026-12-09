# Kế hoạch milestone đã khóa phạm vi

Chỉ M0 được thực hiện trong lượt này. Không tạo monorepo ứng dụng/M1 khi G0 blocked hoặc chưa có yêu cầu tiếp theo.

| Milestone | Phạm vi theo prompt | Điều kiện chuyển / bằng chứng |
|---|---|---|
| M0 | Repo/env/dependency + IFrame surfaces + DO/SQLite/FTS/alarm/hibernation + matrix/ADR | G0; local evidence có, native player/T27, HTTPS/WSS và account vẫn BLOCKED. Owner cần chấp thuận rõ nếu muốn tiếp tục phần độc lập nền tảng trong lúc chờ thiết bị. |
| M1 | npm workspaces, strict contracts/runtime validation, app/package shells, migrations version, CI | G1: npm ci, lint, typecheck, unit/integration/build thật. Module/test paths theo traceability, không fixture vào prod. |
| M2 | Directory/Room enrollment/auth/QR/stable code, 5 session,60m lifecycle, revoke/close saga | T01–10, T24–25 auth; clock boundary/concurrency/rate/auth/terminal. |
| M3 | Catalog provenance validator, bounded FTS/fuzzy, explicit search,20d TTL/L1/negative,PT quota | T11–19,T35 search; sample6 dòng không production coverage, playlists chờ owner. |
| M4 | Queue atomic/idempotent commands, desired/observed, player generation, WS tickets/snapshot/reconcile | T07,T20–25,T33–34; skip+ended race, preserve queue offline, no drain/overlay. |
| M5 | H00–H08 TV UI/remote/IME, official player, WGT signed | T26–28/T36; actual target UA55TU8100KXXV, firmware và identity xác minh lại; laptop OFF. |
| M6 | Electron secure main/preload, host UI,NSIS installer/hash/clean Windows | T29–30/T36; native identity ADR cần đóng, actual playback/install/uninstall. |
| M7 | W01–W05 responsive Web, QR/cookie/CSRF, full song controls, no player/admin | T03–05,T20,T25,T31–34; Playwright390/768/1440 và real WSS. |
| M8 | Authorized deploy, full tests/benchmark/quota/coverage/rollback/handoff | G1–G5,T01–36; owner permission cho staging/prod riêng, không tự đăng ký/upgrade/push. |

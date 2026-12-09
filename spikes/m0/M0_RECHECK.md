# Rà soát lại M0 theo prompt owner gửi

Ngày 08/12/2026 (Asia/Saigon). Phạm vi: **chỉ M0**. G0 tiếp tục **PARTIAL / BLOCKED**; không chuyển M1.

## Đầu vào và phạm vi kiểm chứng

Đã đọc lại AGENTS, MASTER_PROMPT, README, docs 01–09/status, prompt M0 và source/tests spike hiện có. Giữ các yêu cầu V2.2, schema gốc và cấu hình lifecycle/cache/quyền nguyên trạng. Phân tích 14 wireframe từ lượt M0 trước giữ tại `UI_REVIEW.md`; lần này không xây UI sản phẩm.

Owner báo TV UA55TU8100KXXV, firmware `T-NKLUABC-2743.0, A2811712/011300, BT-S`; hiện chưa có TV. Thử YouTube/GitHub hoãn theo owner vì mạng công ty chặn. App/cloud OK là owner-reported, không có bằng chứng mới để đánh PASS native playback, TLS/WSS hoặc quota tài khoản. Không lặp request provider trong lượt rà soát này.

## Các khoảng trống được sửa trong spike

| File | Thay đổi / lý do |
|---|---|
| `scripts/audit.mjs` (mới), `package.json` | Báo phiên bản dependency thực đã cài, đối chiếu manifest/lockfile, kiểm binary workerd/TypeScript và nguồn ba schema sinh. Không dùng registry-only metadata làm bằng chứng đã chạy. |
| `scripts/runtime.mjs` | Kiểm cổng 8790 trước khi spawn và xác nhận `/health` đúng scope M0; tránh báo PASS hoặc gửi probe vào server đang tồn tại. Ghi nhận lỗi spawn thay vì bỏ lọt. |
| `scripts/runtime.test.mjs` (mới) | Phép thử cổng đã bị chiếm: runner phải từ chối trước khi spawn, dịch vụ cũ vẫn giữ nguyên. |
| `package.json` | `test:electron` build empty-config như browser suite; không phụ thuộc `config.local.json` đang có video được duyệt. Trước đó nhánh Electron khi có binary có thể fail assertion missing-config chỉ vì config của owner. |
| `src/electron.cts` | Tách `userData` vào `.state/electron-profile`; không dùng profile Electron mặc định của máy. Chưa chạy được Electron thực, sửa này chỉ được typecheck/build và review source. |
| `scripts/environment.ps1` | Phân biệt firmware owner báo với firmware quan sát thực, phát hiện CLI trên PATH thay vì hardcode kết luận SDK chưa cài. |
| `README.md`, `REPORT.md`, `COMPATIBILITY_MATRIX.md`, `ADR-0001-host-surface.md`, `docs/IMPLEMENTATION_STATUS.md` | Bổ sung lệnh tái hiện, bằng chứng mới và giới hạn kết luận; không đổi status hardware thành PASS. |

Các kết quả/log/ảnh trước được lưu tại `evidence/before-m0-recheck/` trước khi chạy lại. `commands.jsonl` tiếp tục append, không xóa lịch sử thất bại. Git SHA N/A vì pack không có `.git`; source hashes ở `evidence/inventory.json`.

## Kết quả lệnh

Các lệnh có prefix `recheck-` trong `evidence/commands.jsonl`, ghi cwd, timestamp UTC, exit code và log. Cwd là `spikes/m0`. PASS chỉ áp dụng phạm vi từng phép thử; chưa có G1/production lint hoặc domain tests của các milestone sau.

| Lệnh | Trạng thái | Evidence |
|---|---|---|
| `npm ci --include=optional` | PASS / exit 0 | `evidence/recheck-npm-ci.log`; 96 packages cài, audit báo 0 vulnerabilities tại thời điểm chạy |
| `npm run build` | PASS / exit 0 | `evidence/recheck-build.log`; chrome69 syntax target, không hardware PASS |
| `npm run typecheck` | PASS / exit 0 | `evidence/recheck-typecheck.log` |
| `npm run check:scripts` | PASS / exit 0 | `evidence/recheck-scripts.log`; 13 Node scripts kiểm syntax |
| `npm run audit:offline` | PASS / exit 0 | `evidence/recheck-audit.log`, `offline-audit.json`; M0-TOOLCHAIN-01, M0-SCHEMA-01 |
| `npm run test:runner` | PASS / exit 0 | `evidence/recheck-runner.log`; M0-RUNNER-01: cổng bận không spawn/dừng dịch vụ khác |
| `npm run test:integration` | PASS / exit 0 | `evidence/recheck-integration.log`, `integration-results.json`; 7 subtests PASS, counter 12→24 qua 12 commits, 24 còn sau restart |
| `npm run test:hibernation` | PASS / exit 0 | `evidence/recheck-hibernation.log`, `hibernation-results.json`; cùng socket qua forced eviction, attachment sequence 1→2 với instance mới |
| `npm run test:browser` | PASS / exit 0 | `evidence/recheck-browser.log`, `browser-results.json`; 5 subtests PASS, 3 ảnh `m0-browser-*.png` đã mở kiểm tra thực |
| `npm run test:electron` | BLOCKED / exit 2 | `evidence/recheck-electron.log`, `electron-results.json`; thiếu binary, không request GitHub mới và không launch |
| `npm run test:security` | PASS / exit 0 trong phạm vi heuristic | `evidence/recheck-security.log`, `security-results.json`; 196 file text/bundle/log đã quét, không findings; không phải nghiệm thu đầy đủ T34 |
| `powershell -NoProfile -File scripts/environment.ps1` | PASS / exit 0 trong phạm vi inspect | `evidence/recheck-environment.log`, `environment.json`; Node 24.18.0 LTS/npm 11.16.0/Windows 11 x64, Tizen/SDB chưa thấy trên PATH và các thư mục đã kiểm |

Ảnh diagnostic thực: [390px](evidence/m0-browser-390.png), [1280px](evidence/m0-browser-1280.png), [1920px](evidence/m0-browser-1920.png). Chữ/focus/disabled state/no horizontal overflow đã được xem; không có ảnh native player hoặc video đang phát mới. Screenshot browser được resize sau khi trang load nên trường viewport trong event `surface` mô tả thời điểm load, không phải kích thước của từng ảnh sau resize.

Các sửa đổi runner đã được kiểm bằng negative test và toàn bộ browser/integration dùng runner mới; sửa tách config Electron được build/typecheck và review, runtime vẫn BLOCKED. Không còn lỗi test cục bộ đã chạy cần sửa; giới hạn external/hardware vẫn là gate chưa đạt.

## Gate và việc còn lại

- G0: **BLOCKED** đến khi có kiểm chứng native player identity/surface, TV và HTTPS/WSS thực. Các PASS cục bộ không thay cho T27.
- T27: **BLOCKED / chỉ partial evidence M0**. Đã có model, firmware owner báo, target theo tài liệu và harness; chưa ký/cài WGT hoặc quan sát hình/tiếng/remote.
- T34: **PARTIAL / chưa nghiệm thu**. Có probe Origin/CSP/secret scan; Electron runtime, product auth/rate/role và installed identity chưa đủ bằng chứng.
- Ready/play/ended/blocked/153, âm thanh/quảng cáo, TV remote/IME, local WGT/EXE so với hosted HTTPS: chưa có quan sát mới. Giữ `NOT TESTED/BLOCKED`, không giả event. Log request YouTube thực trước đó còn trong `youtube-results.json`.
- Actual Cloudflare Free account/quota, Google quota và live WSS: owner-reported hoặc NOT TESTED, không suy ra từ local runtime.

Các bước owner khi thiết bị/mạng sẵn sàng nằm trong `README.md`, `TV_TARGET.md`, `OWNER_UPDATE.md` và `ADR-0001-host-surface.md`. ADR về surface vẫn PENDING DEVICE VALIDATION; không tự giả app identity hoặc quyết định platform bằng build output.

Không deploy/push/đăng ký dịch vụ hoặc thiết bị/nâng plan; không thử vượt chặn mạng, không thay đổi quảng cáo hay bảo mật. Dừng sau M0. Prompt tiếp theo để owner xem xét riêng là `prompts/01_M1_SCAFFOLD.md`.

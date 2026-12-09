# Karaoke System v2.2 — AI Coding Pack
**07/12/2026 | Tiếng Việt | Đặc tả trước triển khai**

## Trạng thái triển khai hiện tại

Đã kiểm chứng phần local **M8; RELEASE BLOCKED, G4 chưa đạt**.66 unit,100 integration,27 browser,10 packaging source checks và4 release checks PASS trong scope. Sửa production native fetch receiver defect của provider và kiểm lại bằng bundle thật với fixture upstream. **M7 lưu trữ chứa defect, chưa đủ điều kiện rollback.** Chưa public deployment, actual YouTube/corpus, signed WGT/EXE/native/device acceptance. Owner hoãn services; không deploy/push/upgrade/remote CI. Xem [báo cáo M8](docs/M8_REPORT.md), [runbook](docs/RELEASE_RUNBOOK.md), [rollback](docs/ROLLBACK.md), [privacy](docs/PRIVACY.md), [manifest](docs/evidence/M8/release-manifest.json), [status](docs/IMPLEMENTATION_STATUS.md). M0–M7 là lịch sử; không gọi sản phẩm hoàn chỉnh.

Chạy từ root với Node24.18.0 LTS/npm11.16.0:

```powershell
npm ci --include=optional
npm run lint
npm run typecheck
npm test
npm run build
npm run test:integration
npm run test:e2e
npm run test:web
npm run test:security
npm run test:release
npm run inventory
npm run release:manifest
npm run release:check
npm run dev
```

Dev URL: `http://127.0.0.1:8877/` (Web Controller), `/join` (QR/code), `/room/:id` (cookie session), `/tv/` (TV host). `/desktop/` trong browser yêu cầu mở ứng dụng vì thiếu native bridge; không giả credential. Windows UI nằm trong app đóng gói local, không cần serverlocalhost; dịch vụ cloud HTTPS vẫn bắt buộc. Không auto-create/search khi launch; catalog/playlists default rỗng, seed không auto-import. `build:tv` target chrome69; `prepare:tv`/`package:tv` vẫn cần origin/SDK ID/profile/surface đã kiểm chứng. Web browser tests dùng actual local HTTP/WS; suite riêng xác minh TLS HTTPS/WSS bằng certificate test riêng. Provider/clock/host observation fixtures có nhãn; không actual YouTube/cloud/hardware. Dependencies còn11 moderate dev/build advisories,0 high/critical, runtime audit0; xem [audit](docs/evidence/M8/dependency-audit-summary.json). `test:release` cần18 archived M7 artifacts; xem runbook về .gitignore/CI retention. `release:manifest` tạo audit, `release:check` hiện exit2 vì BLOCKED; không deploy. Dừng sau M8.

Windows commands (hiện native/package trả BLOCKED vì không có binary):

```powershell
npm run test:desktop
npm run test:desktop:package
node node_modules/electron/install.js
npm run test:desktop:native
npm run package:win
```

Khi official download/NSIS thành công mới có `dist/installers/Karaoke-Setup.exe` và SHA256 record. Chưa chạy clean install không Node, uninstall, DPAPI/OS fullscreen/restart/update hoặc actual playback. Không tắt SmartScreen/TLS/sandbox. [Runbook M6](docs/M6_SETUP.md) phân biệt từng bước chưa chạy và quy trình nghiệm thu owner làm sau. Native identity vẫn cần compatibility spike riêng; không cấu hình giả HTTPS/Referer để cho qua.

## Bắt đầu
1. Giải nén vào repository riêng (GitHub private nếu cần). Không trộn với bộ v2.0/v1.x. Nếu repo đã có code, tạo nhánh và đọc diff, không xóa code người dùng.
2. Mở root trong Cursor / Claude Code / agent coding có terminal. Cho agent đọc `AGENTS.md`, toàn bộ `docs/`, `contracts/`, `seed/`, và ảnh `docs/ui/screens/`.
3. Gửi nội dung `MASTER_PROMPT.md`. Agent phải bắt đầu M0; sau đó dùng từng file `prompts/` theo thứ tự. Không chạy tất cả milestone mù quáng trong một lượt.
4. Sau mỗi milestone, xem `docs/IMPLEMENTATION_STATUS.md`, bằng chứng test và blockers; chỉ chuyển tiếp khi đạt gate hoặc ghi rõ scope còn BLOCKED. Không đưa secrets vào chat/repo.
5. Khi có quyền và thiết bị, làm theo `docs/06_DEPLOYMENT.md` và nghiệm thu `docs/07_ACCEPTANCE.md`.

## Tài liệu chính
| File | Nội dung |
|---|---|
| docs/01_PRODUCT.md | Ý tưởng, phạm vi, chức năng, quyền, quyết định |
| docs/02_ARCHITECTURE_DATA.md | Công nghệ, topology, dữ liệu, bảo mật, vòng đời |
| docs/03_API_REALTIME.md | REST, WebSocket, contracts, state machine |
| docs/04_SMART_SEARCH.md | Gợi ý, nguồn catalog, cache 20 ngày, quota |
| docs/05_UI_UX.md | Màn hình, remote, responsive, ảnh mới |
| docs/06_DEPLOYMENT.md | Môi trường, Cloudflare, WGT, EXE, kiểm chứng |
| docs/07_ACCEPTANCE.md | Test cases và điều kiện release |
| docs/08_DECISIONS_SOURCES.md | Delta từ v2.0, giả định, nguồn chính thức |
| docs/09_TRACEABILITY.md | FR → module → màn hình → API → test |
| contracts/schema-reference.sql | SQL tham chiếu phân theo 3 DO (không phải migration production) |
| contracts/config.example.json | Cấu hình thống nhất, không chứa secret |
| seed/catalog.example.csv | Mẫu nhỏ để kiểm tra import, không phải catalog hoàn chỉnh |
| MASTER_PROMPT.md | Prompt tổng dùng cho AI Agent |
| prompts/00–08 | Prompt chi tiết cho mỗi milestone |

Ảnh trong `docs/ui/reference-original/` được giữ từ ZIP v2.0 chỉ để tham khảo thẩm mỹ; không dùng yêu cầu nghiệp vụ cũ. `docs/ui/screens/` là wireframe mới, tất cả thumbnail/mã/QR/tên thiết bị chỉ minh họa. Không sử dụng PNG như UI thật. Báo cáo Word kèm bộ tài liệu là tài liệu dành cho người đọc; Markdown và hợp đồng là đầu vào chính của agent.

**Chưa sản phẩm hoàn chỉnh hoặc release-ready:** chưa public browser/device acceptance, native identity proof, signed WGT/EXE, clean Windows acceptance, corpus/playlist coverage thật hoặc authorized cloud deployment. M8 local audit có evidence, release BLOCKED, rollback target còn defect. [Ma trận T01–36](docs/evidence/M8/acceptance-matrix.json) tách local và actual proof. M0–M7 là lịch sử riêng.

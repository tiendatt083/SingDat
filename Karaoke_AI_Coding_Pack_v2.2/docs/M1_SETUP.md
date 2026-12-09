# M1 — Thiết lập và tái hiện

M1 là scaffolding và shared contracts. Chưa có tạo/join phòng, tìm bài, queue/player/realtime hoặc bộ cài sử dụng hoàn chỉnh. Owner đã yêu cầu M1 trong hội thoại, cho phép phần độc lập nền tảng trong lúc M0 hardware/provider còn BLOCKED. Không có quyền deploy/push/nâng plan/đăng ký từ yêu cầu đó.

## Toolchain và workspace

Chạy tại root có `package.json`. Node **24.18.0 LTS**, npm **11.16.0**, TypeScript **6.0.3**, React/React DOM **19.3.1**, Vite **8.4.1**, Zod **4.6.7**, Hono **5.0.0**, Wrangler **4.171.1**, Miniflare **5.20261203.0-beta**, workerd **1.20261203.1**, Vitest **5.1.2**, ESLint **10.16.0** và typescript-eslint **8.75.0**. Lockfile giữ transitive dependencies; `npm ci` không lấy latest.

Spike `spikes/m0` là project riêng, không nằm trong npm workspaces; M0 vẫn giữ TypeScript 7.0.2. Root M1 chọn TypeScript 6.0.3 vì peer dependency của typescript-eslint hiện yêu cầu `<6.1.0`; không dùng `--force` hay `--legacy-peer-deps` để bỏ qua tương thích. Thông tin versions đã cài và SHA256 build/source ở `evidence/M1/inventory.json`.

| Workspace | Trách nhiệm hiện có |
|---|---|
| `apps/worker` | Hono Worker, /api/v1/health, assets/SPA, error responses, DirectoryDO/RoomDO/SearchQuotaDO với schema migrations |
| `apps/tv` | React/Vite host scaffold, target cú pháp/CSS chrome69; chưa WGT/SDK manifest/identity |
| `apps/desktop` | React/Vite renderer + secure main/preload source/build; chưa launch native/NSIS |
| `apps/web` | React/Vite Controller scaffold, không player/admin |
| `packages/contracts` | Runtime schemas + inferred types và defaults từ config JSON gốc |
| `packages/core` | Build version, Clock và exhaustive-check primitive; chưa reducers nghiệp vụ |
| `packages/host-ui` | Shell dùng chung, health action thật, loading/error/retry/focus |
| `packages/api-client` | Health transport/envelope validation và định dạng ticket subprotocol |
| `packages/player` | Interface player/observation identity, chưa fake success adapter |
| `packages/platform` | Interface storage/lifecycle cho host; chưa secure storage implementation |

## Kiểm tra cục bộ

```powershell
npm ci --include=optional
npm run migrations:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:integration
npm run test:e2e
npm run test:security
npm run inventory
```

`test:e2e` cần Chrome đã cài, dùng cổng loopback **8877**; cổng bận sẽ từ chối chạy thay vì dùng/dừng server khác. `test:integration` dùng workerd/SQLite DO thật qua Miniflare, không cần tài khoản cloud hay key YouTube. Không có request YouTube thật trong CI. Khi chạy trên máy có Playwright Chromium thay vì Chrome, đặt `PLAYWRIGHT_CHANNEL=chromium` sau khi cài browser tương ứng. Workflow CI đã cấu hình bước cài browser pinned qua Playwright; CI từ xa chưa được chạy trong workspace này.

Ghi từng lệnh với date UTC, exit code và log (PowerShell):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/record.ps1 -Label unit -Executable npm.cmd test
```

Report: `docs/evidence/M1/commands.jsonl`. Không dùng recorder để truyền secret trên command line. Git SHA hiện N/A vì source pack không có `.git`; dùng inventory SHA256, không tự init/push Git.

## Chạy bản khung

```powershell
npm run dev
```

Worker dev chạy local, build assets trước rồi phục vụ:

- Web: `http://127.0.0.1:8877/`
- TV layout scaffold trong browser: `http://127.0.0.1:8877/tv/`
- Windows renderer scaffold trong browser: `http://127.0.0.1:8877/desktop/`
- Health: `http://127.0.0.1:8877/api/v1/health`

Health trả `{ok:true,data:{status:"ok",version:"2.2.0-m1"}}`. Đây là kiểm dịch vụ phản hồi, không kiểm playback/quota/account hay auth nghiệp vụ. UI không tự tạo phòng/tìm bài và không hiển thị code/QR/video giả. Nút duy nhất gọi API thật, có loading, network error/retry và focus khôi phục.

`dist/assets` chỉ chứa frontend assets. `dist/worker` là Worker bundle; `dist/desktop` là main/preload/renderer. Fixture bundle ở `.test-dist` tách khỏi Static Assets. `.state` chỉ dùng dữ liệu local; không production namespace.

## Config và môi trường

`packages/contracts/src/config.ts` đọc trực tiếp `contracts/config.example.json`, validate strict và giữ toàn bộ defaults V2.2 (60 phút idle toàn phòng, 5 browser, cache20 ngày, L1 15 phút, suggestions/negative30 phút,100 search/day). M1 không mở cơ chế tự đổi thông số này bằng env.

M1 health không cần secret. `.dev.vars.example` là mẫu rỗng; giá trị thật chỉ trong `.dev.vars` được ignore hoặc Wrangler secrets theo môi trường khi đã được owner cho phép. Không dùng `VITE_YOUTUBE_API_KEY`, không đưa operator/host/QR/rate secrets vào frontend. Host credential/enrollment chưa hoạt động ở M1.

Khi cần build frontend cho backend được owner chọn, đặt `KARAOKE_API_ORIGIN` là **exact HTTPS origin** trước `npm run build`; loopback HTTP được cho phép khi local. Không chứa path/query/fragment/credentials. Không cấu hình origin giả để sửa Referer. Native file/widget origin, CORS và app identity vẫn thuộc blocker M0; biến build không tự làm native playback/auth tương thích.

Wrangler có ba environment tách tên Worker và DO bindings: local/development, staging, production. SQLite `new_sqlite_classes` khai báo ba class; không D1/Redis/Express/Socket.IO. Migrations của mỗi object chạy khi object được tạo/wake, không public SQL/diagnostic routes.

## Migrations và FTS

`apps/worker/migrations/{directory,room,search}` tách ba authority. V1 giữ schema tham chiếu; riêng FTS là capability tùy runtime để không chặn toàn bộ SearchQuotaDO khi module không có. V2 bổ sung index phục vụ cleanup, không đổi lifecycle/data semantics. Manifest SHA256 được kiểm trước build; không sửa migrations đã phát hành, thêm version mới khi có thay đổi và review manifest.

`applyMigrations` transactionSync không await/network, kiểm version/checksum/name, chống downgrade/drift và rollback DDL + ledger nếu lỗi. `_schema_migrations` lưu version/name/checksum/applied_at. `_storage_capabilities` ở SearchQuotaDO lưu `fts5` hoặc `prefix`; chỉ lỗi **no such module: fts5** cho phép fallback. SQLITE_FULL/lỗi khác phải fail closed. Primitive prefix dùng tham số bind và indexed range, tối đa100 ứng viên, không LIKE vượt giới hạn50 byte; đây chưa phải autocomplete/fuzzy service M3.

Integration fixtures cố tình mô phỏng riêng lỗi thiếu module để đi vào fallback; truy vấn/migrations/storage vẫn là SQLite DO thật. Scenario rollback, drift/downgrade,150 synthetic rows, hostile input và prefix80 byte đều nằm trong test-only harness. Không coi số fixture này là catalog thật.

## Hợp đồng và ranh giới M1

DTO dùng strict runtime schema, không coerce số thành room code. Command là discriminated union có payload riêng, bắt buộc expectedVersion với move/remove và expectedPlaybackId với pause/resume/skip; playNow đang ngắt bài phải confirm. Role/actor không được client chèn vào command. Snapshot guest không QR secret/devices; duplicate itemId bị loại, trùng video với itemId khác vẫn hợp lệ. Player reports yêu cầu generation/playbackId/finite positions. Auth/atomic queue/lifecycle enforcement ở M2/M4 vẫn chưa có.

`GET /api/v1/health` là API thành công duy nhất. API khác và WS trả typed503 SERVICE_UNAVAILABLE; không trả ACK giả. Origin lạ bị403. Navigation `/join`, `/room/*` được SPA fallback, `/api/*`, `/ws/*`, asset thiếu không nhận HTML. Không có route `/__test` hay provider fixture ở production bundle.

WS ticket thống nhất qua subprotocol `karaoke.v1` và `ticket.<opaque-token>`; server về sau chỉ chọn protocol ứng dụng để trả handshake, không echo ticket. Không đặt bearer/cookie/QR trong URL WS; luôn redact subprotocol chứa ticket khỏi logs. TTL30s/consume/auth/reconnect là M2/M4, chưa được triển khai. Nếu TV thật không hỗ trợ cách này, cần review contract thay vì tự chuyển secret sang URL.

## Lệnh thuộc milestone sau

| Lệnh | Hành vi hiện tại |
|---|---|
| `npm run build:tv` | Build HTML/CSS/JS scaffold target69 thật; không tạo WGT đã ký hoặc cài TV |
| `npm run package:win` | Exit2 BLOCKED rõ ràng; NSIS/app identity/icon/clean install thuộc M6, không tạo installer rỗng rồi tuyên bố hoàn thành |
| `npm run deploy:staging` | Mặc định exit2, không deploy. Sau khi owner duyệt build cụ thể mới có thể dùng cờ/env đã mô tả trong script; có cờ không thay thế quyền owner |

Không chạy Electron download/GitHub/YouTube hoặc đăng ký thiết bị để thử vượt blocker hiện tại. Xem M0 `OWNER_UPDATE.md` và `TV_TARGET.md` khi có TV/mạng. Dừng sau M1; M2 là yêu cầu riêng.

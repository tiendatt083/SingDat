# M3 — Tái hiện search/cache/quota và owner data

M3 là backend độc lập UI. Các API tìm kiếm/gợi ý/playlist/quota đã có, UI vẫn shell M1. Không có corpus hoặc playlist IDs thật được agent tự thêm. Dataset test là synthetic có nhãn, chỉ trong test DO/fixture service; mặc định production catalog/list rỗng.

## Kiểm tra local

Node24.18.0 LTS/npm11.16.0 như M2; stack giữ nguyên. Thêm dependency Worker **Fuse.js7.5.0**, pinned. Không đổi TTL/config JSON hoặc SDK.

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

`test:integration` chạy schema migrations, M2 room/auth và M3 search suites. Cần workerd và browser local cho e2e; không cần actual YouTube/Cloudflare account. Test provider dùng cùng OfficialYouTube parser/URL/header, nhưng fetcher của **test subclass** đi qua private TEST_UPSTREAM service binding; không global Internet. Production không chứa binding, fake clock, sample bypass hoặc fixtures đó. Timeout8s là timer thật trong transport test; clock TTL/quota là fixture epoch1900000000000. Restart test dispose/start runtime cùng SQL persistence. Không coi các response fixture là actual YouTube proof.

Evidence tại `docs/evidence/M3/`, trước đó giữ nguyên M0–M2. Lệnh `scripts/record.ps1` hiện ghi M3 commands/exit/timestamp. UI dev vẫn dùng `npm run dev`/cổng8877, health version2.2.0-m3. HTTP dev mặc định chỉ shell/health; room flow dùng HTTPS theo M2. Không bỏ TLS/CSP/CORS để gọi native/widget Origin.

## Data đang thiếu và công cụ owner

Seed6 dòng là ví dụ import, không corpus có coverage/giấy phép đã xác minh. Mặc định không import. Validate offline không gọi cloud/API:

```powershell
node scripts/search-admin.mjs --help
node scripts/search-admin.mjs validate-catalog --input=seed/catalog.example.csv --report=docs/evidence/M3/my-validation.json
```

Report file exclusive-create, chọn tên mới nếu đã tồn tại. Report có SHA256, rows/accepted/duplicates/missingProvenance/limitedSample/error row codes và minimum estimated SQL writes (không phải bill thực; FTS/index/billing overhead chưa tính hết). CSV lỗi quoting/UTF-8 cũng sinh report lỗi khi đã chỉ định path hợp lệ. CLI input tối đa10MB, server100k rows/import, title1000/artist300/provenance1000 chars. Dữ liệu quá dài vượt8KB/row request bị từ chối, không tự truncate title/provenance.

Khi owner đã có catalog/playlist thật, duyệt provenance và cho phép endpoint HTTPS cụ thể, nạp `HOST_OPERATOR_SECRET` từ secret manager, rồi mới chạy:

```powershell
node scripts/search-admin.mjs import-catalog --input=C:/Private/approved-catalog.csv --report=C:/Private/catalog-report.json --origin=https://your-worker.workers.dev --owner-approved=true
node scripts/search-admin.mjs configure-playlists --input=C:/Private/approved-playlists.json --origin=https://your-worker.workers.dev --owner-approved=true
```

Đây là hướng dẫn, chưa gọi cloud. Flag không thay thế approval của owner. Import sample/synthetic bị chặn trong CLI và production class. `ownerApproved:true` là xác nhận owner, không chứng minh độc lập nguồn/giấy phép. File playlists là JSON array `{playlistId,label,sourceUrl}`, tối đa10 IDs duy nhất, URL đúng `https://www.youtube.com/playlist?list=<id>`. Không có ID giả mặc định. List rỗng là trạng thái chưa cấu hình; không tự chọn/thu thập playlist.

Import begin/batch/commit qua operator endpoints, mỗi batch≤20 rows và dưới8KB. Version swap nguyên tử, report giữ importId để owner tra cứu khi lỗi; batch endpoint có UUID/payload hash idempotency. CLI không tự retry network hoặc enroll. Nếu mất response/partial upload, giữ nguyên CSV/SHA/report, dùng cùng importId/batch identity với API để reconcile hoặc đợi staging timeout30m rồi thử import mới; active catalog cũ giữ nguyên đến commit. Large import có thể vượt Free writes/CPU: kiểm estimated row writes và actual account trước thao tác được phép, không auto upgrade. Receipt import7d; staged copies được xóa dần100 rows/table/batch sau commit/timeout, không dùng as alternate dataset.

## API thực hiện

Auth/cookie/CSRF theo [M2_SETUP](M2_SETUP.md). Tất cả authenticated responses no-store; body8KB. RoomDO kiểm session/role/deadline/host grace trước và sau SearchQuotaDO await. Không nhận body actor/role thay token.

| Endpoint | Hành vi |
|---|---|
| POST `/api/v1/rooms/:id/search/suggest` | `{q,limit?}`;2–120 Unicode chars, limit≤8, catalog prefix/artist/fuzzy,0 YouTube. Client250ms/IME/cancellation chưa nối UI. |
| POST `/api/v1/rooms/:id/search` | Header `Idempotency-Key: UUID`; body `{q,variant?,mode:'smart'|'moreYouTube',pageToken?,confirmQuota?}`. Cache key giữ dấu; karaoke appended once; explicit variant/more only. URL hoặc raw11-character ID pattern bị từ chối. |
| GET `/api/v1/rooms/:id/playlists` | Chỉ danh mục owner enable; không upstream/on-load harvest. |
| POST `/api/v1/rooms/:id/playlists/:id/items` | `{pageToken?,q?}`; chỉ list được cấu hình, on-demand page≤50, tối đa5 pages/list. q filter local page đã tải, không search.list. |
| GET `/api/v1/rooms/:id/quota` | PT day/estimated search used/limit/resetAt/mode và ordinary estimates/blocked deadline; không key. |
| POST `/api/v1/operator/catalog/{begin,batch,commit}` | Operator-only atomic staged catalog import/provenance checks. |
| POST `/api/v1/operator/playlists` | Operator-only config `{commandId,ownerApproved:true,playlists}`. |
| GET `/api/v1/operator/search/status` | Operator-only counts/version/source SHA/cache logical bytes/databaseSize/hit counters/cleanup failures, không queries/keys/SQL. |

Search response theo contracts: source youtube/search-cache/playlist-cache, original metadata/order, up to50 items; `localPage` helper trả10/page, `localVariant` giữ thứ tự, không network. UI render10/filter/tab thật còn M5/M7. Cursor chỉ được dùng từ page trước còn valid, đúng query parameters/selected playlist; không forward token tùy ý. Same UUID khác payload409 trước upstream. Confirmation flag không làm đổi semantic query key.

## Quota/cache/degraded mode

- Baseline100 search/day và ordinary10000 riêng, reserve atomic trước attempt, thất bại/timeout vẫn count, không tự refund/retry. PT midnight/DST23h/25h tested; Console vẫn authority actual quota.
- 80% warning;90% cần confirmQuota=true khi cache miss mới;100% chặn search miss. Thiếu confirmation trả429/SEARCH_QUOTA_EXHAUSTED kèm message, GET quota mode=confirm để UI phân biệt. Cache/suggestions và ordinary playlist không bị tiêu search budget. Upstream quotaExceeded chặn đúng bucket đến PT reset, không key rotation.
- Single-flight thường5 same queries→1 search; lease45s persisted/owner checked. Sau eviction pending lease trả503/retry delay, hết lease explicit retry reserve attempt mới. Không exactly-once qua crash ở external boundary.
- Request receipt24h tối đa10k, hash scope/payload/cache key/state, không plaintext query hay user history UI. Failed upstream same UUID trả lỗi cũ, không implicit retry. Completed result đã bị evict/expire trả CACHE_EXPIRED; không serve stale. UUID retry sau horizon không đảm bảo giữ outcome cũ; client nên dùng UUID mới cho hành động chủ động mới.
- Search/playlist/metadata20d từ fetch; L1 query/metadata15m hard backing expiry; suggestion/negative30m. Read/touch không sliding. Legitimate zero search results mới negative cache; network/quota/schema lỗi không được cache như kết quả0.
- Cache membership giữ IDs/order, metadata dedupe. `videos.list` refresh khi metadata thiếu/expired dùng ordinary bucket, không kéo query/playlist TTL. Definitive unavailable được mark30m, refs invalidate, không hồi sinh từ snippet mới. Không đủ metadata trả partial/omittedCount rõ ràng, không stale; partial0 item không extend room idle.
- Cap config giữ nguyên500MB logical cache/100k metadata/2k queries/32MiB L1,10 playlists×5 pages. Test có lower caps chỉ trong subclass để đo branch; không thay production defaults. Logical estimate khác SQLite physical file/databaseSize; không hứa VACUUM/shrink.
- Cleanup on-start/on-access/alarm theo expiry và tối đa1h khi cần, batch100, backlog tối thiểu1s; metrics cleanup_failures. Không background refresh hoặc tải media/thumbnail binary/lyrics. DB/query/counter writes và hit rate đã đo local fixture, actual Free/account workloads chưa đo.
- Rate guards: suggestions token bucket4/s burst8; search6/min/actor+20/min/room; playlist30/min/actor; M2 endpoint limits vẫn áp dụng.429 có Retry-After khi xác định được. Chỉ successful deliberate search update activity một lần; no typing/filter/cache polling side effects.

## Giới hạn kiểm chứng

Chưa có permission/key/mạng để chạy actual YouTube; không lấy owner-reported cloud OK thành PASS. Provider URL/header/schema contract đã kiểm bằng fixture service, redirect manual/reject3xx, timeout8s và response cap2MiB; real request vẫn phải kiểm sau owner authorization. Không deploy/push/upgrade/mua dịch vụ. Catalog/playlist coverage, UI input/IME/render10, full player/queue và actual Free benchmark vẫn pending. Xem [M3_REPORT](M3_REPORT.md), [ADR-0004](ADR-0004-M3-SEARCH.md), [status](IMPLEMENTATION_STATUS.md). Dừng sau M3.

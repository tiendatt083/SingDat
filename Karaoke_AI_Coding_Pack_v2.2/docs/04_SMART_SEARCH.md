# 04 — Smart Search, cache và YouTube quota
## 1. Mục tiêu và nguồn dữ liệu
Thiết kế tốt với 100 `search.list`/ngày/project theo tài liệu Google hiện tại; các API thường dùng chung 10.000 units/ngày, `videos.list`/`playlistItems.list` 1 unit mỗi request. Search page tối đa 50, mỗi next page tốn một lượt. Reset 00:00 America/Los_Angeles (DST), không 00:00 Việt Nam. IFrame playback không tiêu search quota. Không phụ thuộc quota extension; không key rotation/scraping/youtube-sr/yt-dlp. Quota hiển thị chỉ ước tính server; actual console là authority.

**Nguồn:** (A) catalog tên bài + ca sĩ độc lập có provenance/giấy phép phù hợp, do owner biên soạn/import; không lấy từ scraping. (B) cache kết quả YouTube theo truy vấn cụ thể; (C) playlist công khai do owner chọn, truy xuất từng playlist/page khi người dùng mở. Không tổng hợp hàng loạt API metadata thành kho YouTube riêng. Duy trì các nguồn rõ ràng, metadata gốc và attribution YouTube; không trộn độc lập catalog thành YouTube search results. Seed `seed/catalog.example.csv` chỉ vài bài minh họa import, không đủ coverage production. Agent phải tạo validator/import CLI và báo số dòng hợp lệ, duplicate, provenance, thiếu nguồn; không tự bịa catalog, playlist IDs. Owner cung cấp/duyệt catalog lớn và playlist thật trước nghiệm thu coverage. Nếu chưa có playlist, UI empty/config, không giả. Chỉ dùng playlist cache theo danh mục đang duyệt; search toàn cục ưu tiên exact query cache và catalog suggestions. Mở rộng index video tổng hợp chỉ sau policy review.

## 2. Auto-complete (không upstream)
- UI input debounced 250ms, min 2 Unicode chars, IME compositionstart/end để không gửi giữa gõ dấu; request cancel/version sequence; max 8 gợi ý. Empty input không show recent/history, có thể show danh mục tĩnh. Không gợi ý giả khi không có dữ liệu. Enter chọn gợi ý đang focus hoặc tìm từ khóa hiện tại. TV D-pad xuống list, OK, Back về input; mobile touch, PC keyboard.
- Catalog lưu original title/artist, normalized NFKC/trim/collapse whitespace/case, accentFold NFD bỏ combining marks, `đ→d`. FTS5 prefix/token, escape MATCH tokens (không nối user input SQL); bounded candidates <=100, Fuse.js threshold đề xuất 0.3 trên candidates, không load toàn DB mỗi ký tự. Exact/prefix title trước, artist sau, fuzzy cuối; sort deterministic title/id. Fallback indexed prefix + limited tokens nếu FTS5 không support. Không tự đổi metadata gốc. Không dùng accent-fold làm duy nhất cache key: từ khác nghĩa có thể trùng không dấu; key bảo toàn query canonical có dấu, chỉ reuse khi tương đương được xác minh (chọn cùng catalog song).
- Suggestion cache 30 phút LRU, invalidate khi catalog version đổi; chỉ data catalog/known valid cache nếu policy cho phép, không lưu lịch sử user. Ví dụ `cat doi` -> Cắt đôi nỗi sầu; `son tung` -> bài của Sơn Tùng nếu catalog có. Fuzzy không bảo đảm tất cả bài mới.

## 3. Search explicit
```mermaid
flowchart TD
 A[Gõ ký tự] --> B[Catalog suggest: 0 search]
 B --> C[Chọn gợi ý / Enter / Tìm]
 C --> D{Exact query cache hợp lệ?}
 D -->|Có| E[Hiển thị kết quả cached, giữ nguồn]
 D -->|Không| F{Trong playlist đang duyệt?}
 F -->|Có| G[Lọc danh sách playlist đã tải]
 F -->|Không| H{Quota + rate limit + single flight}
 H -->|Còn| I[search.list + optional videos.list]
 I --> J[Lưu metadata & query cache 20 ngày]
 J --> E
 H -->|Hết| K[Thông báo, gợi ý/tuyển tập/cache còn hợp lệ]
 E --> L[Chọn video / queue]
 G --> L
```
Request `search.list(part=snippet,type=video,maxResults=50,videoEmbeddable=true,videoSyndicated=true,q=<canonical title + karaoke + optional artist/variant>,regionCode=VN,relevanceLanguage=vi,safeSearch=moderate)` verify actual API semantics; preserve order and original metadata. Query karaoke appended once, don't silently rewrite title. If user selects song/artist from catalog use canonical name plus artist if useful. 50 returned max, UI renders 10 at a time, local pagination no new API; additional upstream page only deliberate “Tìm thêm”. Filter tone/beat/song ca from title heuristics on already received results, explicit local filtered view, preserve original labels/order; unknown stays in All, do not claim actual pitch/lyrics. If no match, offer explicit search with variant (cost 1). Keep upstream result metadata and attribution as-is; no fake replacement or mixing non-YT. `videos.list` batch up to 50 IDs for duration/status/embeddable as needed, budget separately. Before add/play revalidate outdated metadata where needed; blocked/unavailable may still occur at playback.

## 4. Cache contracts
| Cache | Storage | TTL | Key / invalidation |
|---|---|---|---|
| L1 memory | bounded LRU, ≤32 MB | 15 min | Query/metadata; min of own TTL and underlying fetchedAt+20d; hibernation loss OK |
| Search | SQLite | 20 days | canonical q + all upstream params + page token + schemaVersion; refs ordered |
| Playlist | SQLite | 20 days | playlistId + pageKey + params, next token |
| Video metadata | SQLite | 20 days | videoId + relevant response scope; original fields only |
| Suggestion | LRU | 30 min | accent-fold query + catalogVersion |
| Negative | memory or SQLite | 30 min | exact query with legitimate zero results only; not quota/network errors |

All expiration from actual fetch timestamp, not read/touch. Refresh `videos.list` updates metadata TTL only, not query/playlist membership TTL. Cache hit requires referenced metadata valid; if expired, refresh metadata batch using ordinary quota or suppress stale record with explicit partial result, never serve stale as current. On any observed deletion/unembeddable invalidate affected refs or mark unavailable; update UI/queue accordingly. Cleanup at startup/on-access and batched scheduled DO alarm at least hourly while needed; ensure expired entries and derived index removed (even no requests) with budget and alert if fail. Hard ceiling 20 days for use; policy requires deletion/refresh within 30 days and limited amount, so cap and track deletion failures. No thumbnail binaries/audio/video/lyrics. No auto-refresh every search query in background; refresh on actual demand. Default caps 500MB aggregate cache logical estimate, 100k metadata/2k queries, 10 playlists × 5 pages (configurable lower based on policy and measurement). Evict oldest/least recently used references then orphan metadata in bounded batches; use supported DO storage APIs. No unbounded backup of API data. LRU touch coalesced not every hit DB write.

## 5. Quota Manager and concurrency
`SearchQuotaDO` single authority per Google project: transactionSync reserve one attempt before upstream request; count every attempt (including failures/timeouts), don't refund unknown outcomes; reserve `other_units` for videos/playlist separately. Key day PT computed from IANA timezone, DST tested. Map in-flight canonical key to Promise within active DO instance; persist short lease/attemptId with expiration for crash recovery, lease owner check on commit; simultaneous identical requests share one upstream; on eviction uncertain lease waits/returns retry then bounded explicit retry reserves again. Never claim exactly once across crash at external boundary. No await inside SQL transaction; atomic reserve + lease creation, fetch outside, commit if lease valid; avoid duplicate cache writes. Quota limit actual configured 100 unless console confirms; no calls after local cap or upstream quotaExceeded until reset. 80% show warning; >=90% only explicit new upstream search with confirmation; cache/playlist normal; 100% no new search. User-visible resetAt, estimate, source. Rate limit proposals: suggestions 4/s/session burst 8, search submit 6/min/session + 20/min/room, 1 upstream per dedup key, global budget, commands 10/s burst, tune from benchmarks. 429 retryAfter; exponential backoff for transient network only bounded/manual, no auto retry quota/4xx. Count attempt even if user cancels UI. Don't call upstream on Home, typing, filter, scroll already-loaded, heartbeat, automatic refresh or every status check.

## 6. Degraded mode and tests
At 100 searches, cached query results remain usable until valid; playlist browse uses remaining ordinary quota; catalog suggest works. If song not available, show “Đã hết lượt tìm kiếm YouTube hôm nay. Thử tuyển tập hoặc quay lại sau ...”; no external paste, no scraping. Queue/player independent of search quota. If upstream API changes policy/quota, fail safe and update config/docs. Required tests: 20-day boundary, L1 bounded by L2 TTL, cache survive DO eviction, 5 identical concurrent requests -> 1 in normal operation, failed attempt charged, timezone DST, 100 hard cap, suggestions 0, tone/filter pagination 0, distinct accent keys, expired refs not served, catalog import with missing provenance, stale response canceled, no secret. Example: 200 explicit searches, 60% cache hit => 80 upstream (illustrative only); 100 unique misses still consume full quota. Measure actual hit rate, storage, cost, coverage before claim.

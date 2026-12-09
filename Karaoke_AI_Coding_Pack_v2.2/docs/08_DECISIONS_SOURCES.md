# 08 — Quyết định, thay đổi và nguồn tham khảo
## 1. Nguồn gốc / delta
Nền: `Karaoke-System-Spec-v2.0(2).zip` (PRD/technical/master/deploy/UI/checklist/status và 18 ảnh), báo cáo V1.1 và các yêu cầu tiếp theo trong cuộc trò chuyện. Giữ cloud-first, explicit Home/Create, TV/EXE độc lập, native WS, code sáu số, UI player tối giản, host-only admin. Bộ v2.2 thay toàn bộ yêu cầu v2.0 mâu thuẫn.
| V2.0 | V2.2 |
|---|---|
| QR/code 4h cố định, room unlimited | QR/code theo room; idle room 60m, không hard TTL |
| guest idle 60m | Không idle từng guest; revoke/leave/room close frees slots |
| Mobile-only wording | Web responsive mobile/PC, 5 browser sessions |
| History/Favorites P1 | Loại bỏ khỏi scope/DB/UI/test |
| Search cache 15m, 10 upstream results | L1 15m, persistent 20d, max 50 results / 10 render |
| Recent search suggestions | Catalog prefix/fuzzy, no user history, no upstream while typing |
| Target quota 1000 | Base 100, extension optional not required |
| QuotaDO | SearchQuotaDO unified single authority |

## 2. Đề xuất kỹ thuật để xác nhận khi triển khai
- Giữ 6 số theo ZIP, không đổi/refresh QR. Host revoke mặc định khóa nhận guest mới, host unlock có cảnh báo người giữ mã cũ; close/new để đổi credential. Đây là default bảo mật bổ sung, không phải nhận diện phần cứng. Mã số có thể trùng ở một phòng mới tương lai.
- Host offline grace 120s; playback progress 30s; 100 queue; cap cache 500MB/100k metadata/2k query; catalog max suggestion 8, debounce 250ms; cleanup tombstone 7d; bounded rate limits. Tất cả là tham số đề xuất đo và tune, không khẳng định hiệu năng. No history/favorites.
- Search catalog độc lập và playlist theo từng danh mục, không thu thập hàng loạt API dữ liệu thành kho riêng; cache 20 ngày là trần thời gian, không cấp quyền lưu vô hạn lượng dữ liệu. Danh mục tên bài/playlist thực cần owner cung cấp/duyệt; sample không phải nguồn hoàn chỉnh.
- Chưa biết model TV, app IDs/referrer strategy, Tizen engine, Windows arch, tài khoản Free/Google quota thực. M0 quyết định runtime/version/certificate; không đoán. Phải xác minh ads có thể xuất hiện, không hứa no ads. Không hứa mọi bài karaoke có gợi ý.

## 3. Nguồn chính thức (kiểm tra 07/12/2026, xác minh lại ở M0)
- Google YouTube quota calculator: https://developers.google.com/youtube/data/determine_quota_cost — quota nhóm search/other, reset PT.
- Google YouTube developer policies: https://developers.google.com/youtube/terms/developer-policies — storage non-authorized limited and 30d refresh/delete, no scraping, attribution/metadata, ads.
- YouTube Required Minimum Functionality: https://developers.google.com/youtube/terms/required-minimum-functionality — app identity/referrer, visible player, no overlays.
- IFrame API: https://developers.google.com/youtube/iframe_api_reference — state/error 153, autoplay events.
- YouTube audit: https://developers.google.com/youtube/data/guides/quota_and_compliance_audits — optional extension only.
- Cloudflare DO pricing: https://developers.cloudflare.com/durable-objects/platform/pricing/ — free quota.
- Cloudflare SQLite storage: https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/ — transactional private storage; verify FTS5 in runtime.
- Cloudflare limits: https://developers.cloudflare.com/durable-objects/platform/limits/ — bound limits and storage.
- Samsung TV device: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html — developer mode, SDK, real device.
- Samsung quick start: https://developer.samsung.com/smarttv/develop/getting-started/quick-start-guide.html — simulator/emulator vs device.
- Electron security: https://www.electronjs.org/docs/latest/tutorial/security — review during M0.

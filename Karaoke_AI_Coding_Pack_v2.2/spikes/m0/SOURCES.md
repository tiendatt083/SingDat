# Nguồn chính thức được đối chiếu trong M0

Truy cập ngày 08/12/2026. Đây là kiểm tra tài liệu công khai, không phải quota/account/device evidence. Nội dung tóm tắt, không sao chép toàn trang.

| Nguồn | Kết quả đối chiếu / tác động |
|---|---|
| [Node releases](https://nodejs.org/en/about/previous-releases) | Node 24 vẫn LTS; máy có 24.18.0 Krypton. Không cần nâng cấp hệ thống. |
| [YouTube quota](https://developers.google.com/youtube/data/determine_quota_cost) | Công bố 100 search.list/ngày và 10.000 units/ngày cho other endpoints, reset PT. Phù hợp config V2.2; actual console chưa xác minh. |
| [YouTube identity/minimum](https://developers.google.com/youtube/terms/required-minimum-functionality) | Referer/registered native identity, viewport và player visibility; xem ADR. |
| [IFrame API](https://developers.google.com/youtube/iframe_api_reference) | Events ready/state/error/autoplay-blocked, lỗi 153 identity. Hình/tiếng chỉ kết luận sau thử thật. |
| [Developer policies](https://developers.google.com/youtube/terms/developer-policies) | Giữ API chính thức, metadata/attribution, không scraping/media archive/ad interference. Không thay TTL 20 ngày của spec. |
| [DO SQLite](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/) | Có FTS5, SQL transactionSync; cần chạy trong workerd thực thay sqlite Python. |
| [DO WebSocket](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) | acceptWebSocket, attachment, auto response; có local hibernation support, cần đo reconstruction thay vì suy đoán từ reconnect. |
| [DO pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) | Free hỗ trợ SQLite DO: 100k requests/day, 13k GB-s/day, 5m rows read/day, 100k rows written/day, tổng 5GB; vượt quota thì lỗi. Actual account chưa được kiểm. |
| [DO limits](https://developers.cloudflare.com/durable-objects/platform/limits/) | 100 bind params, giới hạn pattern LIKE/GLOB 50 bytes; dùng indexed range bounded trong fallback spike. M3 cần kiểm tiếng Việt query dài thay vì truyền thẳng toàn bộ input vào LIKE. |
| [Samsung engines](https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html) | Sau khi owner cung cấp model, đối chiếu bảng Samsung: TV model-year2020 có Tizen5.5/Chromium69. Một lần find lỗi, sau đó search chính thức trả bảng engine; đây là tài liệu, chưa phải firmware/runtime evidence. |
| [Samsung TV device](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) | Cần TV, SDK/developer mode/certificate thực; không thay hardware bằng emulator. |
| [Electron security](https://www.electronjs.org/docs/latest/tutorial/security) | Isolation/sandbox/security/navigation giữ nguyên; xem harness và ADR. |

Registry npm chính thức đã khảo sát: Wrangler 4.171.1 (workerd 1.20261203.1, Miniflare 5.20261203.0-beta), Hono 5.0.0, TypeScript 7.0.2, Playwright 1.65.2, Electron 45.6.1, esbuild 0.28.2; React 19.3.1, Vite 8.4.1, Vitest 5.1.2, electron-builder 26.18.0 chỉ khảo sát cho M1/M5/M6. Lockfile/installed results mới là bằng chứng dependency M0; không cam kết các phiên bản khảo sát chạy trên Tizen.

Nguồn bổ sung cho model/SDK: [Samsung hỗ trợ UA55TU8100KXXV](https://www.samsung.com/vn/support/model/UA55TU8100KXXV/), [TV model groups](https://developer.samsung.com/smarttv/develop/specifications/tv-model-groups.html), [SDK installation/certificate minimum](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html), [TV Extension10.0.0](https://developer.samsung.com/smarttv/develop/tools/tv-extension/download.html), [Studio6.1 installer chính thức](https://download.tizen.org/sdk/Installer/tizen-studio_6.1/), [công cụ Tizen hiện hành](https://samsungtizenos.com/tools-download/). Xem `TV_TARGET.md` về lựa chọn luồng Studio theo spec, khác với SDK10 CLI/VS Code trong trang tooling chung. Không khẳng định đã cài/chạy SDK.

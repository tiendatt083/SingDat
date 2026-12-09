# Cài đặt, vận hành và nghiệm thu M8

**Bản audit local, chưa sẵn sàng phát hành.** Owner đang hoãn Cloudflare/YouTube; không có URL cloud hay WGT/EXE. [M8 report](M8_REPORT.md), [release manifest](evidence/M8/release-manifest.json) và [T01–36](evidence/M8/acceptance-matrix.json) là trạng thái có thể kiểm chứng. Các bước cloud/device bên dưới là việc chưa chạy, chỉ làm sau quyền owner cho môi trường cụ thể. Không mua dịch vụ, đăng ký thiết bị, push/tag hoặc dispatch CI ngầm.

## Local toolchain và tái hiện

Từ root pack trên Windows x64: Node24.18.0 LTS/npm11.16.0, dependencies pinned trong lockfile; actual versions ghi [inventory](evidence/M8/inventory.json). Không auto-upgrade theo thông báo CLI. Dùng đúng Node engines trong package.json. Các lệnh dưới chạy local, integration/e2e cần workerd và browser Playwright phù hợp đã có; npm ci cần registry/cache, browser/Electron SDK tải riêng có thể bị firewall chặn.

```powershell
npm ci --include=optional
npm run lint
npm run typecheck
npm test
npm run build
npm run migrations:check
npm run test:integration
npm run test:e2e
node scripts/tv-package-test.mjs
npm run test:desktop:package
npm run test:release
node scripts/desktop-audit.mjs
npm run test:security
node scripts/dev-smoke.mjs
npm run inventory
npm run release:manifest
npm run release:check
```

`release:check` hiện exit2 có chủ ý vì G4 BLOCKED; `release:manifest` exit0 chỉ tạo báo cáo audit, không cho phép deploy. Script hiện giữ live/device/approval evidence null, không có cờ ép release-ready. Sau bổ sung bằng chứng cần task M8 review mới cập nhật manifest có căn cứ. Mọi thao tác thay source/build phải chạy lại inventory và manifest; hash drift làm generator fail. Các suite ghi evidence M8, có thể thay timestamp/kết quả lần chạy trước: sao lưu evidence cũ trước rerun. `scripts/record.ps1` ghi child exit thật; không coi wrapper tổng hợp audit exit0 là không có advisory.

`test:release` cần **18 archived production M7 artifacts** đúng hashes tại `docs/evidence/M8/rollback-baseline/` và preserved inventory M7. Nếu thiếu phải lấy từ evidence/artifact archive, không build lại rồi gắn nhãn M7. `.gitignore` loại `**/dist/`, nên archive có các segment dist không tự đi cùng Git checkout. CI tương lai cần lưu/tải artifact này riêng và verify hash; remote CI chưa chạy. Archive chứa defect đã ghi trong [rollback guide](ROLLBACK.md), không phải target triển khai được duyệt.

```powershell
npm run dev
```

Dev owned server ở `http://127.0.0.1:8877/`, `/join`, `/tv/`; `/desktop/` browser không có native bridge. Không đổi sang fixture để tuyên bố hệ thống thật đã cấu hình. Health hoạt động không key; enrollment/auth/search fail closed nếu thiếu secret/key, default catalog/playlists rỗng. `.dev.vars.example` chỉ giá trị trống; secret thật nằm file private không commit. `npm ci --offline` chỉ dùng khi cache đủ; lỗi mạng không khắc phục bằng bỏ TLS.

## Chuẩn bị cloud sau quyền owner

1. Khép native surface/identity blockers M0 trước nghiệm thu player. Xác nhận account Free, workers.dev origin, Google project/quota, hai môi trường khác namespace/config/secrets; không thêm billing hay xin tăng quota tự động. Chưa cần mua domain/VPS. Owner quản lý account qua dashboard/CLI; không gửi key vào chat.
2. Sau quyền đăng nhập/cấu hình môi trường cụ thể, dùng pinned Wrangler `login` nếu cần và nhập tương tác từng `secret put NAME --env staging` cho `YOUTUBE_API_KEY`, `HOST_OPERATOR_SECRET`, `QR_ENCRYPTION_KEY`, `RATE_KEY_SECRET`. Ba secret hệ thống đúng32bytes/base64url theo validators, sinh bằng secret manager; không ghi giá trị trong shell arguments/history/evidence hoặc VITE vars. Production dùng bộ khác và quyền riêng. API key hạn chế đúng API; xem `.dev.vars.example`, [M2 setup](M2_SETUP.md). Giữ QR/RATE secret ổn định trong vòng đời dữ liệu; rotation cần kế hoạch revoke/close và kiểm migration riêng, không làm mất QR bằng thay key ngẫu nhiên mỗi deploy.
3. Rà soát `wrangler.jsonc`: ba SQLite DO bindings, migration `v1-sqlite`, assets, compatibility date, env/namespace đúng; không dùng D1/native sqlite driver. Migrations SQL mỗi DO nằm `apps/worker/migrations/`; `migrations:check` và integration test upgrade/FTS fallback là bước local, không remote migration đã chạy.
4. Lệnh dry-run đã chạy, an toàn để xem bundle và bindings mà không deploy:

```powershell
node node_modules/wrangler/bin/wrangler.js deploy --dry-run --env staging --outdir .test-dist/m8-staging-dryrun
node node_modules/wrangler/bin/wrangler.js deploy --dry-run --env production --outdir .test-dist/m8-production-dryrun
```

5. Chuẩn bị candidate hashes/Git commit/rollback target eligibility và cung cấp owner review trước deploy. **Chỉ sau phê duyệt staging** mới đặt `KARAOKE_DEPLOY_APPROVED=staging` trong process và chạy `npm run deploy:staging -- --execute`; guard mặc định exit2. Production cần phê duyệt riêng, rồi pinned Wrangler `deploy --env production`; không có script auto-promote. Trước production phải có actual staging evidence đầy đủ, giải quyết critical blockers. Chưa lệnh nào trong bước này được chạy M8.
6. Ghi actual URL và Worker version ID nhận được; đừng đoán URL theo account/name. Kiểm HTTPS `/health`, asset/API fallback, secure cookies/CSRF, chính xác version, WSS auth/ticket/replay/revocation qua public network. Không in QR fragment/token trong log hay screenshot chia sẻ. CORS chỉ đúng allowlist; không dùng wildcard hoặc tắt certificate để qua test.

## Corpus, quota và chi phí

Owner đưa CSV có provenance/nguồn được phép và playlists chọn rõ, tập query người dùng dự kiến. Validate offline bằng `node scripts/search-admin.mjs validate-catalog --input=<approved.csv> --report=<new-report.json>`; report path mới không ghi đè. Review accepted/rejected/duplicates/normalization, tỷ lệ đáp ứng query và gaps. Seed6 dòng không import production. Import/configure sau quyền mutation: dùng `search-admin --help`, `--owner-approved=true`, exact HTTPS origin, operator secret chỉ environment; file mẫu playlist phải được owner thay bằng nguồn thật đã duyệt. Không scrape/mirror hoặc nạp hàng loạt metadata để lấp corpus.

Trên staging đã phép, chạy query/video owner được phép thử với **real key**, ghi actual upstream counts/quota console trước/sau; không log key/request URL bí mật. Kiểm5query đồng thời=1search, 50items/10UI, filters không upstream, cache TTL không sliding, reset PT,101st bị chặn; ưu tiên fake clock ở tests thay chờ20ngày hoặc tiêu hết quota thật. Actual quota test có ngân sách và quyền riêng, không làm cạn production. Theo dõi Cloudflare requests/duration/rows read-write/storage trong dashboard; ghi account tier/giới hạn đang áp dụng và benchmark interval. Local20requests chưa chứng minh Free tải thực, không hứa0đ ở mọi tải. Dừng khi vượt quota, không nâng plan.

## TV và Windows

TV owner-reported UA55TU8100KXXV firmware T-NKLUABC-2743.0; chưa xác nhận engine/DUID/app identity. Khi có thiết bị, làm compatibility spike official player/remote/TLS/WSS và chọn SDK TV/Certificate extension phù hợp; không khẳng định có thể ký/cài WGT mà không điều kiện certificate/developer mode. [M5 setup](M5_SETUP.md) có variables/app IDs, CLI preflight/build/sign/install chính xác cho runner. Các bước local:

```powershell
powershell -NoProfile -File scripts/tv-preflight.ps1
npm run build:tv
npm run prepare:tv -- --config=.state/tv-package.json
npm run package:tv
```

`prepare:tv` cần cấu hình hợp lệ theo runbook M5; `package:tv` BLOCKED nếu SDK/profile/identity thiếu. Chỉ cài/ký khi có cert và quyền owner trên TV. Giữ private cert ngoài repo; ghi hash WGT và profile name, không password/DUID/serial vào public evidence. Test all H00–H08 bằng remote/IME/back ở720/1080, launcher, video/audio thật/gesture, power cycle/update, và laptop OFF trong lúc create/search/play cloud. Không thay bằng ảnh browser.

Windows: [M6 setup](M6_SETUP.md), [native identity ADR](ADR-0007-M6-WINDOWS.md). Official Electron binary45.6.1 chưa có. Khi mạng cho phép, tải chính thức bằng `node node_modules/electron/install.js`; không dùng binary không rõ nguồn. Không tắt SmartScreen/TLS/CSP/sandbox. Chọn app identity/player surface thật trước acceptance.

```powershell
powershell -NoProfile -File scripts/desktop-preflight.ps1
npm run build
npm run test:desktop:native
npm run package:win
Get-FileHash -Algorithm SHA256 dist/installers/Karaoke-Setup.exe
```

Windows runner workflow tồn tại nhưng chưa dispatch. Test EXE trên máy/VM sạch không Node/SDK: install, launcher, enroll hostWindows riêng, create/search/QR/keyboard/fullscreen/video/audio, restart/update/uninstall. Xác minh DPAPI/IPC sender/navigation isolation native. Unsigned installer cần thông báo publisher/SmartScreen, không hướng dẫn bỏ bảo vệ; release evidence phải ghi ký hay unsigned thực tế. Không có EXE nên chưa hash hoặc clean-install PASS.

## Dùng và kiểm nghiệm vận hành

Owner cấp enrollment tv/windows riêng: `node scripts/owner.mjs --help` hướng dẫn file private **ngoài repo** và exact HTTPS origin. Cấp enrollment sau quyền operator, dùng trong10phút; không ghi enrollment/hostToken vào evidence. Nhập qua secure enrollment UI của đúng host, không chia credential giữa TV/EXE. Không tiêu thụ cùng one-time enrollment qua CLI rồi nhập lại vào UI. Mất enrollment/retry không rõ kết quả cần kiểm trạng thái và cấp mới an toàn, không blind retry.

Host mở Home, chọn Tạo phòng chủ động; local search/queue/control hoạt động trên chính host khi cloud/media đã được nghiệm thu. QR/code ổn định của room; thử phone camera vào QR, PC manual6digits có leadingzero, cookie refresh nhiều tabs một slot.6session đồng thời chỉ5 được nhận. Khách có đầy đủ song controls, remove any/reorder/priority/playNow xác nhận; không admin/player-report. Thử racing skip+ENDED, stale version, network offline/reconnect và không auto retry mutation.

Thử host khóa/revoke/unlock warning/close/new; oldcookie/QR/WS invalid và không tự rejoin. Guest leave giải phóng slot. Typing/heartbeat không giữ room; actual progressing playback >60m giữ room; pause/idle60m đúng lifecycle. Để phòng hoạt động>4h vẫn QR đó, không fixedTTL; không giả tiến độ media cho test actual. Mở TV/EXE hai room độc lập cùng quota nhưng không lộ state; tắt laptop vẫn TV cloud play. Record timestamps/model/firmware/version/steps/results, screenshots redacted và errors153/100/101/150/autoplay/network. Không overlay player hoặc sửa ads.

## Xử lý sự cố, riêng tư và đóng release

| Triệu chứng | Kiểm tra và xử lý |
|---|---|
| 153, native player unavailable |app identity/referrer/surface thực; chạy lại M0; không spoof referrer hoặc tắt security |
| 100/101/150 |video bị xóa/private/không embed, kiểm metadata, chọn video được phép; không drain queue khi lỗi network/153 |
| Autoplay blocked |hiện hướng dẫn OK/user gesture từ host; Web không phát thay |
| Quota hết |cache còn hạn/playlist/queue tiếp tục theo degraded mode; xem reset PT và console, không rotate key |
| Full/locked/revoked/closed |host quản lý đúng quyền; QR cũ sau đóng/revoke không tự join; không tạo link giả mới |
| WSS/TLS fail |public origin/clock/cert/ticket/cookie/network firewall; verified reconnect snapshot; không bỏ kiểm certificate |
| TV trắng/EXE không chạy |engine target/CSP/SDK hoặc binary/installer; giữ logs redacted, preflight rồi build; không coi browser PASS là native |
| Storage/Free limit |dashboard +bounded cleanup +degraded errors; không kéo dài TTL, xóa tombstone tùy tiện hay tự nâng gói |

Thực hiện [privacy notice](PRIVACY.md) và thêm contact owner trước release. Incident/rollback theo [ROLLBACK.md](ROLLBACK.md); M7 target hiện không an toàn. Phát hành chỉ khi G1–G5 và T01–36 có evidence đúng phạm vi, không critical auth/player/installer blockers, owner duyệt. Manifest cần actual GitSHA, versions/hashes signedWGT/EXE, live URLs/versionID, screenshots/device/logs/account/quota/coverage review và owner signoff. Dừng ở gate nếu thiếu; không đổi null thành giá trị dự kiến.

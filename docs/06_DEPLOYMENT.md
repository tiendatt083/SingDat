# 06 — Triển khai, chi phí, hướng dẫn cài
## 1. Điều kiện đầu vào
- Samsung model code, year, firmware, Tizen web engine, remote type; Windows version/arch. TV support WGT and SDK verified. No assumptions that all models keep sideloaded apps after update/reset.
- Owner Google Cloud project enable YouTube Data API v3, restrict key to API, verify console quota. Store `YOUTUBE_API_KEY` Worker secret (not VITE). No actual key in docs or screenshots. If quota 100, config 100; extension optional only owner authorization.
- Cloudflare account Free, workers.dev subdomain, GitHub private optional. No purchase/domain or VPS. Confirm SQLite DO and WebSocket limits in account. Host enrollment/operator, QR encryption and rate-key secrets generated securely (32-byte), separate per env.
- Tooling Node LTS (select at M0), npm lockfile, Wrangler, VS Code/Cursor, Tizen Studio TV/Certificate extensions, Electron Builder Windows runner. Use `.dev.vars.example` only. No production deployment without owner permission.

## 2. M0 compatibility spike (before full code)
Build minimal host page (not fake player) with real embeddable test video ID owner selects, official IFrame API, visible player, correct identity/referrer per YouTube docs. Test HTTPS hosted surface vs local packaged WGT/Electron; inspect error 153, ready/play/ended, ads, remote input, TLS/CORS/WSS, autoplay requiring gesture. Use actual app ID registered at installation; `origin` matches actual page origin; referrer allowed, no spoofing other app or suppress security. If packaged local origin cannot meet requirements, evaluate authenticated HTTPS host surface inside installed app with trusted origin, no privileged bridge to untrusted remote; validate on device; document choice. M0 also test `ctx.storage.sql`, FTS5, alarm, hibernation/reconnect, Free plan constraints. If hardware/access missing, record BLOCKED and continue only platform-independent work with explicit owner approval. No claim of compatibility without evidence.

## 3. Local and cloud
Agent implement consistent root scripts `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run test:e2e`, `npm run build`, `npm run dev`, `npm run build:tv`, `npm run package:win`, `npm run deploy:staging` (authorized only). Scripts should really work and README exact commands. Local Worker dev uses test DO namespaces and fixture provider labeled test; production requires actual key. Build Web assets (SPA fallback only routes, API/WS never HTML). Wrangler config DO bindings `DIRECTORY`, `ROOM`, `SEARCH_QUOTA`, SQLite migration `new_sqlite_classes`, `assets` binding, compatibility date tested, env stage/prod separate. Set secrets with `wrangler secret put ... --env <env>` after authorized login; never print values. Run tests, inspect git diff, secret scan, `wrangler deploy --env staging` when allowed. Health check HTTPS, enroll host via owner CLI, test 2 rooms + 6 clients, inspect quota dashboard and DO storage. After approval deploy production, record URL/build commit/migration version, rollback plan; Cloudflare Free errors when exceeded (not promise of unlimited). Do not silently change plan.

## 4. Samsung WGT
1. On TV Settings > Support > About This TV record model/firmware; check compatible SDK. Install Tizen Studio and Samsung TV/Certificate extension; create author/distributor certificate with TV DUID as required, store safe backup outside repo.
2. On TV enable Developer Mode from Apps (commonly 12345, model-specific), enter PC local IP, reboot; TV and build PC on same LAN for installation. Device Manager/SDB connect to TV, verify target. Development installation only; no store review needed for this route.
3. Vite target/polyfills from M0, relative assets if local package, `config.xml` valid app/package ID, TV profile, icon, least internet/remote privileges and access policy. Build copy dist root, sign using cert profile and create `.wgt`. Actual Tizen CLI commands from installed SDK help; record command/profile name only (no passwords). Install/run via Studio or CLI, capture screenshot/remote test.
4. Test launcher icon, power cycle, reopen, update same app ID/cert. PC OFF after installation; TV Internet connects cloud and YouTube. If app removed by reset/firmware or dev mode limitations, document reinstall. Do not guarantee unsupported TV.

## 5. Windows EXE
Build with Electron (secure main/preload), Vite React renderer and electron-builder NSIS on Windows runner. Stable app ID/product name, icon, uninstall/update doc. No local backend; cloud env base URL. Build actual `Karaoke-Setup.exe` x64 (other arch only if tested), hash artifact. Test on clean Windows without Node/Tizen SDK installed: install, launch, enroll, create room, search, actual YouTube, Web join from mobile/PC, exit/reopen, uninstall. unsigned builds may show SmartScreen; do not tell users disable protection; document publisher/signing state, verify hash; paid signing optional not in free plan. EXE and WGT independent rooms.

## 6. Cost and operations
| Item | Plan |
|---|---|
| React/TypeScript/Vite/Hono/Electron/Tizen | Free tooling |
| Cloudflare Workers + SQLite DO | Free within plan limits; verify dashboard, no paid upgrade |
| Domain/VPS | None; provider workers.dev HTTPS URL |
| YouTube | 100 search/day + other quota as published; no API fee within grant; ads possible |
| Certificate/signing | Tizen dev certificate process; Windows commercial code-signing not required for test but trust warnings possible |
| Hardware/Internet | Existing user costs, not included in 0đ service target |
Cloudflare official Free DO metrics as checked: 100k requests/day, 13k GB-s/day, 5m rows read/day, 100k rows written/day, 5GB account storage; confirm account actual. No claim 0 cost at arbitrary load. Use dashboard alert, bounded cleanup, no always-on polling. YouTube video bandwidth direct from YouTube, not Worker.

## 7. Troubleshooting
153 -> verify actual app identity/referrer and supported host surface; not ad bypass. 101/150 -> choose another embeddable video; 100 deleted/private -> invalidate metadata; 5/network -> show retry. No search quota -> keep cache/playlist/queue, reset PT. QR invalid -> room status, lock, code; not regenerate. Room full -> host revoke inactive and unlock if desired. WSS fail -> check TLS, Origin, ticket, clock, reconnect. TV blank -> target JS/web engine, CSP, SDK logs, test minimal page. Electron installer warning -> verify build/hash/publisher. DO SQLITE_FULL/limit -> evict cache, graceful error, inspect free plan, no auto paid. Release requires manual evidence; store secrets separately, rollback prior worker assets compatible schema and reinstall prior signed package if migration allows.

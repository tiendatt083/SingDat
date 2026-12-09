# 05 — UI/UX và hình ảnh từng màn hình
## 1. Design system
Giữ phong cách dark navy / tím / cyan của concept v2.0, typography tiếng Việt rõ. Background #0B1020, panel #17223B, accent #8B6DFF, focus #52D6E8, text #F3F6FC, muted #A5B2CC, danger #F87171. TV target 1920×1080 scalable 1280×720, safe margin 4%, heading 40–52px, body 24–32px, focus outline 3–4px high contrast; desktop fluid, mobile 16–18px and 44px touch targets. No heavy animation, no hover-only action. TV remote arrows/OK/Back, enter/Esc Windows, mobile touch; explicit focus graph, trap modal only, restore query/focus after return, scroll focused element. IME and virtual keyboard fallback. Show skeleton/empty/error/offline and retry. Use icons with label/accessible name. UI mockups are static guidance, sample names/codes/QR/thumbnails not live data.

## 2. Screen map
| ID | Screen / image | Platform | Behavior |
|---|---|---|---|
| H00 | Setup / offline | Host | First-run enrollment, status, retry; no exposed credential |
| H01 | Home `01-home.png` | TV/EXE | Create, continue if active, help/settings; no history/favorites |
| H02 | Create room `02-room.png` | TV/EXE | Real code+QR+URL, 0/5, start, no fixed expiry/regen |
| H03 | Waiting `03-waiting.png` | TV/EXE | Search CTA, compact QR/code, queue preview, join status |
| H04 | Smart search `04-search.png` | TV/EXE | Suggestions below input, remote keyboard, explicit search |
| H05 | Results `05-results.png` | TV/EXE | Thumbnail/title/channel, local filter, 10 visible then more |
| H06 | Playing `06-playing.png` | TV/EXE | Large video, ticker next+room top outside player only |
| H07 | Queue/devices `07-queue.png` | TV/EXE | Queue actions, device revoke, lock join, close/new |
| H08 | Settings/errors `08-settings.png` | TV/EXE | Quota estimate, cloud, privacy, help; terminal close |
| H09 | Windows host `09-desktop.png` | EXE | Same host features; mouse/key, window/fullscreen |
| W01 | Join `10-web-join.png` | Web | 6 digits or QR, name optional, no login |
| W02 | Mobile search `11-web-search.png` | Web | Suggestions/results compact, tone, add, tabs |
| W03 | Mobile control `12-web-control.png` | Web | Current metadata, pause/resume/skip, reorder/priority/delete |
| W04 | Desktop web `13-web-desktop.png` | Web PC | Responsive split search + control; no player/admin |
| W05 | Error/terminal `14-web-terminal.png` | Web | Full/locked/expired/revoked/closed/offline, return join |

## 3. Screen details and images
### Home
![H01](ui/screens/01-home.png)
Hero “Tạo phòng hát”, continue only if backend valid, settings/help. Không tạo phòng lúc splash. Nếu không có Internet, retry/no fake offline catalog playback. First-run host enroll before create.
### Create + Waiting
![H02](ui/screens/02-room.png)
![H03](ui/screens/03-waiting.png)
Code six digits and QR scan thật từ controller URL, quiet zone, display manual HTTPS URL. No countdown fixed 4h. Active room QR/code retained, display “Hiệu lực khi phòng hoạt động”; count valid Web sessions not connections. H03 compact QR ~150–220px scaled; open larger existing QR if scan difficult, no regenerate. Join locked label, host unlock only in management. Wait empty queue with Tìm bài; queue preview few rows. If room closed, return Home with message.
### Search and results
![H04](ui/screens/04-search.png)
![H05](ui/screens/05-results.png)
Search field + local dropdown, labels title/artist, D-pad down and OK; IME, 250ms, no upstream while typing. Search results 4 columns TV if fits, two rows + local next; original titles (2 lines ellipsis + full title on detail), channel, source, duration if available. Tone filters local, no extra API; explicit “Tìm thêm YouTube” if needed, warning at quota. On card focus OK opens menu Add / Play now (interrupt confirm). No auto-scroll loses focus. Separate playlist browse view shares results components, label selected playlist and origin. Show no matches, quota exhausted, rate/network and retry. No dán link, no recent/history/favorite UI.
### Playing
![H06](ui/screens/06-playing.png)
Top slim strip outside iframe: left ticker “Bài hát tiếp theo: ...”, right only “Phòng: 482916”; no QR, label Đang phát, cards/sidebar/overlay. Video 16:9 largest safe viewport, 1 official iframe, full branding/ads/controls visible. In native fullscreen header may disappear. App controls in separate area outside player or separate page, never overlay iframe. If navigation removes video visibility, pause. Host OK when blocked; Back navigates to queue/search separately; preserve current. Ticker from first waiting, updates on reorder/skip. Screenshot placeholder is not actual player/lyrics.
### Queue and devices / settings
![H07](ui/screens/07-queue.png)
![H08](ui/screens/08-settings.png)
Queue ~2/3, device list ~1/3. Row order, title/channel, up/down/priority/delete, OK menu play now; reorder accessible buttons always available in addition to drag. Device rows name, online/offline, icon revoke with accessible name; count valid sessions. Host-only lock/unlock, revoke all, close/new. Revoke auto lock new admissions; reopen warning anyone holding code can join. No rotate. Confirm destructive close/new, cancel focused; clear queue/session. Settings quota estimate and reset, version, cloud/Internet, help/privacy; no secrets. Terminal “Phòng đã kết thúc” with Home/create; no reuse old session. Error states visible, not buried in logs.
### Windows
![H09](ui/screens/09-desktop.png)
Same host state/feature set; mouse/keyboard, resizable min layout, Enter/Esc, fullscreen optional. Ảnh H09 minh họa chế độ cửa sổ Windows có vùng điều khiển riêng bên cạnh video; khi vào chế độ hát tập trung thì dùng H06, không sidebar/overlay; no local backend requirement. Do not make EXE just Web controller. Main/preload platform separation; installer icon.
### Web mobile / PC
![W01](ui/screens/10-web-join.png)
![W02](ui/screens/11-web-search.png)
![W03](ui/screens/12-web-control.png)
![W04](ui/screens/13-web-desktop.png)
![W05](ui/screens/14-web-terminal.png)
Join page accessible by typing HTTPS URL or scan QR (camera external), six digit input numeric keypad but keep leading zero, optional name, no signup. Web on PC same URL/permissions. Mobile bottom tabs Tìm bài/Hàng đợi; sticky compact now-playing metadata and controls not video. Desktop >=1024px split results and queue with controls; tablet responsive. All guests can add/remove any waiting item, reorder, priority, play now confirm, skip, pause/resume. Do not show host admin buttons, player or QR secret. Offline show disabled mutations and reconnect; revoked/closed clear state and cookie, no auto join; full/locked generic errors; user can return to code input. Join by QR should strip token fragment immediately after exchange; no copy token. Acknowledge server success and observed actual playback separately.

## 4. Acceptance visual checks
At least 1280×720 + 1920×1080 TV screenshots, Windows window/fullscreen, Web 390px/768px/1440px; check focus reachability, no clipping Vietnamese, QR scan physically, keyboard, loading/empty/error, no overlay player. Use real components not screenshots as background. Compare actual screenshot to wireframe layout and note differences. Original reference images in `reference-original/` only aesthetic; text and new images supersede older content.

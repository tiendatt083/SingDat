# 07 — Acceptance matrix và release gates
Mọi test phải ghi PASS/FAIL/BLOCKED/NOT TESTED, lệnh, environment, commit, ngày, log/screenshot, upstream counts nếu có. Fake clock và fixture provider trong automated tests; không dùng quota thật cho CI. Hardware test không thay bằng emulator. Tất cả FR01–18 ở PRD là P0 (Windows làm sau TV nhưng không bỏ).

| ID | FR | Kịch bản | Kết quả bắt buộc |
|---|---|---|---|
| T01 | 01,02 | Host mở Home, chưa create | Không tự tạo room/search |
| T02 | 01,02 | Create retry/crash saga/collision | Một room/host, code 6 số kể cả 000123, idempotent |
| T03 | 03,05 | 6 join đồng thời | Chính xác 5 hợp lệ, 6th ROOM_FULL |
| T04 | 03 | QR và manual code, refresh/multi tabs | Cùng cookie một slot; không login |
| T05 | 04 | Phòng hoạt động >4h | Code/QR vẫn hợp lệ; không hard TTL |
| T06 | 04 | Fake clock 59:59 vs 60:00 idle | Active trước deadline, closed đúng hạn kể cả alarm chậm |
| T07 | 04,12 | Playing tiến độ thật >60m | Room giữ active; stale playing/heartbeat/typing không gia hạn |
| T08 | 04,05 | Close/new/idle, replay token/link | QR/token cũ fail, WS disconnect, queue cleared, no resurrect |
| T09 | 05 | Revoke then old QR | Session mất quyền, join locked; unlock có warning; new room invalidates old QR |
| T10 | 05,13 | Web gửi admin/player-report hoặc room khác | 403, không mutation, no leak |
| T11 | 06 | Gõ từng ký tự, IME, không dấu, fuzzy | 0 upstream; suggestion có nguồn, cancellation đúng |
| T12 | 06 | Catalog import trùng/sai/provenance thiếu | Validate/reject, coverage report; sample not complete |
| T13 | 07,10 | Cold query 50 result, 5 identical concurrent | 1 search attempt normal; order/metadata giữ; 10 render |
| T14 | 08,10 | Local tone/filter/pagination | 0 upstream; explicit search more 1 attempt |
| T15 | 10 | Cache hit after 19d + restart/eviction | 0 search; TTL không sliding |
| T16 | 10 | 20d boundary/L1 stale/metadata refresh | Không stale, query TTL không kéo dài chỉ do videos.list |
| T17 | 09,10 | Playlist page, cache 20d | 0 search; ordinary quota counted; only selected playlist |
| T18 | 10 | 100 misses + 101st, upstream quotaExceeded | Stop new search; cache/player continue; reset PT/DST đúng |
| T19 | 10 | Failed fetch/rate abuse/crash lease | Count attempt, bounded retry, no infinite upstream |
| T20 | 11,13 | Add/remove any/reorder/priority from Web | Same state all clients, host/guest permissions correct |
| T21 | 11,12 | Concurrent skip + ended | One advance for playbackId, no extra skipped song |
| T22 | 12 | Pause/resume desired vs observed, stale host report | Observed only host valid generation, ACK not fake playing |
| T23 | 12,18 | Error 100/101/150 vs 153/network/autoplay blocked | Skip limited only definite invalid, no drain, host gesture |
| T24 | 13,18 | Host offline >120s, reconnect before idle | Join/mutation lock, queue preserved, snapshot resync |
| T25 | 13 | WS ticket replay, revoked open WS, origin attack | Reject, no sensitive data, cookie CSRF denied |
| T26 | 14 | TV remote all screens/IME/focus/back | Reachable, focus visible, modal correct, no clipping |
| T27 | 14,12 | Actual WGT signed install, YouTube playback on Samsung | Screenshot/log model/firmware; no overlay, actual sound/video |
| T28 | 02,14 | Laptop OFF while TV create/search/play | Cloud works independent; no local server |
| T29 | 15 | Clean Windows install EXE, no Node, host room/play | Installer launches, actual playback, uninstall tested |
| T30 | 02,15 | TV and EXE independent simultaneous rooms | No cross room state, global quota shared |
| T31 | 16 | Browser mobile/PC responsive, QR/manual, full control | All actions work, no video/admin, 390/768/1440 screenshots |
| T32 | 17,18 | Quota/full/locked/expired/offline help states | Vietnamese clear errors, retry/context, no fake data |
| T33 | 08,12 | Policy and scope scan | No history/favorites/link paste/scraping/ad bypass/media archive |
| T34 | all | Secret scan, rate, CSP, role isolation | No key/token in bundle/repo/log; no security disabled |
| T35 | 10,13 | Free plan benchmark and cleanup | Measured usage, no unbounded cache/DB writes, actual hit rate |
| T36 | 14,15 | Reboot TV/update; EXE restart | State recovery and installer limitations documented |

## Release gates
- G0: M0 results for TV/Electron player identity, WSS, DO/FTS; blockers recorded; no claim hardware passed.
- G1: Reproducible monorepo, pinned versions, lint/typecheck/build + unit/integration CI green.
- G2: Room/security/queue/search tests T01–25 pass with fake clock/upstream counters; verify no stale read or unauthorized mutation.
- G3: TV + Windows + Web UI actual screenshots, Playwright/device matrix, no dead buttons. Source not static screenshot.
- G4: Authorized deployed Worker, real YouTube requests under configured quota; owner catalog/playlist coverage reviewed; actual signed WGT on target TV and EXE on Windows; tests T27–31/T36 recorded. If missing, release marked BLOCKED, not “ready to use”.
- G5: README exact install/run/rollback, privacy notice and sources, artifact SHA-256, build versions, known limits, no credentials. Owner approves.

### Evidence record template
`ID | status | date UTC | git SHA | environment/model | command/manual steps | expected | observed | artifact/log path | blocker/next action`. Do not invent. Code coverage target meaningful branch cases (auth, quota, lifecycle), not arbitrary 100%. Mark sample catalog limited until owner verifies real search coverage.

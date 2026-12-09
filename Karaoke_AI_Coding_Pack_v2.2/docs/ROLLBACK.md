# Rollback và phục hồi — V2.2

**Hiện BLOCKED: chưa có bản cloud phát hành hoặc known-good target.** Bản M7 lưu trong [rollback-baseline](evidence/M8/rollback-baseline/) có lỗi native fetch receiver; không dùng nó làm bản cứu production. M8 sửa lỗi đó nhưng còn thiếu native/cloud acceptance. Không tạo downgrade tự động hoặc restore database để làm gate xanh.

## Bằng chứng hiện có

`npm run test:release` dùng18 build artifacts M7 nguyên SHA256 và bundle M8, restart runtime thật với cùng local SQLite DO persistence. M8-R01 giữ host/guest auth, queue mới/cũ và command receipts; schema Directory3/Room4/Search3 không đổi. M8-R02 giữ revoke/admission lock/closed-room tombstone, từ chối future schema999 fail closed. Injection version999 chỉ diễn ra trong namespace test riêng. [Kết quả](evidence/M8/release-checks.json) ghi rollbackTargetEligibility BLOCKED; không phải cloud rollback đã thực hiện.

## Chuẩn bị trước một release tương lai

1. Chọn target đã có kiểm chứng cloud/player/native và hash; khắc phục provider defect trước khi coi bất kỳ target M7-derived nào là known-good. Lưu version ID, GitSHA, origin/env, Worker, static assets, signed installers, schema versions, config version và evidence ở kho artifact được kiểm soát. Secrets/cert private không đi cùng artifact.
2. Kiểm tra compatibility với dữ liệu đã được candidate ghi, bindings/DO class/namespace, migration tags, secrets và public origin. Kiểm current→candidate→target trên staging; cả cold provider, cookie/auth/revoke, queue/idempotency và static assets phải đúng. Cấm sửa migration tag đã áp dụng hoặc tự gán schema version thấp đi.
3. Đọc giới hạn [Cloudflare Worker rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/): đổi code không trả connected resources về quá khứ; thay class/bindings/migrations có thể ngăn rollback. Worker/static assets khác phiên bản có thể lệch nhau. Giữ asset cũ và kiểm refresh/reconnect sau chuyển phiên bản. Xác minh điều kiện đúng với account ở thời điểm thao tác.
4. Ghi kế hoạch cụ thể, target ID, tác động, người thực hiện và quyền owner cho môi trường. Không mua PITR/upgrade hoặc thao tác production chỉ vì có runbook này.

## Khi có incident và được phép

Ngừng rollout, giữ evidence đã redacted và xác định auth/data/player ảnh hưởng. Kiểm target eligibility và schema trước khi dùng dashboard rollback hoặc CLI theo version ID đã xác nhận; không có ID thật để đưa lệnh executable trong pack này. Nếu chưa có target an toàn, ưu tiên fix-forward được kiểm chứng, không downgrade mù. Chỉ công bố hồi phục sau khi `/health` HTTPS, đúng asset version, host/guest isolation, revoke, WS reconnect, queue/version, cache TTL/quota và cold provider đã kiểm lại trên môi trường thật.

Không restore SQLite từ bản cũ như một bước code rollback. Restore có thể làm sống lại credential/QR/session đã revoke và queue cũ, thay quota/TTL. Quyết định recovery dữ liệu cần incident plan riêng, quyền owner, xác minh khả năng phục hồi account, invalidation sessions/rooms và replay tests; không giả rằng local file là cloud backup. Không xóa DO namespace, tombstone hoặc `.state` để che lỗi production.

Gỡ/cài lùi WGT/EXE cần cùng app identity/certificate tương thích, backup credential an toàn, installer hash và test restart; hiện chưa có bộ cài để nghiệm thu. Không tắt SmartScreen, sandbox, CSP hay TLS. Xem [runbook](RELEASE_RUNBOOK.md) và [status](IMPLEMENTATION_STATUS.md).

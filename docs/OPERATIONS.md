# Vận hành, backup và nghiệm thu

## Trạng thái

Artifact static và code Phase 0–6 đã có; chỉ có thể gọi **deploy-ready có điều kiện**, chưa production verified. Docker/Supabase local đã có: 6 suite JWT/PostgREST/race, load20×40 và fixture restore đã pass (12/12/2026). Google OAuth local1 account đã pass; hosting chưa xác minh. Không chạy migration/deploy remote từ workflow code hiện tại.

## Gate trên database local disposable

1. Khởi động Docker/Podman và `npx supabase start`. CLI đang khóa trong lockfile dùng local mặc định; `npx supabase db reset --no-seed` chỉ dành cho DB test sạch, sau đó áp seed khi cần. Không dùng `--remote`.
2. Đặt env test theo TEST_PLAN.md trong shell hoặc `.env.test.local` (npm script tự nạp, shell ưu tiên). Chạy `npm run check:local` để chẩn đoán chỉ đọc trước, rồi `npm run test:supabase`; đủ 6 suite phải chạy assertions, không chỉ vượt preflight.
3. Chạy `npm run test:load`: đúng 20 learner/40 câu, stagger 75ms; start/save/submit thật, kiểm tra 20 kết quả 10/10, error count và p95 từng RPC. Target p95<2.000ms. Báo cáo chỉ tạo sau khi đã chạy tại `artifacts/load-local.json` (gitignored). Script chỉ nhận URL localhost và dọn fixture IDs, không chạy trên production.
4. Query-plan nhúng: `npm run test:query-plan`, 4.000 report tổng hợp và EXPLAIN ANALYZE chứng minh status queue dùng index. Đây không phải benchmark Supabase; khi có stack thật, đo lại với cardinality, statistics và traffic dự kiến trước khi tăng quota.
5. Smoke bằng các account tách biệt: admin/teacher1/teacher2/moderator/learner. OAuth → nguồn/Excel → publish/code → start/save/reload/offline/submit → review đúng giờ → lớp/assignment/gradebook → report/hide/unhide/suspension. Đặc biệt thử hide/unhide hoặc suspend/reactivate khi attempt chưa được fetch lại.

## Backup trước migration/demo

Chủ dự án phải xác nhận môi trường, phạm vi, retention và vị trí lưu an toàn. Không dựa vào giả định có backup/PITR miễn phí. Không đưa dump, Auth identities/password hashes, key hoặc user data vào Git/Pages public; dùng thư mục ngoài repo, quyền 700 và kho mã hóa có kiểm soát truy cập.

Lưu schema/migrations/seed, phiên bản PostgreSQL/Supabase CLI và checksum artifact cùng manifest backup. Với database local hoặc môi trường đã được chủ dự án cho phép, một backup dữ liệu ứng dụng có thể dùng PostgreSQL client cùng major version:

```bash
# SOURCE_DB là service name trong pg_service.conf; credentials nằm trong pgpass quyền 600.
# BACKUP_DIR là thư mục riêng đã được tạo quyền 700 bên ngoài repository.
PGSERVICE="$SOURCE_DB" pg_dump --format=custom --data-only --no-owner --no-acl \
  --table='public.*' --table='private.*' --table=auth.users --table=auth.identities \
  --file="$BACKUP_DIR/quizhub-data.dump"
pg_restore --list "$BACKUP_DIR/quizhub-data.dump" > "$BACKUP_DIR/contents.txt"
```

Auth users/identities là dữ liệu nhạy cảm; không sao lưu phiên đăng nhập để đưa vào frontend. Đây là backup phạm vi ứng dụng để diễn tập, không cam kết full-project disaster recovery (Storage/roles/extensions/config/OAuth/managed Auth migrations cần kế hoạch riêng). Không dùng password hoặc connection string có secret trong lịch sử shell/log.

## Diễn tập restore

1. Dùng **stack Supabase local mới, disposable**, cùng phiên bản engine/managed schema; áp 7 migration nhưng không seed hoặc tạo account thử trước restore. Xác nhận target hostname localhost, database đúng, mọi bảng trong dump đang trống. Không ghi đè database đang dùng.
2. Dùng service `RESTORE_DB` trỏ target riêng, role đặc quyền local để tạm disable triggers khi COPY dữ liệu (tránh bootstrap profile trùng và immutable snapshot triggers):

```bash
PGSERVICE="$RESTORE_DB" pg_restore --data-only --disable-triggers --no-owner --no-acl \
  --exit-on-error --single-transaction "$BACKUP_DIR/quizhub-data.dump"
```

Local Supabase role `postgres` không sở hữu `auth.users` và không phải superuser: restore với `--disable-triggers` đã bị từ chối. Với **target local disposable** đã xác minh, dùng operator `supabase_admin` qua container (không đưa role/key này vào browser):

```bash
docker exec -i supabase_db_quizhub-restore-phase6 pg_restore \
  -U supabase_admin -d postgres --data-only --disable-triggers \
  --no-owner --no-acl --exit-on-error --single-transaction \
  < "$BACKUP_DIR/quizhub-data.dump"
```

Không áp lệnh operator local này lên remote. Xác minh target trống trước restore; lỗi lần đầu phải rollback toàn transaction trước khi chạy lại.

3. Kiểm tra counts/checksum/UUID/FK và snapshot keys chỉ bằng kết nối operator riêng; chạy kiểm tra orphan toàn bộ FK, vì COPY disable-triggers không tự chứng minh referential integrity. Xác minh triggers/RLS/grants đã trở lại, role cuối cùng hợp lệ, không sessions/token cũ, rồi OAuth lại bằng account được phép và smoke các nghiệp vụ.
4. Lưu thời gian phục hồi, lỗi, phiên bản và phạm vi backup đã xác minh; xóa target/dump test theo retention đã duyệt. Không đánh dấu restore pass chỉ vì pg_restore exit0. **Rehearsal fixture đã pass ngày 12/12/2026:**38 bảng count/checksum,89 FK không orphan, RLS/grants/triggers khớp, không sessions, password Auth/owner isolation pass. Restore COPY96ms/dump19.476bytes không phải full RTO/full-project DR; Google OAuth/hosting vẫn pending. Kết quả tại IMPLEMENTATION_STATUS.md.

## Retention và yêu cầu xóa tài khoản

Không có nút xóa tài khoản giả. Operator cần xác minh danh tính/phạm vi, đánh giá dữ liệu lớp và kết quả phải giữ, rồi thực hiện xóa/ẩn danh bằng job/SQL đặc quyền có audit và backup được phép. Không tự cascade làm mất điểm hoặc snapshot. Chốt/revoke ongoing, thu hồi grants, vô hiệu Auth sessions theo công cụ provider; kiểm tra các tham chiếu report/review/teacher/class trước khi xóa Auth user. Chỉ công bố việc xóa khi đã kiểm chứng; không log raw tokens/answer payload.

Không tự dọn restriction/revocation events còn áp dụng cho attempt đang mở; xóa các event đó có thể hồi sinh quyền cũ. Import receipts phải giữ trong cửa sổ retry đã công bố; không hard-delete kết quả thật để giảm dung lượng. Mọi retention thay đổi cần operator duyệt, không có cron tự xóa trong ứng dụng này.

## Usage và release

`/admin/usage` phản ánh counts/pg_database_size và hạn mức ứng dụng. Theo dõi thêm database/Storage/egress/Auth/project pause trên Supabase Dashboard; ngưỡng nội bộ 70%/85%, điều chỉnh sau đo đạc. Không tạo fake traffic chống pause, không tự nâng gói. Xem DEPLOYMENT.md; publication/remote migration cần quyền riêng, dù local checks đã pass.

# Schema dữ liệu

## Phase 1 đã viết

Migration theo thứ tự:

1. `20261211000000_private_boundary.sql`: tạo schema private và thu hồi default grants.
2. `20261211010000_profiles_taxonomy.sql`: bảng, RLS, trigger và RPC Phase 1.

Đã áp đủ7 migration và seed trên PGlite và Supabase local; 6 suite Auth/PostgREST/race local đã pass, chưa áp remote. PGlite dùng schema Auth tối thiểu trong test, không thay thế Supabase Auth/PostgREST thật.

| Bảng | Nội dung và ràng buộc |
| --- | --- |
| `public.profiles` | UUID FK auth.users, display_name 2–50 ký tự, role member/teacher/moderator/admin, status active/suspended, opt-in leaderboard, timestamps |
| `public.categories` | Tên, slug unique, description, icon allowlist, sort_order, active |
| `public.subjects` | Category FK, slug unique toàn hệ thống, tên/mô tả, thứ tự, active |
| `public.topics` | Subject FK, parent FK nullable, slug unique theo subject, active; trigger chặn cycle và khác subject |
| `private.audit_logs` | Actor, action, target type/id, metadata trước/sau, created_at; client không có quyền trực tiếp |

Auth trigger tạo profile `member/active`, chỉ lấy tên đã giới hạn độ dài; role/status trong OAuth metadata không được dùng. Profile được backfill cho tài khoản tồn tại trước migration. Mọi timestamp dùng `timestamptz`, update timestamp do trigger DB quyết định.

RLS cho profile chỉ SELECT self. Taxonomy public chỉ hiện nếu bản thân và tổ tiên active. Không có quyền ghi trực tiếp từ anon/authenticated. RPC SECURITY DEFINER dùng search_path rỗng và schema-qualified identifiers; helper private không expose. Thay đổi role/status có chung advisory transaction lock và recheck quyền sau khi lấy lock. Taxonomy mutation có lock riêng để kiểm tra parent/cycle.

## Schema các phase sau

Ngân hàng/version ở Phase 2, attempts ở Phase 3, cộng đồng ở Phase 4 và lớp/assignment ở Phase 5 bên dưới. Thiết kế đầy đủ và ERD ở [mục 7 của plan](../QUIZHUB_PROJECT_PLAN.md). Migrations/JWT/race trên Supabase local đã pass; xem IMPLEMENTATION_STATUS.md.

## Phase 2 đã viết

Migration thứ ba: `20261211020000_quiz_authoring.sql`. Đã áp cùng hai migration trước và seed trên PGlite. Chưa áp trên Supabase thật.

| Nhóm | Bảng | Bất biến |
| --- | --- | --- |
| Nguồn | private.question_banks, question_groups, questions, answer_keys | Owner RPC; revision; topic đúng subject, group đúng bank; key tách riêng; archive giữ FK |
| Draft | public.quizzes, private.quiz_drafts, quiz_draft_items | Quiz owner, draft revision/config, thứ tự câu và điểm override; current_version FK thuộc đúng quiz |
| Snapshot | public.quiz_versions, private.quiz_version_groups, quiz_version_items, quiz_version_keys | Nội dung, options, key, passage, topic label, settings và points sao chép khi publish; trigger cấm UPDATE/DELETE |
| Chia sẻ | private.quiz_access_codes, quiz_access_grants | Hash unique, expiry, grants thu hồi khi rotate/publish/archive |
| Throttle | private.rate_limits | Counter theo actor/action/window; lỗi redeem trả envelope để transaction không rollback counter |

Public quizzes/versions không cấp SELECT trực tiếp cho anon/authenticated; mọi table mới bật RLS deny-by-default. Catalog/detail chỉ trả metadata qua hàm allowlist. Tất cả source/key/group/item vẫn ở private. Các mutation của cùng owner được serialize bằng advisory transaction lock, rồi kiểm tra active status/owner; publish và redeem/rotate còn khóa quiz row. Fingerprint SHA-256 tránh tạo version lặp khi không đổi nội dung.

Giới hạn mặc định: 50 bank, 100 quiz, 5.000 question/user (kể cả nguồn đã archive); 200 group/bank; 100 câu/đề; snapshot source tối đa 4 MB. Lưu tags câu hỏi bằng text[] và snapshot cùng câu; quiz tag taxonomy và import/generator chưa nằm trong lượt Phase 2 này. Các RPC owner hỗ trợ offset pagination; giữ ID tie-break cho thứ tự ổn định.

Attempts và review release đã bổ sung ở Phase 3 bên dưới; assignments vẫn thuộc Phase 5.

## Phase 3 đã viết

Migration thứ tư: `20261211030000_exam_engine.sql`, đã áp từ DB trống cùng các migration trước trong PGlite; Supabase local đã áp đủ7 migration từ DB mới và pass6 suite tích hợp.

| Bảng private | Bất biến |
| --- | --- |
| `attempt_scopes` | PK user/scope; serialize kiểm tra số lượt |
| `quiz_attempts` | User/quiz/version FK, request ID gốc unique, partial unique một in_progress/scope; thời gian/revision/score phía server |
| `attempt_start_requests` | Receipt cho cả tạo và resume, PK user/request ID; retry không mở nhầm lượt mới sau khi lượt trước kết thúc |
| `attempt_items` | Version item và display/option order lưu một lần; question groups giữ liền nhau |
| `attempt_answers` | Composite FK attempt/item; response, flag, saved_at; grading fields chỉ helper SQL private ghi |
| `attempt_events` | Count tab_hidden/fullscreen_exit tối đa 1.000/type; không chứa clipboard/token hoặc payload câu trả lời |

Tất cả bật RLS deny-by-default và revoke quyền bảng trực tiếp. Helpers nội bộ dùng search_path rỗng; learner RPC chỉ truy cập auth.uid. Mỗi mutation khóa attempt row, kiểm tra giờ sau lock. Grading đọc immutable version key, không đọc nguồn đang chỉnh sửa. Lazy finalization theo batch 50 của user; không cần cron/Realtime.

Phase 3 ban đầu CHECK assignment_id là null; Phase 5 đã thay bằng FK/context checks bên dưới. Chưa có teacher-wide finalize, leaderboard, review drill hay analytics topic trong Phase 3. Lịch sử cơ bản đã có; các công cụ nâng cao thuộc Phase 4.

## Phase 4 đã viết

Migration thứ năm `20261211040000_tools_analytics_community.sql` bổ sung:

| Bảng private | Ràng buộc |
| --- | --- |
| `import_batches` | PK(owner_id,bank_id,client_batch_id), SHA-256 payload hash + số câu; ghi cùng transaction import, không lưu toàn workbook |
| `favorites` | PK(user_id,quiz_id), quota 1.000; list kiểm tra access hiện tại |
| `reviews` | UUID, unique(quiz_id,user_id), rating 1–5, comment <=500, status visible/hidden, deleted_at tách user deletion khỏi moderation |
| `reports` | Reporter + quiz/item/review target, reason enum, details <=1.000, open/in_review/resolved/rejected, handler/resolution; CHECK đúng một loại target |

RLS deny-by-default và revoke direct privileges cho cả bốn bảng; không expose private schema. Index theo actor/quiz/status/date phục vụ danh sách. Analytics dùng attempts/snapshots sẵn có, không tạo bảng score bản sao. `private.review_released` dùng chung cho topic và wrong drill, loại hidden quiz/score-only/delayed chưa release. Community chỉ đọc current published quiz với taxonomy/creator active và quyền public/owner/unlisted grant hiện hành. Lịch sử điểm của chính learner vẫn dùng summary Phase 3.

## Phase 5 đã viết

`20261211050000_classroom_assignments.sql` thêm private RLS deny-by-default, không direct privileges:

| Bảng | Ràng buộc |
| --- | --- |
| `classes` | Teacher FK, active/archived, name2–150/description1000, revision; quota10 retained/teacher |
| `class_join_codes` | Class PK, code_hash unique SHA-256, expiry; plaintext chỉ trả lúc rotate |
| `class_members` | PK(class_id,user_id), active/removed; tối đa 50 retained gồm removed để giữ lịch sử/restore và bounded export |
| `assignments` | Class + quiz/version FK, title/window/status, unique(id,quiz_id,quiz_version_id); closes finite; trigger không đổi class/quiz/version/window |
| `assignment_members` | PK(assignment_id,user_id), assigned_at/removed_at; explicit snapshot, không tự thêm theo join |

Attempts bỏ CHECK phase3_no_assignment, thêm composite FK assignment/quiz/version và assignment/user, CHECK scope đúng context và index assignment/user/date. Unique in_progress/scope, receipt user/request và grading/order bất biến từ Phase 3 được giữ. Cancel/archive chỉ ngừng start mới; remove ghi removed_at và revoke/finalize, restore không mở lại lượt.

Helper locks theo lớp trước attempt, cùng key cho start/save/submit/roster/add/cancel/results; owner-only class helper không cho admin mặc nhiên trở thành teacher. SQL analytics grade rows dùng committed finalized attempts, không bảng score sao chép. Class summary chỉ teacher; students không có roster/grade rows. Existing own history/topic/drill tiếp tục dùng release gate chung.

## Phase 6 đã viết

Migration thứ bảy `20261212060000_moderation_quality.sql`:

- `private.quiz_restrictions`: PK(quiz_id,revoked_at), FK quiz cascade cho operator cleanup; ghi event mỗi visible→hidden, không xóa khi unhide.
- `private.actor_revocations`: PK(user_id,event_type,revoked_at), event_type account/teacher; suspension ghi cả hai, rời role teacher ghi teacher. Backfill từ audit/status hiện có; không reset khi cấp lại quyền. Hai bảng RLS deny-by-default, không client grants.
- Cutoff min event từ sau start được shared helper dùng cho revoke/finalize; metadata resume cũng lọc blocked attempts. Trigger bảo vệ account/quiz kể cả thao tác SQL operator hợp lệ; không khóa quiz rồi chờ attempt khi hide.
- Reports/reviews có sẵn từ Phase4 nay dùng staff RPC scoped và audit; không copy keys hoặc điểm sang moderation tables. Full admin audit không mở cho moderator.
- Trigger trước INSERT version chặn quá100 versions/quiz sau khóa quiz. Index report quiz_id, partial review_id/version_item_id cho FK/scope; assignment history index theo assignment/user/started_at desc/id.

Không prune events còn áp dụng cho ongoing; việc đó có thể tái mở quyền. Retention/backup/operator actions xem OPERATIONS.md. SQL nhúng đã áp từ DB trống đủ 7 migration; Supabase local và fixture restore38 bảng/89 FK cũng đã pass (12/12/2026).

Engine lock order Phase6: sorted shared actor access (learner + teacher), shared quiz access, class advisory, attempt row, quiz row khi start. Staff hide: admin role lock → exclusive quiz access → quiz row; admin role/status: role lock → exclusive actor access → profile row. Các finalize-only helpers không nhận payload mới; hide không chờ attempt trong transaction.

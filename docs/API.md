# API và RPC

Phase 1 đã có mã SQL trong `supabase/migrations/20261211010000_profiles_taxonomy.sql`. Đã kiểm tra trên PostgreSQL nhúng PGlite; 6 suite Supabase Auth/PostgREST/race local đã pass12/12/2026. API Phase 2–6 được bổ sung ở phần dưới theo mục 8 của [plan](../QUIZHUB_PROJECT_PLAN.md).

## RPC Phase 1

| RPC | Tham số | Kết quả / quyền |
| --- | --- | --- |
| `get_my_profile` | Không | Hồ sơ của `auth.uid()`; cho phép tài khoản suspended đọc trạng thái của mình |
| `update_my_profile` | `p_display_name`, `p_leaderboard_opt_in` | Hồ sơ đã cập nhật; user active, không nhận role/status/owner |
| `admin_list_users` | `p_offset=0`, `p_limit=25`, `p_search=''` | Danh sách hồ sơ; admin active, tối đa 50/trang, tìm theo tên |
| `admin_set_user_role` | `p_user_id`, `p_role` | Void; admin active, khóa transaction chung, cấm tự hạ quyền và loại admin cuối |
| `admin_set_user_status` | `p_user_id`, `p_status` | Void; admin active, cấm tự khóa; có audit |
| `admin_get_taxonomy` | Không | JSON `{categories,subjects,topics}` gồm mục đang ẩn, chỉ admin active |
| `admin_save_category` | `p_id` (null khi tạo), `p_data` | UUID; admin active, lưu và audit trong cùng transaction |
| `admin_save_subject` | Như trên | UUID; kiểm tra FK category |
| `admin_save_topic` | Như trên | UUID; kiểm tra parent cùng subject, không tạo vòng lặp |
| `list_audit_logs` | `p_offset=0`, `p_limit=25` | Log quản trị, chỉ admin active, tối đa 50/trang |

`p_data` là object với `name`, `slug`, `is_active` bắt buộc. Category nhận thêm `description`, `icon_key`, `sort_order`; subject nhận `category_id`, `description`, `sort_order`; topic nhận `subject_id`, `parent_id` (nullable). Đây là dữ liệu thay thế toàn bộ field được phép, không phải patch từng field. Key lạ bị từ chối. Tên 2–100 ký tự, slug chữ thường/số/dấu gạch, mô tả tối đa 1.000 ký tự.

## Đọc trực tiếp và bảo mật

Chỉ taxonomy an toàn được đọc qua Data API với RLS: category active; subject cần category active; topic cần subject, category và chuỗi parent active. `is_topic_visible(p_id)` là helper boolean công khai cho policy, không trả nội dung riêng tư. Profile chỉ SELECT self. Mọi INSERT/UPDATE/DELETE trực tiếp vào bảng nghiệp vụ đều bị thu hồi. Các hàm private không có EXECUTE cho anon/authenticated.

Mã lỗi chính: `AUTH_REQUIRED`, `PROFILE_MISSING`, `ACCOUNT_SUSPENDED`, `FORBIDDEN`, `VALIDATION_ERROR`, `SELF_ACCESS_CHANGE`, `LAST_ADMIN`, `SLUG_ALREADY_EXISTS`, `INVALID_PARENT`, `TOPIC_CYCLE`, `TOPIC_SUBJECT_MISMATCH`, `NOT_FOUND`. Frontend ánh xạ sang tiếng Việt, không hiển thị SQL internals.

## RPC Phase 2 đã viết

Migration: `20261211020000_quiz_authoring.sql`. Đã kiểm tra bằng PostgreSQL nhúng; gate JWT/PostgREST local đã pass.

| RPC | Tham số chính | Quyền/kết quả |
| --- | --- | --- |
| `create_question_bank` | `p_subject_id`, `p_title`, `p_description=''` | Member active; trả UUID, owner lấy từ auth.uid |
| `update_question_bank` | `p_bank_id`, `p_title`, `p_description`, `p_expected_revision` | Owner, trả revision mới; môn học bank không đổi |
| `list_my_question_banks` | `p_offset=0`, `p_limit=24`, `p_archived=false` | Owner, tối đa 50/trang |
| `get_my_question_bank` | `p_bank_id` | `{bank,groups}`; chỉ owner |
| `list_my_questions` | `p_bank_id`, `p_offset=0`, `p_limit=24`, `p_search=''`, `p_type=null`, `p_difficulty=null`, `p_topic_id=null` | Owner, tối đa 100/trang; bao gồm key để chỉnh sửa |
| `save_question` | `p_bank_id`, `p_question_id`, `p_payload`, `p_expected_revision=null` | Null ID để tạo; `{id,revision}`; update bắt buộc revision đúng |
| `save_question_group` | `p_bank_id`, `p_group_id`, `p_title`, `p_blocks`, `p_expected_revision=null` | Owner, passage tối đa 20.000 ký tự |
| `archive_question`, `archive_question_bank`, `archive_question_group` | `p_question_id` / `p_bank_id` / `p_group_id` | Archive nguồn, giữ snapshot/historic references |
| `create_quiz_draft` | `p_config` | Owner, trả quiz UUID; draft rỗng hợp lệ |
| `list_my_quizzes` | `p_offset=0`, `p_limit=24` | Owner; danh sách draft/published/archived |
| `get_my_quiz_editor` | `p_quiz_id` | Owner-only config/items/keys/groups, revision, published_visibility |
| `save_quiz_draft` | `p_quiz_id`, `p_config`, `p_items`, `p_expected_revision` | Atomic replace config/thứ tự câu; trả revision mới |
| `publish_quiz` | `p_quiz_id`, `p_expected_revision` | Validate lại nguồn, copy snapshot/key/group/points; `{version_id,revision,unchanged,version_no?}` |
| `archive_quiz` | `p_quiz_id` | Ngừng catalog/chia sẻ mới; giữ version |
| `list_public_quizzes` | `p_search=''`, `p_category_id=null`, `p_subject_id=null`, `p_topic_id=null`, `p_difficulty=null`, `p_sort='newest'`, `p_offset=0`, `p_limit=24` | Anon/member; metadata public allowlist, tối đa 50/trang; sort newest/oldest/title với ID tie-break |
| `get_quiz_detail` | `p_quiz_id` | Public metadata hoặc owner/grantee active; tài nguyên không được phép trả NOT_FOUND |
| `rotate_quiz_code` | `p_quiz_id`, `p_expires_at=null` | Owner của published-unlisted; trả mã plaintext đúng lần gọi này, DB chỉ giữ SHA-256 |
| `redeem_quiz_code` | `p_code` | Active member, không tự start attempt; `{ok:true,quiz_id}` hoặc `{ok:false,error}` |

### Payload câu hỏi và draft

`p_payload`: `type`, `content:{blocks:[...]}`, `options:[{id:UUID,text}]`, `answer_key`, `explanation:[blocks]`, `difficulty`, `points`, `topic_id?`, `group_id?`, `tags?`. Khối chỉ có `{kind:'text'|'math'|'code',text,language?}`; code language dùng allowlist. Không raw HTML/rich-text executable. Explanation rỗng là `[]`.

Key single/multiple: `{option_ids:[UUID]}`; true/false: `{value:boolean}`; fill: `{accepted:[string],case_sensitive:boolean}`. Multiple cần ít nhất 2 đúng và 1 sai; fill chuẩn hóa NFC/whitespace và case theo cấu hình, giữ dấu tiếng Việt. Giới hạn source theo plan; các key lạ bị từ chối.

`p_items`: `[{question_id:UUID,points_override:null|integer}]`, thứ tự mảng là thứ tự đề, tối đa 100 câu. Câu cùng group phải liền nhau. `p_config` nhận toàn bộ field từ `defaultConfig()` trong `src/features/creator/schemas.js`: subject/title/description/difficulty/mode/visibility, duration/max_attempts, opens/closes, review_policy, shuffle flags, passing_score, leaderboard_enabled, allow_report. Các trường không giới hạn dùng null, không dùng chuỗi rỗng. Timestamps ISO có timezone, lưu DB bằng timestamptz.

Publish chỉ tạo version khi fingerprint config/nguồn thay đổi. Publish mới hoặc đổi mã thu hồi mã/grants cũ cho truy cập mới. Redeem sai dùng error envelope để counter vẫn commit: 5 lần sai/phút và 30/giờ theo cửa sổ lịch. Publish và rotate giới hạn 30 lần/giờ/user. Phase 3 thay thế cờ availability tạm thời bằng kiểm tra số lượt/lịch mở và resume thật.

Mã lỗi bổ sung: `REVISION_CONFLICT`, `SOURCE_ARCHIVED`, `INVALID_SUBJECT`, `INVALID_TOPIC`, `INVALID_GROUP`, `SUBJECT_MISMATCH`, `GROUP_NOT_CONTIGUOUS`, `EMPTY_QUIZ`, `QUOTA_EXCEEDED`, `PAYLOAD_TOO_LARGE`, `QUIZ_NOT_UNLISTED`, `INVALID_OR_EXPIRED_CODE`, `RATE_LIMITED`.

## RPC Phase 3 đã viết

Migration `20261211030000_exam_engine.sql`. Mọi RPC dưới đây chỉ cấp EXECUTE cho authenticated và kiểm tra profile active; câu hỏi/đáp án/lượt thi không có quyền bảng trực tiếp.

| RPC | Tham số | Kết quả |
| --- | --- | --- |
| `start_attempt` | `p_quiz_id`, `p_client_request_id` UUID, `p_assignment_id=null` | Summary + attempt_id/resumable; idempotent cả request tạo lẫn request resume. Phase 5 đã hỗ trợ assignment khác null, xem hợp đồng bên dưới |
| `get_attempt` | `p_attempt_id` | Owner-only; khi đang làm trả items/options/groups đã sắp xếp, response/flag đã lưu, revision, server_now và deadline; không key hoặc grading fields |
| `save_attempt_answers` | `p_attempt_id`, `p_expected_revision`, `p_changes` | Atomic batch tối đa 100 câu/150 KB, revision mới, accepted IDs và giờ server; không có điểm trước finalization |
| `submit_attempt` | `p_attempt_id`, `p_expected_revision`, `p_final_changes=[]` | Submit idempotent; chấm từ immutable key và committed answers, chỉ trả summary đúng review policy |
| `get_attempt_result` | `p_attempt_id` | Summary; chỉ thêm review/items/keys/counts khi policy đã release và quiz không bị hide |
| `list_my_attempts` | `p_offset=0`, `p_limit=24` (max 50) | `{items,pending_finalization}`; lazy finalize tối đa 50 bài hết hạn của chính user |
| `finalize_expired_attempts` | `p_limit=50` (1–50) | `{finalized,pending_finalization}`, phạm vi chính user; teacher chốt assignment qua get_assignment_results/get_assignment_attempts ở Phase 5 |
| `log_attempt_event` | `p_attempt_id`, `p_event_type` (`tab_hidden`/`fullscreen_exit`) | `{recorded}`; owner active, tối đa một increment/10 giây/type, count cap 1.000; không ảnh hưởng điểm |

### Bắt đầu và lưu bài

Scope `quiz:<uuid>` do DB tạo; max-attempts đếm mọi version và cả lượt expired. Chỉ một in_progress/user/scope. Lock theo user và scope serialize start; bảng receipt bind mọi successful request ID vào attempt để retry sau khi bài đã kết thúc vẫn trả lượt cũ. Tối đa 120 request ID mới/giờ/user và 60 lượt mới/giờ/user. Resume vẫn dùng version/order/deadline cũ sau publish/archive/code rotation; hide/revocation chặn nội dung.

`get_quiz_detail` đã bổ sung `resumable_attempt_id`, `remaining_attempts`, `attempt_available`, `start_error`, `server_now`. Với lượt đang làm, metadata trỏ đúng version đã pin. Không có câu hỏi/khóa đáp án ở detail.

Một change bắt buộc có đúng `{attempt_item_id,response,flagged}`. Single/multiple: `{option_ids:[UUID]}`; true/false: `{value:boolean}`; fill: `{text:string}` tối đa 200 ký tự. `response:null` xóa câu trả lời. SQL reject ID khác lượt, duplicate IDs, key lạ, invalid options/type và toàn bộ batch sai. Revision conflict không tự overwrite.

### Deadline, finalization và release

Save/submit lấy attempt row lock, sau đó dùng `clock_timestamp()` kiểm tra cutoff. Save sau cutoff chốt expired và trả `{ok:false,error:'ATTEMPT_EXPIRED',...summary}`; submit trễ bỏ toàn bộ final_changes. Những business envelopes này commit finalization, không throw khiến rollback. Start không đủ điều kiện mới cũng trả `{ok:false,error}` để giữ lazy finalization vừa thực hiện. Ownership/input/revision sai vẫn raise business error như `NOT_FOUND`, `VALIDATION_ERROR`, `REVISION_CONFLICT`.

Score = round(10 × weighted raw/max, 2), so passing_score với điểm đã round. Multiple exact set, không partial credit; fill dùng cùng normalization SQL với author validation. Missing/null tính unanswered. Với score_only hoặc after_close chưa đến global version close, không có correct/wrong/blank counts, raw/max breakdown, item review, keys hay explanation. Submitted/expired retry không chấm lại. Hide chỉ trả summary an toàn; archive bình thường giữ lịch sử theo policy.

Thêm mã lỗi: `QUIZ_NOT_PUBLISHED`, `QUIZ_NOT_OPEN`, `QUIZ_CLOSED`, `ATTEMPT_LIMIT_REACHED`, `ATTEMPT_EXPIRED`, `ATTEMPT_FINALIZED`, `ATTEMPT_REVOKED`, `INVALID_ATTEMPT_ITEM`, `REQUEST_ID_REUSED`, `ASSIGNMENT_NOT_SUPPORTED`, `EXAM_INTEGRITY_ERROR`. Counter events không phải bằng chứng gian lận.

## Phase 4 đã viết: tools, analytics và community

Migration `20261211040000_tools_analytics_community.sql`. RPC sau yêu cầu member active, ngoại trừ hai API public được ghi rõ. Mọi danh sách phân trang mặc định offset 0/limit 24, giới hạn 50.

| RPC | Tham số chính (tất cả có prefix `p_`) | Kết quả/quyền |
| --- | --- | --- |
| `import_questions` | bank_id, rows JSONB (1–50 payload giống save_question), client_batch_id UUID | Owner bank; atomic, `{inserted_count,replayed,batch_id}`. Cùng ID/khác hash → IMPORT_BATCH_CONFLICT; 60 batch mới/giờ |
| `generate_draft_items` | quiz_id, bank_id, easy_count, medium_count, hard_count, expected_revision, topic_ids UUID[] = [] | Owner cả quiz/bank cùng môn; thay saved draft. `{ok,revision,selected_count}` hoặc `{ok:false,error,available,missing}` khi thiếu pool |
| `list_my_attempt_history` | offset, limit, status=null, subject_id=null, from=null, to=null | Own history, from inclusive/to exclusive; lazy finalize 50. Summary giữ đúng review policy |
| `get_my_dashboard` | days=30 (1–365) | Own totals/recent/timeline UTC/subjects; topics chỉ released, accuracy null nếu sample_count<5 |
| `list_wrong_questions` | offset, limit, subject_id=null, topic_id=null | Own released wrong snapshots + keys/group; dedupe version_item ID, gần nhất trước |
| `get_creator_analytics` | quiz_id, version_id=null, days=30 | Owner aggregate, free attempts only, versions/distribution; không PII/individual result; báo expired pending, không chốt lượt người khác |
| `toggle_favorite` | quiz_id, favorite boolean | Desired state idempotent, max 1.000 bookmarks; thêm cần readable, bỏ own bookmark luôn được |
| `list_my_favorites` | offset, limit | Own readable metadata, không tiết lộ quiz đã mất quyền |
| `get_my_quiz_engagement` | quiz_id | `{favorite,my_review,can_review}` của chính user |
| `upsert_review` | quiz_id, rating 1–5, comment <=500 chars | Learner đã finalized, không phải owner; giữ hidden khi sửa/repost, 30 write/giờ |
| `delete_my_review` | quiz_id | Soft delete own review, giữ FK report và trạng thái moderation |
| `list_quiz_reviews` | quiz_id, offset, limit | Public khi quiz readable; visible reviews của active users; tên hiển thị, không UID/email |
| `get_leaderboard` | quiz_id, offset, limit, assignment_id=null | Public khi readable; current version/free context, opted active users, best/user. `{available,reason?,items}`; exam/after_close chưa close → gated |
| `create_report` | quiz_id, reason, details='', version_item_id=null, review_id=null | Một target quiz/item/review. Item phải thuộc own released review; review phải đọc được. Dedup open target/reason; 10 report mới/giờ |
| `list_my_reports` | offset, limit | Own target/reason/status/resolution, không reporter/handler UID |

Reasons: `wrong_answer/inappropriate/spam/copyright/other`. Leaderboard sort score desc, duration asc, finished_at asc, attempt id ổn định; payload chỉ rank/display_name/score_10/duration_seconds/finished_at. Assignment context đã bổ sung ở Phase 5 bên dưới. Opt-out có hiệu lực ngay trên lần đọc DB tiếp theo; UI refetch khi focus và invalidate sau sửa hồ sơ.

Catalog/detail metadata bổ sung `allow_report` và `leaderboard_enabled`. Import không nhận owner_id từ browser; SQL validate lại từng payload qua save_question và user advisory lock bảo vệ receipt retry đồng thời. File workbook không được gửi lên backend. Export chỉ dùng own history hoặc owner aggregates; gradebook thuộc Phase 5.

## Phase 5: lớp học và assignment

Migration thứ sáu `20261211050000_classroom_assignments.sql`. Các RPC classroom chỉ authenticated active. Teacher có nghĩa role chính xác `teacher` và owner lớp; admin/moderator không được bypass. Mọi danh sách offset>=0, limit mặc định24/max50.

| RPC | Params (prefix `p_`) | Hợp đồng |
| --- | --- | --- |
| `create_class` | name, description='' | Teacher, quota10 lớp lưu giữ, trả UUID |
| `update_class` | class_id, name, description, expected_revision | Owner teacher, active class, optimistic revision |
| `archive_class` | class_id | Owner; dừng join/giao/start mới, xóa hash mã; ongoing hợp lệ được hoàn thành |
| `rotate_class_code` | class_id, expires_at=null | Owner active class, 30 lần/giờ; CSPRNG code32 chars trả một lần, chỉ lưu SHA-256; không loại thành viên cũ |
| `join_class` | code | Active user khác owner; trim/uppercase, 30 request/giờ kể cả thất bại; `{ok,class_id}` hoặc business error envelope commit rate counter. Removed không tự rejoin |
| `set_class_member_status` | class_id, user_id, status active/removed | Owner active class; audit. Removed thu hồi assignment memberships, revoke/finalize ongoing từ dữ liệu đã lưu. Restore lớp không tự restore bài |
| `list_my_classes` | offset, limit | Own teacher hoặc active member, metadata không roster/điểm |
| `get_class_detail` | class_id | Owner hoặc active member; chỉ teacher nhận roster user_id/display_name/status, không email |
| `create_assignment` | class_id, version_id, title, opens_at, closes_at, member_ids=null | Own published version, class active; closes bắt buộc hữu hạn/future, giao được trong window version. null recipients = snapshot toàn active roster; array1–50 distinct = subset. Trả UUID |
| `add_assignment_members` | assignment_id, member_ids UUID[] | Owner active class/assignment còn hạn; explicit add/reinstate, không reset attempt count |
| `cancel_assignment` | assignment_id | Owner; dừng start mới, ongoing được hoàn thành theo deadline cũ |
| `list_class_assignments` | class_id, offset, limit | Teacher tất cả; learner chỉ effective assignment memberships. Summary assigned/completed/avg chỉ teacher, chưa lazy-finalize ở danh sách |
| `get_assignment_detail` | assignment_id | Teacher owner hoặc effective assigned learner; pinned metadata/version, class_id/status, assignment window, own remaining/resume. Không items/key/điểm người khác |
| `get_assignment_results` | assignment_id, offset, limit, status=null, search='', include_removed=false | Owner teacher; finalize expired/revoked tối đa 50. `{items,filtered_count,assigned_count,completed_count,not_started_count,in_progress_count,pending_count,average_score,completion_rate,passing_rate,distribution,pending_finalization}` |
| `get_assignment_attempts` | assignment_id, user_id=null, offset, limit | Teacher chỉ người nhận của assignment mình; learner chỉ self còn quyền. Paginated safe summaries, không response/key; own result RPC cũ vẫn chỉ self |

### Engine và số liệu

`start_attempt(quiz_id,client_request_id,assignment_id)` hỗ trợ scope `assignment:<id>`. Assignment không cần grant public/unlisted của quiz, nhưng membership lớp và snapshot người nhận phải còn hiệu lực. Request receipt so cả quiz và assignment, không dùng lại ID giữa hai context. Version pin, max_attempts tính độc lập theo scope và bao gồm expired. Free detail không resume nhầm assignment; free leaderboard/creator aggregates giữ filter assignment_id is null.

Mốc mở phải thỏa cả version và assignment. Deadline = min(start+duration, version.close, assignment.close); `review_release_at` luôn dùng version global close. Summary/payload thêm assignment_id/class_id. Assignment canceled hoặc class archived cho resume ongoing hợp lệ; membership/account/teacher revoke hoặc quiz hide chặn ghi và chốt committed answers. Kết quả lịch sử của learner vẫn giữ theo policy, kể cả bị loại.

Gradebook best/user theo score desc, finished time asc, id asc; leaderboard theo score/duration/finished/id như Phase 4, khác mục đích tie-break. Grade rows có user_id/display_name, membership_active, status, attempt_count, best_score nullable, passed/duration/finished và tối đa20 lượt gần nhất; dùng get_assignment_attempts để phân trang đầy đủ. Tổng hợp chỉ roster còn hiệu lực, không phụ thuộc filter; include_removed chỉ mở rộng rows. Chưa có điểm là null, 0 là kết quả thật; denominator0 → rate/average null. Export đúng rows đã cấp quyền, cap50 retained roster.

`get_leaderboard(...,assignment_id)` cần authenticated teacher owner hoặc effective assigned member, pin version của assignment, không trộn free attempts; chỉ opted active recipients. Exam/after_close vẫn chờ global version close. Removed bị loại khỏi ranks, own result cũ vẫn xem theo release policy.

## Phase 6: moderation và vận hành

Migration `20261212060000_moderation_quality.sql`. Staff = authenticated active moderator/admin; mutation khóa cùng advisory key với admin role/status để recheck quyền sau lock. Mọi list offset>=0, limit24/max50; không có quyền bảng private hoặc helper.

| RPC | Params (prefix `p_`) | Hợp đồng |
| --- | --- | --- |
| `get_admin_metrics` | none | Staff: counts reports open/in_review/resolved/rejected và scoped hidden quiz/review; không user/answer data |
| `list_admin_reports` | offset, limit, status=null, target_type=null | Staff: queue ổn định created_at/id, không reporter/handler UID |
| `get_moderation_report` | report_id | Staff: quiz metadata + đúng reported item/content/options/group hoặc review. Không keys/explanation/response/source bank/roster/code |
| `list_moderation_content` | kind quiz/review, offset, limit, status='hidden' | Quiz public hoặc quiz có legitimate report; review thuộc public quiz hoặc review target có report. Deleted review không đưa vào list |
| `moderate_quiz` | quiz_id, status visible/hidden, reason, expected_status | Staff scoped, reason5–1.000 chars, row lock + optimistic status; hidden ghi persistent cutoff, audit before/after/reason. Retry desired state đã đạt không tạo audit trùng |
| `moderate_review` | review_id, status, reason, expected_status | Staff scoped, audit, giữ user deletion; CONTENT_DELETED nếu review đã bị người viết xóa |
| `resolve_report` | report_id, status open/in_review/resolved/rejected, resolution, expected_status | Staff, reason5–1.000, handled actor/time, audit; stale status REVISION_CONFLICT. Không tự hide target |
| `list_moderation_audit` | offset, limit | Staff chỉ moderate_quiz/moderate_review/resolve_report, tên actor + metadata tối thiểu; full admin audit vẫn admin-only |
| `finalize_moderated_quiz` | quiz_id, limit=50 | Staff scoped: chốt ONLY in_progress có revocation event, skip locked, trả finalized/pending_finalization không identities/scores. Gọi transaction riêng khỏi hide |
| `get_platform_usage` | none | Admin-only: counts, pg_database_size, hardcoded app limits; không đại diện billing/Storage/egress Supabase |

Cập nhật engine: revoke events append-only qua quiz hide, account suspension và teacher role withdrawal. Cutoff lấy min event >= started_at; hide/unhide hoặc suspend/reactivate nhiều lần không hồi sinh attempt cũ. Phạm vi self/teacher và deadline/review policy giữ nguyên. `finalize_expired_attempts` xử lý cả expired và revoked của self; metadata resume bỏ các attempt đã bị thu hồi. Review/source snapshots và điểm finalized không bị sửa.

Version INSERT có quota100 retained/quiz; publish nội dung unchanged vẫn trả version hiện tại trước quota trigger. Thêm indexes report quiz/review/item scope, chỉnh assignment history index theo actual sort. Không thêm endpoint xóa dữ liệu người dùng hoặc nâng quota từ browser.

Bổ sung Phase6: shared actor/quiz locks trước class/attempt, exclusive access locks cho hide/suspend/role change, recheck sau lock. Live Phase6 có learner save chờ uncommitted hide rồi assert committed score không bị late payload sửa; assertion này đã pass trên Supabase local thật.

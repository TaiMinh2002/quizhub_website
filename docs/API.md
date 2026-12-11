# Hợp đồng API dự kiến

**Trạng thái:** chưa có Supabase client, migration hay RPC trong repository. Danh sách dưới đây tóm tắt [mục 8 của plan](../QUIZHUB_PROJECT_PLAN.md), chưa phải endpoint có thể gọi. Khi viết migration, bổ sung signature, kiểu trả về, quyền EXECUTE, mã lỗi và ví dụ request/response đã kiểm thử.

## Cách truy cập

Frontend gọi Supabase Data API/RPC qua `supabase.rpc(name, params)`. Chỉ taxonomy được phép đọc trực tiếp nếu RLS cho phép. RPC public chỉ trả metadata an toàn; RPC learner không trả `answer_key`, `explanation`, `is_correct` hoặc điểm từng câu trước release. Không dùng `select *` để tạo payload cho client.

| Nghiệp vụ | RPC dự kiến | Quyền và kết quả chính |
| --- | --- | --- |
| Catalog/hồ sơ | `list_public_quizzes`, `get_quiz_detail`, `get_my_profile`, `update_my_profile` | Catalog an toàn; hồ sơ của chính user |
| Tác giả | `save_question`, `save_quiz_draft`, `publish_quiz`, `rotate_quiz_code`, `redeem_quiz_code` | Owner hoặc member active; publish snapshot atomically |
| Lượt thi | `start_attempt`, `get_attempt`, `save_attempt_answers`, `submit_attempt`, `get_attempt_result` | Chủ lượt thi; server quyết định quyền, deadline, revision và score |
| Lớp học | `create_class`, `join_class`, `create_assignment`, `get_assignment_results` | Teacher sở hữu lớp; learner chỉ thấy dữ liệu của mình |
| Quản trị | `admin_set_user_role`, `admin_set_user_status`, `moderate_quiz`, `resolve_report` | Admin/moderator theo chức năng; có audit |

## Quy tắc mutation

`start_attempt` nhận `client_request_id` để retry an toàn. `save_attempt_answers` nhận `expected_revision` và batch thay đổi; xung đột revision không được ghi đè âm thầm. `submit_attempt` idempotent; nếu deadline đã qua, chỉ chấm câu trả lời đã lưu trên server. Mọi mutation kiểm tra `auth.uid()`, status, ownership/context và shape/size input tại SQL. Response dùng mã lỗi ổn định như `AUTH_REQUIRED`, `FORBIDDEN`, `VALIDATION_ERROR`, `REVISION_CONFLICT`, `ATTEMPT_EXPIRED`; UI hiển thị thông báo tiếng Việt. Danh sách RPC và error code đầy đủ ở plan.

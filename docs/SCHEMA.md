# Schema dữ liệu dự kiến

**Trạng thái:** thiết kế từ [mục 7 của plan](../QUIZHUB_PROJECT_PLAN.md); repository chưa có `supabase/migrations/`, bảng hoặc schema đã kiểm chứng. File này là bản đồ triển khai, không phải mô tả database đang chạy. Khi có migration, ghi phiên bản, quan hệ và thay đổi thật tại đây.

## Ranh giới schema

- `public`: hồ sơ, taxonomy và metadata đề. Chỉ cấp quyền đọc trực tiếp cho danh mục an toàn; catalog và quiz detail đi qua RPC trả cột cho phép.
- `private`: ngân hàng câu hỏi, khóa đáp án, draft, snapshot version, lớp, lượt thi, câu trả lời, moderation và audit. Không expose schema này qua Data API.
- Mỗi bảng public cần RLS và privilege tối thiểu; client không tự ghi role, owner, score, deadline hoặc answer key.

## Nhóm bảng chính

| Nhóm | Bảng dự kiến | Bất biến quan trọng |
| --- | --- | --- |
| Người dùng và taxonomy | `profiles`, `categories`, `subjects`, `topics` | Role/status do DB hoặc admin RPC quyết định; topic thuộc đúng subject |
| Quiz | `quizzes`, `quiz_versions`, `quiz_drafts`, `quiz_draft_items` | Version publish bất biến; quiz trỏ current version |
| Câu hỏi | `question_banks`, `questions`, `answer_keys`, `quiz_version_items`, `quiz_version_keys` | Key tách riêng; publish sao chép content và key |
| Thi | `quiz_attempts`, `attempt_items`, `attempt_answers`, `attempt_scopes` | Attempt pin version; một lượt đang làm trên mỗi user/scope; DB chấm điểm |
| Lớp | `classes`, `class_members`, `assignments`, `assignment_members` | Assignment pin version và snapshot người được giao |
| Cộng đồng/quản trị | `favorites`, `reviews`, `reports`, `audit_logs` | Quyền đọc/ghi theo user, lớp hoặc vai trò |

## Migration và kiểm chứng

Đặt migration theo thứ tự phụ thuộc trong `supabase/migrations/<timestamp>_<name>.sql`. Dùng UUID cho khóa chính, `timestamptz` cho mốc thời gian, FK/CHECK/UNIQUE và index theo truy vấn thực tế. Tạo database local từ trạng thái trống, kiểm tra grants/RLS bằng các JWT khác nhau và chứng minh không thể đọc answer key hoặc sửa score qua Data API. Sơ đồ logic và danh sách bảng đầy đủ nằm ở mục 7; vòng đời attempt ở mục 9 của plan.

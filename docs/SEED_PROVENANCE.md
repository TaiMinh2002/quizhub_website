# Nguồn dữ liệu và nội dung demo

- `supabase/seed.sql` chỉ chứa taxonomy phổ thông do dự án tự viết: nhóm môn, tên môn/chủ đề và mô tả ngắn. Seed idempotent, giữ chỉnh sửa admin, không chứa user, OAuth identity, mã lớp/quiz hoặc câu hỏi có key.
- Template Excel có ví dụ phép cộng đơn giản do dự án tự soạn; người dùng xóa dòng ví dụ trước khi nhập dữ liệu thật. Template là hướng dẫn soạn nội dung, không là secret của lượt thi.
- `tests/` và `scripts/load-local.mjs` dùng câu/đáp án ngắn tự viết hoặc dữ liệu tổng hợp cho kiểm thử. Chỉ tạo fixture trên localhost disposable; không được dùng làm thống kê hoặc điểm thật trong sản phẩm.
- Trang chủ minh họa bằng HTML/CSS và chữ của dự án, không có số lượng learner/đề/kết quả tự tạo. Không scrape ngân hàng TOEIC/IELTS hay nội dung bên thứ ba.
- Không có bộ đề cộng đồng được nhập sẵn. Tác giả chịu trách nhiệm có quyền sử dụng nội dung đưa vào ngân hàng; report hỗ trợ lý do bản quyền và moderator có thể ẩn nội dung để xem xét.
- Ngày 12/12/2026, theo yêu cầu chủ dự án, đã tạo thủ công [ngân hàng và đề mẫu JavaScript 4 dạng](SAMPLE_QUIZ.md) trên Supabase local bằng tài khoản Google thật. Bốn câu và lời giải do dự án tự biên soạn, không sao chép bên thứ ba; không thêm vào seed/migration. Hai kết quả 7/10 và 10/10 phát sinh từ thao tác làm bài và chấm RPC thật, là dữ liệu demo được giữ lại, không phải thống kê người học thực tế.

Các thư viện/asset font đi kèm tuân theo LICENSE của từng package đã khóa trong package-lock. Giữ notices cần thiết khi phân phối; không coi license dependency là license cho dữ liệu user tự nhập. Xem MODERATION.md và OPERATIONS.md về xử lý báo cáo/retention.

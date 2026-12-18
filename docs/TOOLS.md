# Công cụ Phase 4

Các tính năng sau cần Supabase đã áp đủ 7 migration hiện tại. Kiểm thử giao diện fixture/SQL nhúng đã có; cả6 suite Supabase Auth/PostgREST/race local đã pass (12/12/2026). Không cần Storage hoặc backend Node cho Excel.

## Nhập câu hỏi

1. Mở ngân hàng của chính bạn → **Nhập Excel** → **Tải template .xlsx**. Giữ sheet `Questions` và thứ tự header; xóa dòng ví dụ trước khi nhập dữ liệu thật.
2. Các cột: `type, topic_slug, difficulty, points, question, option_a…option_h, correct_answer, explanation, case_sensitive`. `topic_slug` thuộc môn của ngân hàng, được để trống; `case_sensitive` tùy chọn, mặc định FALSE.
3. Type: `single_choice`, `multiple_choice`, `true_false`, `fill_blank`. Difficulty: `easy/medium/hard`; points là số nguyên 1–100. Single 2–6 phương án, multiple 3–8; không bỏ trống giữa các option. Multiple có ít nhất 2 đúng và 1 sai.
4. Đáp án: `B` (single), `A,C` (multiple), `TRUE/FALSE`, hoặc fill `Hà Nội|Hanoi`. Dùng `\|` để chứa dấu `|` trong đáp án fill, `\\` để chứa dấu `\`. Nội dung và explanation là văn bản thuần; sửa math/code/passage bằng editor sau import.
5. Chọn file `.xlsx` tối đa 2 MB/500 dòng. Không dùng `.xlsm`, formula, hyperlink, ZIP64, macro hay liên kết ngoài. Dán formula dưới dạng giá trị trước khi import. Workbook quá lớn khi giải nén hoặc phân tích quá 10 giây bị từ chối.
6. Mở từng dòng preview để sửa lỗi hoặc đánh dấu xác nhận bỏ qua dòng lỗi. Bấm nhập sau khi kiểm tra. Server validate lại, chia 50 câu/batch và báo trạng thái từng batch.

Tệp `.csv` cũng dùng cùng màn hình nhập và thứ tự cột như mẫu Excel. Lưu dưới dạng UTF-8, phân cách cột bằng dấu phẩy. Nếu một ô chứa dấu phẩy hoặc dấu ngoặc kép, đặt ô trong ngoặc kép và viết mỗi dấu ngoặc kép trong nội dung hai lần. Cột cuối `case_sensitive` có thể bỏ trống.

Nếu mất response, **giữ nguyên trang** và bấm thử lại; batch UUID và payload được giữ nguyên, receipt DB ngăn tạo trùng. Các batch đã hoàn tất không rollback khi batch sau lỗi. Sau khi bắt đầu gửi, preview bị khóa để giữ payload retry nhất quán. Đóng/reload rồi upload lại tạo phiên mới và **có thể thêm bản sao**; hãy kiểm tra ngân hàng trước khi bắt đầu lại.

## Sinh đề ngẫu nhiên

Trong trình tạo đề, lưu draft trước; bước 2 chọn ngân hàng cùng môn → mở **Sinh đề ngẫu nhiên**. Chọn chủ đề và số dễ/vừa/khó, tổng 1–100. Xác nhận thay toàn bộ câu của draft đã lưu. Generator không chọn nhóm đọc hiểu; thêm nhóm thủ công. Nếu thiếu, UI báo số thiếu mỗi độ khó và draft giữ nguyên. Nếu revision xung đột, tải lại server trước khi thử lại. Thành công chưa publish; xem trước rồi xuất bản version.

## Lịch sử, thống kê và xuất

- `/history`: lọc trạng thái/môn/khoảng ngày GMT+7 gồm cả ngày cuối. Xuất chỉ các lượt của bạn theo bộ lọc; cap 5.000, báo giới hạn nếu chạm cap. Thu hẹp ngày để lấy phần còn lại. Bài chưa chốt không bị biến thành điểm 0.
- `/dashboard`: số liệu 7/30/90/365 ngày; timeline theo ngày UTC, có bảng dữ liệu thay biểu đồ. Topic chỉ từ câu đã được release, dưới 5 mẫu chưa đủ dữ liệu.
- `/review`: câu từng sai đã được phép công bố, gộp trùng theo version item. Luyện tại đây không sửa điểm/lượt cũ. Câu từng sai có thể còn trong danh sách dù lượt sau đã đúng.
- Đề của tôi → **Thống kê và xuất dữ liệu**: chọn khoảng ngày/version; xuất aggregate `.xlsx`, không tên/UID/email/kết quả từng learner. Không trộn assignment; bảng điểm lớp Phase 5 xem [CLASSROOM.md](CLASSROOM.md).

## Cộng đồng và quyền riêng tư

Trang đề có yêu thích, đánh giá 1–5 sao/500 ký tự sau khi hoàn thành (tác giả không tự đánh giá), báo cáo đề/review. Drill cho báo cáo câu đã release. `/reports` chỉ xem trạng thái báo cáo của bạn; xử lý moderator thuộc Phase 6. Sửa hoặc đăng lại review không tự gỡ trạng thái bị ẩn.

Leaderboard chỉ lấy kết quả tốt nhất/người, version hiện tại và lượt tự luyện. Tên hiển thị chỉ xuất hiện khi opt-in trong `/profile`; tắt để ngừng tham gia trên lần đọc tiếp theo. Điểm giảm dần, thời gian làm tăng dần, thời điểm kết thúc tăng dần, cuối cùng ID ổn định. Exam và after_close chưa đến giờ đóng chung không công bố. Không có email/UID và không cam kết chống gian lận tuyệt đối. Yêu thích không cấp quyền mới; đề bị ẩn hoặc mất grant sẽ không còn xuất hiện trong danh sách.

# Kiểm duyệt nội dung

Code Phase 6 đã có; JWT/Auth/PostgREST/race và live UI trên Supabase local đã pass; Google OAuth local1 account đã pass; hosting/production OAuth vẫn pending. Admin cấp role `moderator` qua quản lý tài khoản. Moderator không tự có quyền admin, teacher, editor hoặc answer key của người khác.

## Quy trình

1. Mở `/moderation` xem counts, rồi **Hàng đợi báo cáo**. Lọc theo trạng thái/loại nội dung; mở báo cáo để xem metadata và đúng câu/review được báo cáo. Không có danh tính người báo cáo, mã chia sẻ, đáp án hay bài làm học sinh.
2. Cần ẩn nội dung: nhập lý do 5–1.000 ký tự và xác nhận. Trong khi request đang chạy, nút xác nhận/hủy bị khóa, Escape không đóng hộp; một action không gửi request trùng. Với báo cáo một câu, có thể ẩn toàn bộ đề để ngừng phát tán; không sửa snapshot hoặc điểm. Nếu cần kiểm tra key, yêu cầu tác giả tự kiểm tra trong editor bằng quy trình của tổ chức; hệ thống không gửi thông báo thay bạn.
3. Cập nhật trạng thái `open/in_review/resolved/rejected` cùng lý do mà người báo cáo sẽ thấy. Đổi trạng thái báo cáo không tự ẩn nội dung. Hộp xác nhận giữ cố định trạng thái đã đọc, trạng thái đích và lý do tại lúc mở; background refetch không được thay điều kiện cập nhật. Nếu staff khác đã xử lý, server báo xung đột; UI tải lại dữ liệu, đóng hộp, giữ lý do đang soạn và yêu cầu xem/xác nhận lại.
4. **Nội dung** cho ẩn/khôi phục đề công khai hoặc target thuộc báo cáo được phép. Private/unlisted không có báo cáo không xuất hiện. Review do người viết xóa không được khôi phục bằng moderation.
5. **Nhật ký kiểm duyệt** chỉ có các thao tác nội dung/báo cáo, lý do, trước/sau và tên staff. Nhật ký role/status/taxonomy chỉ admin được xem tại `/admin/audit`.

Ẩn đề chặn ngay mọi fetch nội dung đang làm và lượt mới. Sự kiện cutoff được giữ qua mọi lần hide/unhide; mở lại đề không hồi sinh lượt đã bị thu hồi. Lượt cũ chốt từ committed answers khi learner truy cập/history hoặc staff bấm **Chốt batch bị thu hồi**, tối đa 50/lần. Mỗi batch là transaction riêng để tránh khóa quiz rồi chờ attempt. Không gửi score từ browser; không chấm lại finalized results.

Khóa tài khoản và thu hồi role teacher cũng ghi event cutoff. Mở khóa/cấp lại role không hồi sinh lượt cũ. Thời lượng chốt bị clip theo mốc thu hồi sớm nhất từ sau lúc start, không theo lúc browser quay lại. Thành viên bị loại vẫn tuân theo chính sách Phase 5.

## Admin và vận hành

`/admin/users` giữ guard admin cuối cùng/tự thu hồi quyền; `/admin/categories` deactivate thay xóa taxonomy đang dùng. Taxonomy inactive ngừng catalog/start mới; không thay snapshot của ongoing hợp lệ. `/admin/usage` chỉ admin thấy counts/dung lượng DB và hạn mức ứng dụng; không phải trang quota tính phí Supabase.

Giới hạn mới: 100 version lưu giữ/quiz, gồm version cũ/archived. Publish nội dung không đổi vẫn idempotent; version mới vượt cap bị từ chối atomically. Không xóa version có lịch sử để né giới hạn. Theo dõi usage thực trên Supabase Dashboard ở ngưỡng nội bộ 70%/85%; chưa có monitor tự động.

Xem [OPERATIONS.md](OPERATIONS.md) về backup/restore, retention và smoke test. Không có tác vụ remote, gửi mail, deploy hay xóa tài khoản nào tự chạy trong lượt code này.

Official start/read/save/submit lấy shared access locks theo actor (và teacher khi có assignment), rồi quiz, rồi class, rồi attempt. Hide và admin status/role lấy exclusive access lock trước khi đổi row; queued save phải nhìn thấy trạng thái sau commit. SQL operator sửa trực tiếp phải là maintenance offline hoặc dùng các RPC cùng lock protocol; trigger event không tự thay thế protocol này.

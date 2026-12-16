# Lớp học và bài được giao

Phase 5 đã có code và kiểm thử SQL nhúng/browser fixture. Cần áp đủ7 migration hiện tại trên Supabase local; gate Auth/PostgREST/concurrency đã pass12/12/2026.

## Giáo viên

1. Admin cấp role `teacher` bằng `/admin/users` cho account riêng. Admin/moderator không tự có quyền teacher; hệ thống V1 dùng một role/tài khoản.
2. Mở **Lớp học** (`/classes`) → **Tạo lớp mới**. Trong lớp, sửa tên/mô tả hoặc **Mã tham gia lớp** → **Tạo / đổi mã lớp**, tùy chọn hạn dùng theo giờ thiết bị. Chép mã cho học sinh; chỉ hiển thị plaintext trong trang hiện tại. Đổi mã không loại thành viên cũ.
3. Roster chỉ teacher thấy. **Loại khỏi lớp** thu hồi các bài được giao và chốt ongoing từ đáp án đã lưu. Người bị loại không tự rejoin bằng mã. **Khôi phục thành viên** chỉ khôi phục lớp, không mở lại lượt đã chốt; cần **Thêm người nhận** cho từng assignment còn hạn.
4. **Giao bài mới**: chọn đề/version đã publish của chính bạn, tên bài, giờ mở/đóng và toàn bộ hoặc subset thành viên active. Toàn bộ là snapshot tại lúc giao; người join sau không tự nhận bài cũ. Version và lịch được pin, không chỉnh sau khi tạo; cần hủy/tạo bài mới khi thay yêu cầu.
5. Tại bài được giao, **Thêm người nhận** để giao bổ sung hoặc khôi phục quyền nhận bài. Không reset số lượt đã dùng. **Hủy bài được giao** ngừng lượt mới, cho ongoing hợp lệ hoàn thành tới deadline cũ. **Lưu trữ lớp** ngừng join/giao/start mới, giữ kết quả và ongoing hợp lệ.

Ngay sau khi xuất bản đề, dùng **Giao cho lớp** trên trang tạo đề. Chọn lớp đang quản lý, đặt hạn nộp và chọn người nhận. Bài được giao dùng đúng phiên bản vừa xuất bản. Sau khi giao, mở **Xem bảng điểm** ngay trên trang. Trong bảng, trạng thái **Đã nộp** xuất hiện khi các lượt gần đây có bài nộp, còn học sinh chưa làm hiển thị điểm trống. Mở số lượt để kiểm tra trạng thái từng lần làm.

Hạn mức V1: 10 lớp lưu giữ/teacher, 50 thành viên lưu giữ/lớp (gồm removed để giữ lịch sử), 100 bài/lớp. Không hard-delete roster/kết quả để né quota.

## Học sinh

Nhập mã tại `/classes`, mở lớp rồi bài được giao. Chỉ nhìn thấy bài mà giáo viên đã giao cho mình; không roster hoặc bảng điểm người khác. Bài private/unlisted được cấp quyền riêng qua assignment, không mở khóa free quiz/catalog.

Chuông trên thanh điều hướng mở **Thông báo**. Bài mới nhận dẫn tới đúng bài của lớp. Thông báo nhận xét dẫn tới kết quả của đúng lượt nộp và xuất hiện khi đề cho phép xem chi tiết. Bấm vào thông báo để đánh dấu đã đọc. Một lần sửa nhận xét tạo trạng thái chưa đọc mới cho cùng thông báo.

**Bắt đầu bài được giao** dùng engine hiện có: autosave, recovery và nộp bài. Mỗi assignment có số lượt riêng, tách với tự luyện và assignment khác; expired vẫn tính lượt đã dùng. Version mới được tác giả publish không đổi bài đã nhận.

Deadline là mốc sớm nhất giữa thời lượng kể từ start, giờ đóng version và giờ đóng bài lớp; mở bài phải thỏa cả hai lịch. Giờ đóng lớp sớm **không** công bố lời giải sớm: `after_close` vẫn chờ giờ đóng chung của version; `score_only` chỉ có điểm tổng. Kết quả của mình vẫn giữ trong `/history` sau khi bị loại, theo review policy.

## Bảng điểm và Excel

Chỉ teacher owner xem `/classes/:id/assignments/:assignmentId/results`. Bảng điểm chỉ lấy lượt đúng assignment; mặc định best score/người, hòa điểm ưu tiên kết thúc sớm rồi ID ổn định. Lượt tự luyện không tính vào lớp.

- Chưa làm: chưa có lượt; đang làm: chưa có finalized result; hoàn thành: có ít nhất một kết quả đã chốt. Pending expiry được báo riêng, teacher tải lại để chốt tối đa 50 lượt/lần.
- Người chưa có kết quả để trống điểm, khác điểm0. Trung bình/tỷ lệ đạt chỉ từ người có điểm; tỷ lệ hoàn thành từ người đã chốt/người nhận còn hiệu lực. Mẫu số0 hiển thị N/A.
- Filter theo tên/trạng thái; tùy chọn hiện người đã bị thu hồi chỉ mở rộng rows, không đưa vào tổng hợp. Danh sách bài ở lớp hiển thị counts từ lượt đã chốt; mở bảng điểm để chốt expired còn chờ.
- Bấm tên học sinh để mở bài đã nộp gần nhất đang có trong bảng. Để xem lượt nộp khác, mở **Số lượt** rồi chọn **Xem bài đã nộp**. Chi tiết hiển thị câu trả lời, trạng thái đúng/sai/bỏ trống và điểm từng câu của lượt đó. Quyền xem thuộc giáo viên quản lý lớp. Chính sách công bố kết quả cho học sinh áp dụng riêng.
- Trong bài đã nộp, nhập **Nhận xét chung** và nhận xét dưới các câu cần góp ý rồi bấm **Lưu nhận xét**. Giáo viên có thể sửa hoặc xóa nội dung bằng cách để trống ô và lưu lại. Học sinh mở kết quả của lượt làm để đọc nhận xét khi đề cho phép xem chi tiết. Đề chỉ hiện điểm tổng giữ nhận xét ở phía giáo viên.
- **Xuất bảng điểm .xlsx** theo filter, tối đa 50 retained roster: tên hiển thị, membership/trạng thái, số lượt, best score, thời gian/ngày kết thúc. Không email/UID; text formula được trung hòa. File chứa dữ liệu lớp, chỉ chia sẻ trong phạm vi bạn được phép.

Leaderboard bài lớp chỉ teacher owner/assigned active member, mỗi opted active recipient một best result. Không trộn free context/version mới; exam/after_close chờ global close dù deadline lớp đã qua.

## Blocker kiểm thử thật

Docker/Supabase local đã khởi động và áp đủ7 migration/seed. `npm run test:supabase` cả6 suite pass, gồm JWT/PostgREST, concurrent start và learner save chờ teacher remove. Không dùng PGlite/HTTP fixtures thay cho các gate này. Google OAuth vẫn cần provider/account thật. Xem [TEST_PLAN.md](TEST_PLAN.md).

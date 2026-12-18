# Trạng thái tính năng QuizHub

Cập nhật ngày 18/12/2026 theo kết quả đã ghi nhận trên [website QuizHub](https://quizhub-taiminh.pages.dev). Mỗi mục ghi rõ kịch bản đã kiểm tra. Những phần chỉ có kết quả từ preview, kiểm thử cục bộ, dữ liệu mô phỏng hoặc kiểm tra cấu hình nằm trong nhóm cần kiểm tra thêm. [Nhật ký triển khai và kiểm thử](IMPLEMENTATION_STATUS.md)

## Đã kiểm tra ổn trên web thật

| Tính năng | Kịch bản đã qua |
| --- | --- |
| Đăng ký, đăng nhập và lấy lại mật khẩu | Tạo tài khoản qua giao diện, nhận thư tại một hộp thư thử, mở liên kết xác nhận trong cùng trình duyệt và vào Hồ sơ. Phiên trình duyệt mới đăng nhập được bằng mật khẩu và bị chặn ở trang quản trị. Chủ dự án cũng đã nhận thư đặt lại mật khẩu và dùng liên kết để đặt mật khẩu mới trong ca trước. [Kiểm thử đăng ký](../artifacts/quizhub-hosted-signup.json) · [Kiểm thử lấy lại mật khẩu](IMPLEMENTATION_STATUS.md#tìm-đề-không-dấu-demo-và-mật-khẩu--16122026) |
| Khám phá, lộ trình và demo | Duyệt kho đề, tìm có dấu hoặc không dấu, lọc theo lộ trình, mở chi tiết và làm lại demo ở chế độ khách. Demo có điểm và lời giải ngay trên trang. [Kiểm thử danh mục và demo](IMPLEMENTATION_STATUS.md#rà-soát-khả-năng-sử-dụng-trên-bản-đang-chạy) |
| Soạn đề, xuất bản và chia sẻ | Tạo và sửa câu hỏi, xem trước, xuất bản, chia sẻ qua mã. Tài khoản học viên riêng mở và nộp đúng đề. Giáo viên cũng đã giao đề riêng tư vừa xuất bản cho lớp. [Kiểm thử soạn đề](IMPLEMENTATION_STATUS.md#soạn-và-xuất-bản-trực-tiếp-trên-trang-tạo-đề-mới--15122026) |
| Nhập câu hỏi Excel/CSV và sinh đề từ ngân hàng | Đọc mẫu Excel, sửa dòng lỗi, nhập lại cùng đợt mà không tạo trùng, và bỏ qua dòng CSV lỗi sau khi xác nhận. Bộ sinh chọn đúng một câu mỗi độ khó, giữ nguyên bản nháp khi thiếu câu. Đề đã xuất bản qua mã và bài nộp đạt 7/10, khớp điểm từng câu trong PostgreSQL. [Kiểm thử công cụ soạn đề](../artifacts/quizhub-hosted-authoring-tools.json) |
| Thi thường, kết quả và lịch sử | Tự lưu, tải lại, khôi phục bản nháp sau mất mạng hoặc hết phiên, ngăn nộp trùng từ hai tab và chấm đúng sáu dạng câu. Kết quả và lịch sử khớp điểm lưu. Lượt thử 30 tài khoản lưu đủ 90 đáp án và đúng 30 lượt làm. [Kiểm thử thi thường](../artifacts/quizhub-exam-followup-production.json) · [Kiểm thử hết phiên](../artifacts/quizhub-exam-session-expiry-release-smoke.json) |
| Lớp học và giao bài | Tạo lớp, tham gia bằng mã, chọn người nhận, ghim phiên bản đề, lưu và nộp sát hạn. Lượt nộp trước hạn 1,13 giây đạt 10/10. Lượt xử lý sau hạn đạt 6,67/10 từ đáp án đã lưu. Học sinh ngoài lớp và người chưa được giao bị chặn. [Kiểm thử giao bài gần hạn](../artifacts/quizhub-hosted-classroom-deadline.json) |
| Bảng điểm lớp, nhận xét và thông báo | Điểm học sinh, bảng điểm giáo viên, Excel và dữ liệu lưu khớp. Giáo viên xem và nhận xét bài nộp. Học sinh chỉ mở được bài và nhận xét của mình. Thông báo dẫn tới đúng bài và giữ trạng thái đã đọc. Đề hẹn giờ công bố chỉ mở lời giải sau giờ đóng chung của phiên bản. [Kiểm thử lớp học](../artifacts/quizhub-hosted-classroom-recheck.json) · [Kiểm thử công bố điểm và lời giải](../artifacts/quizhub-hosted-classroom-deadline.json) |
| Bài nộp qua mã đề | Chủ sở hữu đề xem câu trả lời và điểm từng câu, lọc theo tên, ngày và điểm, sắp xếp, nhận xét và tải Excel. Số liệu trong tệp khớp bộ lọc và thống kê trên màn hình. Học sinh bị chặn khỏi trang dành cho tác giả. [Kiểm thử Excel và thống kê](IMPLEMENTATION_STATUS.md#trang-thống-kê-trong-excel-bài-nộp-qua-mã-đề--16122026) |
| Phân quyền quản trị và kiểm duyệt đề | Đã thử bốn vai trò. Quản trị viên cấp quyền, khóa và mở khóa, quản lý danh mục và đọc nhật ký. Kiểm duyệt viên xử lý báo cáo và ẩn/khôi phục đề trong phạm vi. Giáo viên tạo lớp. Học sinh gửi báo cáo và theo dõi kết quả xử lý. Tám bản ghi khớp API và PostgreSQL. [Kiểm thử phân quyền](../artifacts/quizhub-hosted-permissions-audit.json) |
| Live Quiz, chức năng phòng và tính điểm | Tạo, vào phòng, mở câu, nhận cập nhật và xem bảng điểm. Tài khoản ngoài phòng bị chặn. Sau khi hoàn tác thử nghiệm hiệu năng, cả 270 biên nhận trước hạn được tính đúng trong ba đợt, mỗi đợt 90 người ở ba phòng. [Đối chiếu điểm Live Quiz](../artifacts/quizhub-live90-pool-comparison.json) |
| Flashcard | Tạo thẻ, lật mặt sau, đánh giá **Nhớ**, tải lại giữ lịch ôn. Gửi lại cùng thao tác giữ nguyên lịch và tài khoản khác bị chặn. [Kiểm thử flashcard](IMPLEMENTATION_STATUS.md#phát-hành-production-phase-7-đã-tối-ưu--16122026) |
| Luyện nghe và IELTS Speaking | Trên máy tính, phát audio và ảnh TOEIC, nộp và xem điểm, bản chép lời. Với micrô USB thật, lưu và phát lại 7 bản ghi IELTS Speaking, mở bài tham khảo khi hoàn thành và khóa lại hướng dẫn sau khi xóa bản ghi. [Kiểm thử nghe và nói](IMPLEMENTATION_STATUS.md#nghiệm-thu-trên-máy-tính-với-micrô-thật--15122026) |

## Còn lỗi hoặc chưa đạt mục tiêu

| Điểm còn vướng | Kết quả quan sát |
| --- | --- |
| Live Quiz xác nhận chậm khi nhiều người gửi sát hạn | Sau hoàn tác, p95 ba lượt lần lượt là **3,15 · 1,36 · 1,10 giây**. Độ trễ chưa ổn định dưới 2 giây. Hai thử nghiệm cấu hình và SQL đã dừng sau khi có lượt hết thời gian. Bản đang chạy đã tính đủ điểm trong ba lượt kiểm tra lại. Tạm hoãn tối ưu theo ưu tiên hiện tại. [Báo cáo đo tải](../artifacts/quizhub-live90-pool-comparison.json) |
| Thông báo bài mới đến chậm khi trang đang mở | Một lượt đo mất **43,9 giây** để thấy bài mới mà không tải lại. Trang tự kiểm tra lại mỗi 45 giây hoặc khi lấy lại tiêu điểm. Thông báo đã kiểm tra vẫn dẫn đúng bài và đúng người nhận. [Kiểm thử thông báo](../artifacts/quizhub-hosted-classroom-recheck.json) |
| Thiếu quản trị viên vận hành | Production về lại **0 quản trị viên hoạt động** sau khi thu hồi tài khoản thử theo phạm vi được duyệt. Để dùng chức năng quản trị trong vận hành, chủ dự án cần chỉ định tài khoản quản trị đầu tiên. [Quy trình cấp quản trị viên đầu tiên](SETUP_SUPABASE.md#5-bootstrap-admin-đầu-tiên) |

## Chưa kiểm tra đầy đủ trên web thật

| Tính năng | Phạm vi còn thiếu |
| --- | --- |
| Đổi mật khẩu từ hồ sơ | Đổi mật khẩu bằng mật khẩu hiện tại và bước xác minh bổ sung đã qua kiểm thử mô phỏng. Luồng lấy lại mật khẩu qua email đã được kiểm thử riêng trên web thật. [Kiểm thử mật khẩu](IMPLEMENTATION_STATUS.md#tìm-đề-không-dấu-demo-và-mật-khẩu--16122026) |
| Kiểm duyệt từng câu hỏi và đánh giá | Các ca trên web thật tập trung vào báo cáo đề, ẩn và khôi phục cả đề. Cần kiểm tra báo cáo một câu hỏi và ẩn/khôi phục đánh giá trên web thật. [Kiểm thử cục bộ Phase 6](IMPLEMENTATION_STATUS.md#phase-6-đã-triển-khai) |
| Các công cụ tác giả còn lại | Cần kiểm tra các thao tác lưu trữ ngân hàng trên giao diện, quyền với tệp ảnh/audio riêng tư, rút câu ngẫu nhiên theo từng lượt làm, phân tích kết quả tác giả và xuất thống kê. [Công cụ Phase 4](IMPLEMENTATION_STATUS.md#phase-4-đã-triển-khai) · [Tính năng mở rộng](IMPLEMENTATION_STATUS.md#phase-7-trên-nhánh-dev--16122026) |
| Góc học tập, cộng đồng và thư viện | Cần kiểm tra ôn câu sai, thống kê theo chủ đề, xuất lịch sử, in kết quả PDF, yêu thích, đánh giá, bảng xếp hạng cá nhân và lớp, bộ sưu tập, theo dõi tác giả và huy hiệu. Lịch sử cơ bản và kết quả cá nhân đã qua luồng thi thường. [Tính năng học tập](IMPLEMENTATION_STATUS.md#phase-4-đã-triển-khai) · [Thư viện](IMPLEMENTATION_STATUS.md#phase-7-trên-nhánh-dev--16122026) |
| Quản lý lớp sau khi giao | SQL cục bộ đã kiểm tra chốt lượt khi loại học sinh, giữ điểm khi khôi phục và giao lại. Ca trên production đang chờ phiên giáo viên và học sinh thử vì đăng ký thử gặp giới hạn gửi thư. Hủy hoặc lưu trữ lớp khi còn lượt mở cũng cần kiểm tra trên production. [Quy tắc lớp học](CLASSROOM.md) |
| Thiết bị và môi trường sử dụng | Cần thử thi thường, phát audio và thu âm trên điện thoại thật, gồm khóa màn hình, chuyển ứng dụng và đổi Wi-Fi sang dữ liệu di động. Thi thường đã qua mô phỏng iPhone/Android trên production. Chế độ tối, khả năng tiếp cận, giao diện tiếng Anh theo từng màn hình và thời gian tải Excel trên mạng yếu còn cần kiểm tra theo tính năng. [Kiểm thử di động](IMPLEMENTATION_STATUS.md#sáu-ca-bổ-sung-cho-thi-thường-trên-production--18122026) |

Chấm tự luận thủ công chưa được triển khai. IELTS Speaking hiện cho ghi âm, nghe lại và tự đánh giá theo hướng dẫn.

## Nên làm tiếp

**Kiểm tra các trường hợp thu hồi quyền trong lớp.** Thử loại và khôi phục thành viên đang làm bài, rồi đối chiếu trạng thái lượt làm và bảng điểm.

Nếu giáo viên thường giao bài với thời hạn ngắn, ưu tiên kiểm tra lại và giảm thời gian chờ thông báo trên trang đang mở.

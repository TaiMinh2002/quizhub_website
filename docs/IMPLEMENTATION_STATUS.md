# Trạng thái triển khai

Cập nhật: 16/12/2026. Nguồn yêu cầu: [QUIZHUB_PROJECT_PLAN.md](../QUIZHUB_PROJECT_PLAN.md). Chỉ ghi pass cho kiểm thử đã chạy.

## Phase 7 trên nhánh dev — 16/12/2026

- **Live Quiz** tại `/live` có mã phòng, người chủ trì, từng câu tính giờ và bảng điểm. Phòng cần tài khoản đăng nhập và chứa tối đa 30 người chơi. PostgreSQL giữ phiên bản đề, chặn câu trả lời trễ, chấm điểm và xử lý yêu cầu gửi lại. WebSocket chỉ báo thay đổi cho người được phép đọc phòng. Khi mất kết nối, trang tự tải lại trạng thái định kỳ. Phòng hỗ trợ bốn dạng câu hỏi có sẵn trước Phase 7.
- **Flashcard** tại `/flashcards` có bộ thẻ riêng, hàng đợi ôn, lật thẻ và bốn mức đánh giá để lên lịch. **Thư viện** tại `/library` có bộ sưu tập đề, theo dõi tác giả và ba huy hiệu theo kết quả học.
- Trình soạn và lượt thi thường hỗ trợ **ghép cặp**, **sắp xếp** và **rút ngẫu nhiên một số câu độc lập theo lượt**. Câu hỏi có thể đính kèm ảnh và audio trong bucket riêng tư. Người được cấp quyền tải media qua phiên đăng nhập và trình duyệt dùng URL nội bộ trong bộ nhớ. Luồng này dùng phiên xác thực thay cho signed URL. Tác giả có thể xóa tệp chưa được tham chiếu.
- Thêm nhập câu hỏi từ CSV UTF-8, in hoặc lưu PDF từ trang kết quả qua trình duyệt và lựa chọn tiếng Việt/Anh cho điều hướng, trang chủ và một phần màn hình Live Quiz. Các phần giao diện khác vẫn dùng tiếng Việt. Chấm bài tự luận thủ công chưa được triển khai.
- Cục bộ đạt lint, 72 ca Vitest, 31 ca SQL/PGlite, 6 ca kiểm tra cấu hình, 1 ca query plan, build, kiểm tra build và tạo bundle 28 migration. SQL xác nhận phòng lưu điểm cho đủ 30 người theo lượt và từ chối người thứ 31. Đây là phép thử giới hạn và tính đúng của dữ liệu. Đạt 117 ca Playwright gồm nền tảng (8), soạn đề và tài khoản (26), phòng thi (20), công cụ (20), lớp học (22), kiểm duyệt (12) và bản build (9). Các luồng Live Quiz và flashcard chạy trên desktop/mobile bằng HTTP và WebSocket fixtures.
- Nâng cấp từ migration thứ 7 đến thứ 28 chạy thành công trong một giao dịch rollback trên PostgreSQL 17 cục bộ có schema Supabase. Kiểm tra được mục publication Realtime và bucket riêng tư. Chưa đo tải WebSocket thật hoặc kiểm thử upload/download qua API hosted. Năm migration Phase 7 và bản build chưa được áp lên hosted.

## Tìm đề không dấu, demo và mật khẩu — 16/12/2026

- [Migration tìm đề](../supabase/migrations/20261216080000_accent_insensitive_quiz_search.sql) cho tìm theo một phần tên hoặc mô tả có dấu hay không dấu trong danh mục công khai và lộ trình. Kiểm thử SQL đối chiếu chữ hoa, dấu Unicode tổ hợp, khoảng trắng, bộ lọc chủ đề và đề chia sẻ bằng mã. Gói cài mới có 23 migration và chạy đạt trên PGlite trống.
- `/demo` có 4 câu mẫu tự biên soạn, mở từ nút **Làm bài thử** trên trang chủ. Khách có thể xem điểm, lời giải và làm lại. Câu trả lời và điểm chỉ tồn tại trong trang demo, độc lập với lượt thi Supabase.
- `/forgot-password` gửi liên kết qua Supabase Auth. `/auth/callback` chỉ mở form đặt lại mật khẩu sau khi SDK xác minh luồng PKCE khôi phục. Hồ sơ cho đổi mật khẩu bằng mật khẩu hiện tại và hỗ trợ mã xác minh theo chính sách Auth. Ca Playwright dùng SDK thật với HTTP fixtures cho yêu cầu gửi thư, liên kết hợp lệ hoặc hết hạn, đổi mật khẩu và xác minh qua mã.
- Đạt `lint`, 70 ca Vitest, 25 ca SQL/PGlite, 6 ca kiểm tra cấu hình, 1 ca query plan, `build`, `check:build`, `db:bundle` và `git diff --check`. Cả 111 ca Playwright đạt gồm nền tảng (6), soạn đề và tài khoản (26), phòng thi (20), công cụ (16), lớp học (22), kiểm duyệt (12) và bản build (9). Gói Excel tải khi cần vẫn có cảnh báo kích thước khi build.
- Đã áp riêng migration `20261216080000` trên Supabase production trong một giao dịch. Kiểm tra chuỗi tiếng Việt, quyền truy cập công khai và đối chiếu `Nghe hiểu` với `Nghe hieu` trước khi commit. Đã triển khai bản build đã kiểm tra lên nhánh `main` của [Cloudflare Pages](https://3601eb7b.quizhub-taiminh.pages.dev) và xác nhận [URL chính thức](https://quizhub-taiminh.pages.dev) phục vụ đúng bản build.
- Chromium trên website thật xác nhận `Nghe hiểu` và `Nghe hieu` trả cùng 24 đề ở trang đầu. Lộ trình Toán 9 trả cùng 4 đề khi nhập `Toán` hoặc `Toan`. Khách mở `/demo` trực tiếp, tải lại trang, nộp đạt 3/4 rồi làm lại mà không tạo lượt thi chính thức. Trang demo và form quên mật khẩu vừa màn hình 360 px. Callback lỗi hiển thị liên kết yêu cầu lại.
- Đã gửi một yêu cầu đặt lại mật khẩu từ URL chính thức trên Chrome đến địa chỉ do chủ dự án chỉ định. Chủ dự án xác nhận đã nhận thư và đặt lại mật khẩu thành công trên website thật.

## Rà soát tính năng và hồi quy — 16/12/2026

- Đối chiếu các route, luồng frontend và RPC trong working tree hiện tại với kế hoạch. Các nhóm chính đã có code gồm tài khoản email/mật khẩu, kho đề và lộ trình, soạn đề và chia sẻ bằng mã, phòng thi và chấm điểm, công cụ Excel, cộng đồng, lớp học, nhận xét và thông báo, quản trị và kiểm duyệt. Phần luyện nghe/nói được phục vụ từ kho đề đã nhập trên hosted.
- Kết quả cục bộ đạt lint, 69 ca Vitest, 25 ca SQL/PGlite, 6 ca kiểm tra cấu hình, 1 ca query plan, build, `check:build` và `db:bundle`. Cả 103 ca Playwright đạt gồm nền tảng (4), soạn đề (20), phòng thi (20), công cụ (16), lớp học (22), kiểm duyệt (12) và bản build (9). Playwright cục bộ dùng HTTP fixtures hoặc môi trường cô lập. Gói Excel khoảng 932 kB trước gzip vẫn tải theo nhu cầu và còn cảnh báo kích thước khi build.
- Gói cài mới gồm 22 migration chạy thành công trên PGlite trống với schema Auth và Storage mô phỏng. Kết quả có 3 lĩnh vực, 12 môn, 125 lộ trình, 2 bucket và 4 policy Storage. Gói khởi tạo có 0 đề. Kho đề mẫu và tệp audio cần được nhập riêng khi dựng một dự án mới.
- Kiểm tra chỉ đọc trên [website công khai](https://quizhub-taiminh.pages.dev) bằng Chromium. Trang chủ, khám phá, phân trang, tìm kiếm có dấu, đường dẫn lộ trình, chi tiết đề, đăng ký và nhập mã tải được. Các đường dẫn soạn đề, lớp học và quản trị yêu cầu đăng nhập. Sáu trang công khai đã thử vừa màn hình 360 px. Trang chủ dùng HTTPS và có CSP. Danh mục trả 12 môn và 452 đề công khai qua 19 trang, gồm 450 đề luyện tập và 2 đề luyện nói.
- Hai điểm xác nhận trên web thật. `/demo` trong kế hoạch hiển thị trang không tìm thấy. Ô tìm đề trả kết quả cho `Nghe hiểu` và trả 0 kết quả cho `Nghe hieu`. Ô tìm tên môn có xử lý bỏ dấu riêng. Giao diện tài khoản hiện chưa có luồng tự đặt lại hoặc đổi mật khẩu.
- `check:hosted` đạt. Supabase cho phép đăng ký email và yêu cầu xác nhận email. Lượt rà soát này chưa gửi thư đăng ký, chưa thử bằng các tài khoản/role thật và chưa chạy đo tải hosted. Các lượt kiểm thử bằng tài khoản thật trước đó nằm ở các mục tương ứng bên dưới. Ghi nhận cũ về Docker, Google OAuth và hosting pending mô tả các mốc lịch sử.

## Trang thống kê trong Excel bài nộp qua mã đề — 16/12/2026

- Tệp Excel có trang đầu **Thống kê** gồm số lượt nộp, điểm trung bình, cao nhất, thấp nhất và tỷ lệ đúng từng câu theo phiên bản đề. Số liệu tính từ chính các lượt trong tệp, dùng điểm đã chốt của các lượt khớp bộ lọc. Điểm và tỷ lệ đúng được lưu dưới dạng số trong Excel.
- Triển khai [bản Cloudflare Pages](https://151e68cb.quizhub-taiminh.pages.dev). Chromium desktop tải tệp trên web thật và đối chiếu với thống kê trên màn hình cho cả hai lượt thử và khi lọc theo tên, ngày, điểm còn một lượt. Hai lượt có trung bình 2,5/10 và tỷ lệ đúng hai câu 50% và 0%. Khi lọc còn lượt 5/10, tỷ lệ cập nhật thành 100% và 0%.
- Đạt lint, 69 kiểm thử Vitest, 10 ca Playwright desktop soạn đề, 11 ca Playwright desktop lớp học, build, check:build và git diff --check.

## Thống kê bài nộp qua mã đề — 16/12/2026

- Mục **Thống kê bài nộp** hiển thị tổng lượt, điểm trung bình, cao nhất, thấp nhất và tỷ lệ đúng từng câu theo toàn bộ lượt khớp bộ lọc tên, ngày và điểm. Tỷ lệ đúng dùng thứ tự câu của từng phiên bản và bao gồm lượt bỏ trống câu trong mẫu số.
- Áp dụng [migration thống kê](../supabase/migrations/20261216070000_code_submission_stats.sql) và triển khai [bản Cloudflare Pages](https://2a5e7605.quizhub-taiminh.pages.dev). Chromium desktop xác nhận hai lượt cũ có trung bình 2,5/10, cao nhất 5/10, thấp nhất 0/10, tỷ lệ đúng hai câu 50% và 0%. Lọc còn một lượt cho tỷ lệ 100% và 0%. Khoảng lọc không khớp hiện 0 lượt và không có điểm tổng hợp. RPC từ chối tài khoản học sinh.
- Đạt lint, 69 kiểm thử Vitest, 25 kiểm thử SQL, 10 ca Playwright desktop soạn đề, build, check:build, db:bundle và git diff --check.

## Khoảng điểm và thứ tự bài nộp qua mã đề — 16/12/2026

- Chủ đề thi lọc theo khoảng điểm trên thang 10, gồm cả hai mốc, rồi sắp xếp tăng hoặc giảm theo điểm hoặc thời gian nộp. Excel dùng cùng bộ lọc và thứ tự, kể cả khi tải qua nhiều trang. Tệp có nhiều phiên bản thêm trang **Tổng hợp** để giữ thứ tự chung, với điểm từng câu trong trang của từng phiên bản.
- Áp dụng [migration khoảng điểm và sắp xếp](../supabase/migrations/20261216060000_code_submission_sort.sql) và triển khai [bản Cloudflare Pages](https://5969f5d2.quizhub-taiminh.pages.dev). Chromium desktop trên web thật đối chiếu danh sách và tệp Excel ở cả bốn cách sắp xếp bằng hai lượt nộp thử cũ, xác nhận khoảng 0–0 và 4,50–5 bao gồm hai mốc và tài khoản học sinh bị từ chối.
- Đạt lint, 69 kiểm thử Vitest, 25 kiểm thử SQL, 10 ca Playwright desktop soạn đề, build, check:build, db:bundle và git diff --check.

## Lọc và xuất bài nộp qua mã đề — 16/12/2026

- Chủ đề thi lọc các lượt đã nộp theo một phần tên học sinh có dấu hoặc không dấu và khoảng ngày theo giờ Việt Nam, gồm cả ngày cuối. Danh sách và Excel dùng cùng tiêu chí trên Supabase. Excel gồm mọi lượt phù hợp qua các trang và phiên bản đề.
- Áp dụng [migration bộ lọc](../supabase/migrations/20261216050000_code_submission_filters.sql) và triển khai [bản Cloudflare Pages](https://9d2e9d1e.quizhub-taiminh.pages.dev). Chromium desktop trên web thật xác nhận bộ lọc tên không dấu và khoảng một ngày giữ đúng một trong hai lượt nộp cũ. Tệp Excel chứa đúng lượt đó với tổng điểm 5/10 và điểm từng câu 1 và 0. Khoảng ngày không có bài khóa nút xuất, xóa bộ lọc hiện lại hai lượt và RPC từ chối tài khoản học sinh.
- Đạt lint, 69 kiểm thử Vitest, 24 kiểm thử SQL, 10 ca Playwright desktop soạn đề, build, check:build, db:bundle và git diff --check.

## Xuất Excel bài nộp qua mã đề — 16/12/2026

- Chủ đề thi bấm **Xuất Excel** trong **Bài nộp qua mã đề** để tải tất cả lượt đã nộp, kể cả lượt từ phiên bản cũ. Mỗi phiên bản có một trang tính với tên học sinh, thời gian nộp theo GMT+7, điểm tổng trên 10 và điểm từng câu theo thứ tự của phiên bản đề.
- Áp dụng [migration xuất bài nộp](../supabase/migrations/20261216040000_code_submission_export.sql) trên Supabase hosted và triển khai [bản Cloudflare Pages](https://26ce6557.quizhub-taiminh.pages.dev). Chromium desktop tải và đọc tệp `.xlsx` trên URL chính thức. Tệp chứa đúng tên, giờ nộp, tổng điểm 5/10 và điểm từng câu 1 và 0 của lượt thử đã nộp trước triển khai. RPC từ chối tài khoản học sinh khi gọi trực tiếp.
- Đạt lint, 69 kiểm thử Vitest, 24 kiểm thử SQL, Playwright desktop soạn đề (10) và lớp học (11), build, check:build, db:bundle và git diff --check.

## Thông báo nhận xét bài nộp qua mã đề — 16/12/2026

- Học sinh nhận thông báo khi có nhận xét mới hoặc nhận xét được sửa cho bài nộp qua mã. Chuông mở danh sách, bấm mục nhận xét để mở đúng kết quả của lượt nộp. Mỗi lượt có một thông báo và trạng thái đã đọc lưu trên máy chủ. Thời điểm xuất hiện theo thiết lập xem chi tiết của đề.
- Áp dụng [migration thông báo nhận xét qua mã đề](../supabase/migrations/20261216030000_code_feedback_notifications.sql) và triển khai [bản Cloudflare Pages](https://930b4e8b.quizhub-taiminh.pages.dev). Chromium desktop xác nhận một thông báo cho bài nộp có từ trước, đúng tên đề và lượt nộp, hiện nhận xét với điểm 5/10. Tải lại giữ trạng thái đã đọc. Tài khoản khác không nhận thông báo của học sinh.
- Đạt lint, 69 kiểm thử Vitest, 24 kiểm thử SQL, 11 ca Playwright lớp học desktop, build, check:build và db:bundle.

## Nhận xét bài nộp qua mã đề — 16/12/2026

- Chủ đề thi viết, sửa hoặc xóa nhận xét chung và từng câu trong **Bài nộp qua mã đề**. Học sinh đọc nhận xét trong kết quả của đúng lượt làm theo chính sách công bố chi tiết của phiên bản đề.
- Áp dụng [migration nhận xét qua mã đề](../supabase/migrations/20261216020000_code_feedback.sql) và triển khai [bản Cloudflare Pages](https://bb900839.quizhub-taiminh.pages.dev). Chromium desktop xác nhận lưu và sửa nhận xét cho bài nộp có từ trước migration, hiển thị đúng câu và tổng điểm 5/10, và từ chối tài khoản khác khi mở kết quả của học sinh.
- Đạt lint, 69 kiểm thử Vitest, 24 kiểm thử SQL, 11 ca Playwright lớp học desktop, build, check:build và db:bundle.

## Xem bài nộp qua mã đề — 16/12/2026

- Chủ đề thi mở **Đề của tôi → Bài nộp qua mã đề** để xem tên hiển thị, phiên bản, thời điểm nộp và điểm. Trang chi tiết hiện câu trả lời, đúng sai, bỏ trống và điểm từng câu. Danh sách lấy các lượt đã nộp của học sinh trên phiên bản chia sẻ bằng mã, kể cả phiên bản cũ.
- Áp dụng [migration xem bài nộp qua mã](../supabase/migrations/20261216010000_code_submissions.sql) và triển khai [bản Cloudflare Pages](https://8ae8ae13.quizhub-taiminh.pages.dev). Trên Chromium máy tính, lượt thử nộp trước migration vẫn mở được sau khi đổi mã. Đối chiếu đáp án và điểm 1/1, 0/1, tổng 5/10. Tài khoản học sinh bị từ chối khi mở URL dành cho chủ đề.
- Đạt lint, 69 kiểm thử Vitest, 24 kiểm thử SQL, 11 ca Playwright lớp học desktop, build, check:build và db:bundle.

## Thông báo bài được giao và nhận xét — 16/12/2026

- Chuông trên thanh điều hướng mở [trang Thông báo](https://quizhub-taiminh.pages.dev/notifications) và hiển thị số mục chưa đọc. Mục bài mới mở đúng bài của lớp. Mục nhận xét mở đúng lượt nộp và tuân theo chính sách mở chi tiết. Bấm vào mục sẽ lưu trạng thái đã đọc trên Supabase.
- Áp dụng [migration thông báo](../supabase/migrations/20261216000000_student_notifications.sql) và triển khai [bản Cloudflare Pages](https://d902506a.quizhub-taiminh.pages.dev). Trigger tạo mục từ lần giao bài hoặc nhận xét mới kể từ khi triển khai. Phạm vi xem theo người nhận và RPC đích. Sửa nhận xét dùng cùng một mục và chuyển về chưa đọc.
- Chromium desktop trên URL chính thức xác nhận hai thông báo mở đúng bài và đúng kết quả. Sửa nhận xét giữ một mục, đọc xong tải lại giữ trạng thái. Học sinh khác trong lớp không được giao bài thử và không nhận hai mục. Cả 44 trang đề công khai tải được.
- Đạt lint, 69 kiểm thử Vitest, 23 kiểm thử SQL, Playwright desktop lớp học (11), soạn đề (9), phòng thi (10), production (3), build, check:build và db:bundle.

## Nhận xét trên bài đã nộp — 15/12/2026

- Giáo viên quản lý lớp ghi nhận xét chung và từng câu trong cùng bài nộp. Có thể sửa và xóa nhận xét. Lưu theo revision để phát hiện xung đột khi cùng sửa. Trang kết quả của học sinh lấy nhận xét theo đúng lượt làm và chính sách công bố chi tiết đã ghim.
- Áp dụng [migration nhận xét bài nộp](../supabase/migrations/20261215140000_assignment_feedback.sql) trên Supabase hosted và triển khai [bản Cloudflare Pages](https://b3079373.quizhub-taiminh.pages.dev). Chromium desktop trên URL chính thức xác nhận giáo viên lưu và sửa nhận xét, tải lại vẫn thấy nội dung đã lưu. Học sinh thấy đúng nhận xét chung và từng câu ở kết quả 5/10. Học sinh khác bị từ chối khi mở đường dẫn kết quả. Cả 44 trang đề công khai tải được sau khi bản build mới có hiệu lực.
- Đạt lint, 69 kiểm thử Vitest, 22 kiểm thử SQL, 10 ca Playwright lớp học desktop, build, check:build và db:bundle.

## Xem bài đã nộp từ bảng điểm lớp — 15/12/2026

- Bấm tên học sinh để mở lượt nộp gần nhất. Các lượt khác có liên kết trong danh sách số lượt. Trang chi tiết hiển thị câu trả lời, đúng/sai/bỏ trống, điểm từng câu và điểm tổng.
- Áp dụng [RPC xem bài đã nộp](../supabase/migrations/20261215130000_teacher_submission_review.sql) trên Supabase hosted và triển khai [bản Cloudflare Pages](https://48ccee8e.quizhub-taiminh.pages.dev). RPC kiểm tra giáo viên quản lý, lớp, bài giao và phiên bản đã chốt. Dữ liệu chỉ lấy từ lượt đã nộp, theo điểm lưu trên máy chủ. Chính sách mở lời giải cho học sinh áp dụng riêng.
- Kiểm tra lại bằng Chromium desktop trên URL chính thức sau một lỗi tải tạm thời ngay sau triển khai. Giáo viên mở bài từ tên học sinh và xem được một câu đúng 2/2, một câu sai 0/1 và một câu bỏ trống 0/1, tổng 5/10. Sau khi tải lại, bài vẫn mở đúng. Tài khoản học sinh khác bị từ chối khi mở URL chi tiết. Cả 44 trang đề công khai tải được.
- Đạt lint, 69 kiểm thử Vitest, 21 kiểm thử SQL, 10 ca Playwright lớp học desktop, build, check:build và db:bundle.

## Giao đề vừa xuất bản cho lớp — 15/12/2026

- Tài khoản giáo viên có thể giao bài ngay từ trang vừa xuất bản hoặc trình chỉnh sửa đề. Chọn lớp đang quản lý, hạn nộp và người nhận. Luồng này dùng lại RPC lớp học hiện có và ghim phiên bản đề được chọn. Sau khi giao, trang hiển thị liên kết đến bài và bảng điểm.
- Triển khai [bản Cloudflare Pages](https://e67aa7c1.quizhub-taiminh.pages.dev). Trên Chromium máy tính, giáo viên xuất bản đề riêng tư, giao từ cùng trang cho hai học sinh và mở bảng điểm. Một học sinh nộp được 5/10, học sinh còn lại hiển thị Chưa làm với điểm trống. Bảng điểm ghi Đã nộp và học sinh bị chặn khi mở trực tiếp URL bảng điểm của lớp.
- Đạt lint, Vitest (69), kiểm thử SQL (20), Playwright classroom desktop (9), Playwright authoring desktop (9), build, check:build và git diff --check.

## Soạn và xuất bản trực tiếp trên trang Tạo đề mới — 15/12/2026

- [Trang Tạo đề mới](https://quizhub-taiminh.pages.dev/creator/quizzes/new) cho nhập câu hỏi và đáp án, sửa trước khi lưu, xem trước toàn đề rồi xuất bản cùng trang. Lời giải, điểm và cấu hình bài làm vẫn có thể nhập thêm. Có thể lưu bản nháp để tiếp tục trong trình chỉnh sửa và chọn câu từ ngân hàng.
- Áp dụng [migration tạo đề trực tiếp](../supabase/migrations/20261215120000_quick_quiz_authoring.sql) trên Supabase hosted và triển khai [bản Cloudflare Pages](https://a2f6c833.quizhub-taiminh.pages.dev). RPC dùng các quy tắc soạn đề và xuất bản hiện có. Lưu câu hỏi, đề và phiên bản trong cùng giao dịch. Gửi lại cùng yêu cầu trả về đề đã tạo. Chỉ tài khoản đăng nhập có quyền gọi.
- Trên Chromium máy tính, tác giả nhập hai câu, sửa đáp án, xem trước, xuất bản và lấy mã chia sẻ ngay trên trang tạo đề. Tài khoản học viên riêng nhận mã, nộp đúng một câu và sai một câu, được 5/10 và xem đúng cả hai đáp án. Kiểm tra lại 44 trang đề nghe và nói trên website. Đạt lint, Vitest (69), kiểm thử SQL (20), Playwright authoring (16), Playwright production (9), build, check:build và db:bundle.

## Nghiệm thu trên máy tính với micrô thật — 15/12/2026

- Trên [website QuizHub](https://quizhub-taiminh.pages.dev), Chromium máy tính tải và phát đoạn nghe TOEIC, hiển thị ảnh, lưu đáp án lên máy chủ và khôi phục đáp án sau khi tải lại. Nộp 15/16 câu đúng được 9,38/10. Trang kết quả hiển thị đáp án, bản chép lời và lời giải. Mở lại từ Lịch sử giữ cùng điểm và lời giải.
- IELTS Speaking dùng micrô USB vật lý và MediaRecorder của Chromium. Tài khoản thử lưu 7/7 bản ghi, tải lại trang và phát lại bản lưu có tín hiệu âm thanh. Lưu đủ mở được bài tham khảo và hướng dẫn tự đánh giá. Xóa bản ghi khóa lại phần hướng dẫn.
- Tài khoản tác giả dùng quyền soạn đề mặc định để tạo một câu điền và một câu đúng/sai, chỉ nhập nội dung và đáp án. Xem trước, xuất bản bằng mã. Tài khoản học viên riêng nhập mã, nộp một câu đúng và một câu sai, nhận 5/10 và xem được đáp án đúng của cả hai câu. Đề và ngân hàng QA đã lưu trữ.

## Giao diện trên Cloudflare Pages — 15/12/2026

- Đã triển khai bản build lên [quizhub-taiminh.pages.dev](https://quizhub-taiminh.pages.dev). Kiểm tra HTTPS, CSP, quyền micrô và 44 trang chi tiết bằng Chromium trên URL công khai. [Danh sách 44 đề](AUDIO_LIBRARY.md) trỏ thẳng đến website.
- Dùng tài khoản kiểm thử riêng đăng nhập qua giao diện thật. Phát audio và tải ảnh TOEIC, nộp 15/16 câu đúng và xác nhận kết quả 9,38/10, đáp án, bản chép lời và lời giải. IELTS Speaking phát câu hỏi, thu bằng MediaRecorder với đầu vào micrô thử của Chromium, lưu đủ 7 bản ghi trên Supabase, tải lại trang, phát lại bản đã lưu, mở bài tham khảo và xóa bản ghi.
- Đã cập nhật Site URL và callback HTTPS trong Supabase Auth, giữ callback localhost. Đã kiểm tra đăng nhập bằng mật khẩu trên website. Chưa thử gửi thư xác nhận đăng ký. Lint, 69 kiểm thử Vitest, 19 kiểm thử cơ sở dữ liệu, build và check:build đều đạt.

## Hoàn tất kho đề nghe và nói — 15/12/2026

- Đã nhập 39 đề mới và xác nhận đủ [44 đề công khai](AUDIO_LIBRARY.md) trên Supabase hosted, hai đề cho mỗi chuyên đề. Có 42 đề nghe với 542 câu, đáp án và lời giải có mốc thời gian, cùng hai đề IELTS Speaking với 14 nhiệm vụ thu âm và bài nói tham khảo có hướng dẫn tự đánh giá.
- Áp dụng [migration ảnh câu nghe](../supabase/migrations/20261215110000_listening_photos.sql). Hai đề TOEIC hiển thị ảnh ngay khi làm và khi xem kết quả. API công khai trả đủ hai đề cho từng chuyên đề. Đối chiếu mã SHA-256 trên hosted cho 158 audio và 2 ảnh. Đợt 2A vẫn có 24 đề và đợt 2B có 384 đề, 4.746 câu.
- Chạy 84 lượt nộp qua RPC hosted. Cả 42 lượt đúng hết được 10 điểm và 42 lượt sai hết được 0 điểm. Kiểm tra mở đáp án và lời giải, sau đó hoàn tác các lượt thử. PGlite đối chiếu từng đáp án, lời giải, bản chép lời, thứ tự phương án dạng A–D và quyền lưu, mở và xóa bản ghi theo chủ sở hữu cho cả hai đề nói.
- Chromium giải mã đủ 132 audio mới. Đạt lint, 69 kiểm thử Vitest, 19 bài kiểm thử cơ sở dữ liệu, 20 ca Playwright phòng thi và hai ca kiểm tra ảnh chạy lại trên desktop và mobile, 9 ca Playwright production cục bộ, build, check:build và db:bundle. Giao diện mới đã build cục bộ, chưa triển khai lên máy chủ.

## Thử nghiệm nghe và nói — 15/12/2026

- Đã bổ sung phát audio trong bài nghe, bản chép lời sau khi nộp và màn hình ghi âm IELTS Speaking. Bản ghi lưu riêng theo người học và nhiệm vụ. Bài nói có bài tham khảo và tiêu chí tự đánh giá.
- Áp dụng [migration audio](../supabase/migrations/20261215100000_audio_practice.sql) và xuất bản [5 đề thử](AUDIO_PILOT.md) trên Supabase hosted. Có 54 câu nghe, 7 nhiệm vụ nói, 54 khóa đáp án và lời giải nghe, 7 bài nói tham khảo có hướng dẫn, 26 file audio kịch bản gốc. Phạm vi dừng ở 5 đề thử.
- SQL hosted kiểm tra 8 lượt nộp có điểm đúng và mở đủ lời giải, hoàn tác lượt kiểm tra. API công khai trả đúng 5 đề theo lộ trình. Kiểm tra mã SHA-256 của cả 26 file tải về. PGlite kiểm tra quyền ghi âm riêng và khớp toàn bộ 54 đáp án, lời giải.
- Đạt 19 kiểm thử cơ sở dữ liệu, 69 kiểm thử Vitest, 4 ca Playwright mới cho audio và ghi âm ở desktop và kích thước di động, lint, build, check:build và db:bundle. Giao diện đã build tại workspace.

## Đề mẫu 2B — 15/12/2026

- Đã biên soạn [384 đề với 4.746 câu](SAMPLE_QUIZZES_2B.md) cho 12 môn. Chủ dự án cho phép xuất bản trực tiếp. Tệp nguồn có đáp án lưu riêng ngoài repo.
- Áp dụng [migration kho đề mẫu](../supabase/migrations/20261215090000_sample_library.sql) trên Supabase hosted. Đề mẫu có lộ trình riêng và được ghi nhận bằng mã nội bộ để không chiếm hạn mức soạn đề cá nhân. Bộ lọc đề giáo viên tiếp tục dựa trên chủ đề.
- Đã xuất bản đủ 384 đề của 12 môn trên Supabase hosted. Năm lô cuối chạy thành công qua Supabase CLI. Đối chiếu với nguồn cho khớp 4.746 câu, đáp án và lời giải. Kiểm tra đủ 384 đề bằng API công khai theo chuyên đề và xác nhận 24 mã đề 2A vẫn truy cập được.
- PGlite kiểm tra đủ 384 đề, 4.746 câu và 768 lượt làm bài đúng/sai. Đạt cả 19 kiểm thử cơ sở dữ liệu, lint và db:bundle.

## Đề mẫu 2A — 15/12/2026

- Đã xuất bản [24 đề luyện tập cho 12 môn](SAMPLE_QUIZZES_2A.md) trên Supabase hosted. Chủ dự án cho phép bỏ bước duyệt thủ công riêng đợt này. Dùng tài khoản QuizHub duy nhất đã xác thực và khớp chủ dự án, không cấp vai trò mới. Đề công khai, luyện lại không giới hạn, mở lời giải sau khi nộp.
- Giao dịch đã dùng các hàm tạo ngân hàng, lưu nhóm đọc hiểu, lưu câu hỏi, tạo và lưu bản nháp rồi xuất bản. Kiểm tra nội dung, số lượng và chặn nhập lại. Tệp nguồn riêng nằm ngoài repo, không đưa đáp án vào seed, bundle hoặc frontend. Không đổi schema, RLS hoặc quyền truy cập.
- PGlite chạy với các migration và lộ trình hiện tại. Kiểm tra 350 câu có nội dung riêng, đủ 57 chủ đề, 157 dễ, 160 trung bình, 33 khó. Hai người học kiểm thử nộp đúng toàn bộ và sai toàn bộ trên từng đề. Cả 48 lượt có điểm đúng dự kiến, dữ liệu đang thi không có đáp án và 700 lượt đối chiếu lời giải sau nộp đều khớp. Thử nhập trùng bị từ chối.
- Hosted trả về 12 môn, 24 đề, 350 câu, 350 khóa đáp án, 350 lời giải và 4 ngữ liệu. Dùng khóa công khai đọc danh sách, kiểm tra từng cặp đề theo chuyên đề và 24 trang chi tiết qua RPC. Kiểm tra giao diện local ở 320, 390, 720 và 1.440 px với 24 thẻ, mở trang chi tiết Toán 9, Ngữ văn 9, Tiếng Nhật N5 khi chưa đăng nhập. Không tạo lượt thi giả trên hosted.

## Lộ trình ôn tập cho 12 môn, giai đoạn 1 — 14/12/2026

- Thêm [migration lộ trình](../supabase/migrations/20261214080000_study_paths.sql), [dữ liệu theo môn](../supabase/study_paths.sql) và [quy ước sử dụng](STUDY_PATHS.md). Giữ 36 chủ đề cũ, bổ sung 1.030 chủ đề. Có 125 lộ trình với 418 nhóm chuyên đề theo lộ trình và 1.222 liên kết đến 1.031 chủ đề. Chưa tạo đề mẫu hoặc câu hỏi.
- Đã áp dụng riêng bản nâng cấp được chủ dự án cho phép lên Supabase hosted qua SQL Editor. Trước và sau có 3 lĩnh vực, 12 môn và 0 đề công khai. API công khai sau cập nhật trả 1.066 chủ đề. Đã so sánh tên và thứ tự toàn bộ lộ trình, chuyên đề, chủ đề với tệp nguồn và gọi bộ lọc đề theo một chủ đề mỗi môn. Kiểm tra quyền thành viên và đề có dữ liệu bằng PGlite, không đưa fixture lên hosted.
- Khám phá cho chọn lớp, kỳ thi, học phần, cấp độ, chuyên đề và chủ đề. Bộ lọc lộ trình chỉ lấy đề công khai có câu hỏi liên quan. Các màn hình tra cứu, ngân hàng, tạo đề, nhập Excel và ôn câu sai tải chủ đề theo môn. Phần phân loại thu gọn khi tạo câu hỏi. Các nội dung nghe, nói và tự luận mới ở mức phân loại.
- Đã kiểm tra cả gói cài mới và nâng cấp bằng PGlite. Đạt `db:bundle`, `check:hosted`, `test:db` (18), lint, 69 kiểm thử Vitest, build, `check:build`, Prettier và `git diff --check`. Playwright với HTTP fixtures đạt 34 ca qua `test:e2e` (4), `test:e2e:authoring` (14), `test:e2e:tools` (16). Vite còn cảnh báo kích thước khối Excel được tải khi cần.
- Thử frontend local với hosted ở 7 độ rộng từ 320 đến 1.440 px trên 12 môn, không thấy tràn ngang. Kiểm tra axe riêng phần lộ trình Toán 9 và Nhật N5 ở 360 và 1.440 px, sáng và tối, không phát hiện vi phạm theo các quy tắc WCAG 2.0/2.1 A và AA đã chạy. Chưa triển khai frontend lên máy chủ.

## Thu gọn danh mục còn 12 môn — 14/12/2026

- Theo yêu cầu mới nhất, [seed.sql](../supabase/seed.sql) chỉ giữ Toán học, Vật lý, Hóa học, Sinh học, Ngữ văn, Lịch sử, Địa lý, Triết học và bốn ngoại ngữ Anh, Hàn, Nhật, Trung. Triết học có ba chủ đề gồm Lịch sử triết học, Nhận thức luận và Đạo đức học.
- Đã cập nhật dữ liệu trên cùng dự án Supabase hosted qua SQL Editor trong một giao dịch. Áp seed mới và [tệp chuyển đổi](../supabase/retire-expanded-catalog.sql) để thêm Triết học, ngừng hiển thị 39 môn và 5 lĩnh vực cũ, ghi nhật ký, giữ ID và tham chiếu hiện có. Không xóa dữ liệu, sửa schema, RPC hay RLS. Đối chiếu SQL, API công khai và trang Khám phá cho kết quả 3 lĩnh vực, mỗi nhóm đúng 4 môn và 12 chủ đề. Cập nhật hướng dẫn trong SETUP_SUPABASE.md và supabase/README.md.
- Điều chỉnh CategoryGrid và catalog.css cho ba thẻ trên máy tính và một cột trên điện thoại. Cập nhật LEARNING_ART.md. Kiểm tra frontend local đọc hosted với hai giao diện sáng và tối, tìm không dấu gồm `triet hoc`, không tràn ngang ở 8 độ rộng 320–1440 px. Axe không phát hiện vi phạm các quy tắc WCAG 2.0/2.1 A và AA đã chạy trên vùng khám phá ở 320, 360, 961 và 1440 px.
- PGlite tái hiện chuyển đổi từ danh mục 50 môn và chạy lại hai lần, không trùng nhật ký, kiểm tra khách và thành viên. Cập nhật tests/db/phase1.test.mjs, phase2.test.mjs, exam-fixture.mjs và môn dùng trong fixture integration Phase 2–5. Không chạy bộ integration cũ trên hosted. Đạt `npm run db:bundle`, `npm run test:db` (17), `npm run lint`, `npm test` (69), `npm run test:e2e:authoring` (12), `npm run build`, `npm run check:build`, Prettier và `git diff --check`. Còn cảnh báo dung lượng gói Excel tải khi cần. Không push hoặc deploy frontend.

## Mở rộng danh mục học tập — 14/12/2026

- Cập nhật [seed.sql](../supabase/seed.sql) và [hướng dẫn bổ sung danh mục](SETUP_SUPABASE.md#bổ-sung-danh-mục-trên-project-đã-cài-quizhub). Từ 4 lĩnh vực, 6 môn và 4 chủ đề lên 8 lĩnh vực, 50 môn và 150 chủ đề. Bổ sung kinh tế và kinh doanh, nghệ thuật và thể thao, kỹ năng sống, tổng hợp và tư duy, đồng thời mở rộng bốn lĩnh vực cũ. Giữ các slug đã dùng. Không thêm câu hỏi, đề thi hay tài khoản.
- Chủ dự án đã cho phép cập nhật Supabase hosted đang cấu hình. Đã chạy riêng ba lệnh thêm dữ liệu danh mục trong một giao dịch qua SQL Editor, bỏ qua mục trùng. Không chạy lại bundle khởi tạo, không thay schema, RPC, RLS hay quyền. Kết quả SQL là 8/50/150. Đã đối chiếu cả 208 mục qua API công khai với PGlite theo slug, nhóm cha và các trường hiển thị. Không push hoặc deploy frontend.
- `HomePage` hiển thị tối đa 8 lĩnh vực. `CategoryGrid` và `catalog.css` dùng [minh họa bổ sung](LEARNING_ART.md#fields-morewebp). `ExplorePage` tìm môn có dấu hoặc không dấu, giữ tìm đề riêng. `SubjectOptions` nhóm môn theo lĩnh vực cho `QuizCatalog`, `BanksPage`, `QuizConfigFields` trong `QuizzesPage` và `QuizEditorPage`, `HistoryPage` và `DrillPage`.
- Mở rộng `tests/db/phase1.test.mjs` và `tests/e2e-authoring/catalog.spec.js`. Lần đầu phát hiện slug của kinh tế vi mô và vĩ mô trùng nhau. Đã tách mã và chạy lại đạt 17/17 ca `npm run test:db`. Kiểm tra thêm trên PGlite với seed cũ rồi áp seed mới hai lần, giữ nguyên toàn bộ bản ghi ban đầu và không sinh thêm bản ghi khi chạy lại.
- Đạt `npm run db:bundle`, `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build`, Prettier và 41 ca Playwright với fixtures qua `test:e2e` (4), `test:e2e:authoring` (12), `test:e2e:tools` (16), `test:production` (9). Vẫn có cảnh báo kích thước gói Excel tải khi cần (~932 kB).
- Mở frontend local với danh mục hosted thật, kiểm tra tìm môn và điều hướng ba nhóm ngoại ngữ, tự nhiên, xã hội. Trang khám phá không tràn ngang ở 8 độ rộng từ 320 đến 1440 px trên nền sáng và tối. Quét axe nội dung trang ở 320, 360, 961 và 1440 px trên cả hai nền không phát hiện vi phạm trong các quy tắc WCAG 2.0/2.1 A và AA đã chạy. Chưa thử tạo đề thật trên hosted.

## Bảng điểm lớp — 14/12/2026

- Cập nhật `AssignmentResultsPage`, `GradeSummary`, `GradeChart`, `GradeTable` và `gradebook.css` với [minh họa sổ điểm](LEARNING_ART.md#bảng-điểm-lớp). Dùng chung phần điều hướng và bố cục đầu trang với bài được giao. Hiển thị tiến độ, điểm trung bình, tỷ lệ đạt và phân bố điểm theo dữ liệu máy chủ. Giữ điểm 0, dùng dấu gạch ngang cho dữ liệu chưa có. Biểu đồ và Excel vẫn tải khi cần.
- Chỉ mở bảng điểm khi giáo viên và lớp khớp dữ liệu bài được giao. Khi lọc, `useClassroomQuery` giữ phần tổng quan trong cùng tài khoản và bài tập, ẩn các dòng cũ trong lúc tải. Có đặt lại bộ lọc, mở lượt chi tiết ngay dưới học viên và phân trang theo tổng số do máy chủ trả về. Dùng chung `src/lib/elapsed.js` với `RankingBoard` để hiển thị thời gian. Xuất Excel theo danh sách đã lọc, chặn khi chưa áp dụng tên tìm kiếm, còn lượt chờ chốt hoặc danh sách trả về không đủ.
- Mở rộng `tests/e2e-classroom/classroom.spec.js` cho lượt chi tiết, lọc người đã bị thu hồi bài, đọc lại Excel, chờ chốt, danh sách trống, phân trang và chặn truy vấn sai vai trò hoặc lớp. Lần chạy đầu trên điện thoại, phần “/10” làm thay đổi tên truy cập của ô điểm 0. Đã tách phần hiển thị khỏi giá trị số và chạy lại đạt 18/18. Sáu tình huống với dữ liệu thử ở 19 độ rộng từ 320 đến 1920 px không tràn ngang. Quét axe phần bảng điểm ở năm trạng thái trên nền sáng và tối tại 360 và 1440 px không phát hiện vi phạm trong các quy tắc WCAG 2.0/2.1 A và AA đã chạy.
- Đạt `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build`, Prettier, `git diff --check` và 85 ca Playwright qua `test:e2e` (4), `test:e2e:authoring` (10), `test:e2e:exam` (16), `test:e2e:tools` (16), `test:e2e:classroom` (18), `test:e2e:moderation` (12), `test:production` (9). Còn cảnh báo kích thước gói Excel tải khi cần (~932 kB). Chưa kiểm tra bằng tài khoản thật trên Supabase hosted. Không sửa SQL, chạy migration, push hay deploy.

## Chi tiết lớp học và bài được giao — 14/12/2026

- Cập nhật `ClassPage`, `ClassAssignments`, `ClassroomUI`, `AssignmentForm`, `useClassroom` và `classroom.css`. Trang lớp có [minh họa riêng](LEARNING_ART.md#chi-tiết-lớp-học-và-bài-được-giao), tìm theo tên bài hoặc tên đề và sắp xếp theo hạn nộp. Đọc tối đa hai đợt 50 bài theo hạn mức 100 bài mỗi lớp, hiển thị 12 bài mỗi trang. Giáo viên có thanh tiến độ, điểm trung bình, tìm thành viên, sao chép mã và biểu mẫu giao bài. Danh sách đề của giáo viên chỉ tải khi mở biểu mẫu.
- Trang `AssignmentPage` dùng chung `QuizMetrics` và cách hiển thị lịch với `QuizDetailPage`. Phân biệt hạn nộp trong lớp với giờ đóng chung và chính sách công bố lời giải. Học viên xem lượt còn lại, lịch sử, bắt đầu hoặc tiếp tục theo trạng thái từ máy chủ. Giáo viên mở bảng điểm, thêm người nhận và xác nhận hủy. Giữ nguyên phạm vi lớp, quyền xem xếp hạng và cách tính điểm.
- Mở rộng `tests/e2e-classroom/classroom.spec.js` cho danh sách 51 bài, điểm 0 và chưa có điểm, tìm thành viên, xác nhận lưu trữ, hết lượt và tiếp tục lượt còn hợp lệ sau khi hủy bài. Hai ca ban đầu phát hiện độ tương phản thấp khi mở biểu mẫu sửa lớp. Đã bỏ hiệu ứng mờ và chạy lại đạt 12/12. Kiểm tra thêm trên trình duyệt với clipboard mô phỏng, giao cho người được chọn, đóng hộp thoại và xác nhận hủy bài.
- Dùng HTTP fixtures kiểm tra chín trường hợp, gồm tên dài, ở 19 độ rộng từ 320 đến 1920 px, không phát hiện tràn ngang. Đã kiểm tra 28 ảnh của bảy trạng thái ở 360 và 1440 px trên cả hai giao diện sáng và tối. Quét axe phần nội dung hai trang không phát hiện vi phạm trong các quy tắc WCAG 2.0/2.1 A và AA đã chạy.
- Đạt `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build`, Prettier, `git diff --check` và 79 ca Playwright qua `test:e2e` (4), `test:e2e:authoring` (10), `test:e2e:exam` (16), `test:e2e:tools` (16), `test:e2e:classroom` (12), `test:e2e:moderation` (12) và `test:production` (9). Còn cảnh báo gói Excel tải khi cần (~932 kB). Chưa kiểm tra trên Supabase hosted bằng tài khoản thật. Không sửa SQL, chạy migration, push hay deploy.

## Bảng xếp hạng — 14/12/2026

- Dùng chung `RankingBoard` cho trang `/quiz/:id/leaderboard` và bảng trong `AssignmentPage`. Trang tự luyện có [minh họa huy chương](LEARNING_ART.md#bảng-xếp-hạng), tên đề khi khớp phiên bản, nút quay về chi tiết và làm mới. Bài được giao truyền `p_assignment_id` riêng và không truy vấn chi tiết đề tự luyện.
- Hiển thị bục vinh danh khi có đủ ba hạng đầu, huy hiệu trong bảng, điểm trên thang 10, thời gian làm và thời điểm hoàn thành. Giữ thứ tự từ `get_leaderboard`, không suy đoán danh tính qua tên. Lấy tối đa 25 dòng cho mỗi trang 24 người để biết còn trang sau. Có hướng dẫn cách xếp hạng, liên kết cài đặt hiển thị và thông báo khi bảng trống, chưa bật hoặc chưa công bố.
- Thêm kiểm thử Playwright trong `tests/e2e-tools/leaderboard.spec.js` và `tests/e2e-classroom/classroom.spec.js` cho khách và thành viên lớp trên máy tính, điện thoại. Với HTTP fixtures, kiểm tra sáu trường hợp ở 18 độ rộng từ 320 đến 1920 px, gồm tên dài, không phát hiện tràn ngang. Quét axe phần xếp hạng tự luyện, trong lớp và chờ công bố ở 360 và 1440 px, cả nền sáng và tối, không phát hiện vi phạm trong các quy tắc WCAG 2.0/2.1 A và AA đã chạy.
- Đạt `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build`, Prettier và 73 ca Playwright qua `test:e2e` (4), `test:e2e:authoring` (10), `test:e2e:exam` (16), `test:e2e:tools` (16), `test:e2e:classroom` (6), `test:e2e:moderation` (12) và `test:production` (9). Vẫn có cảnh báo dung lượng gói Excel tải khi cần (~932 kB). Chưa kiểm tra bảng bằng tài khoản thật trên Supabase hosted. Không sửa SQL, chạy migration, push hay deploy.

## Trang chủ khi khôi phục phiên đăng nhập — 14/12/2026

- Tái hiện trên máy tính và điện thoại bằng `tests/e2e-authoring/home-session.spec.js` với phiên lưu sẵn và HTTP fixtures. Trước khi sửa, cả hai ca đều kẹt ở “Đang tải nội dung…” vì `AuthProvider` xóa các truy vấn đang chạy khi nhận phiên.
- Sửa `src/features/auth/AuthProvider.jsx` để chỉ giữ truy vấn danh mục và danh sách đề công khai đang hoạt động khi dọn cache. Vẫn xóa dữ liệu riêng và cache mutation. Mở rộng `tests/unit/auth.test.jsx` để kiểm tra truy vấn chi tiết đề theo tài khoản vẫn bị xóa khi đổi người dùng dù đang có thành phần theo dõi.
- Sau sửa, kiểm thử mới đạt 6/6 lần chạy lặp. Mở trực tiếp trang chủ localhost trong Chrome bằng phiên đăng nhập sẵn có, thấy đủ 4 lĩnh vực và thông báo chưa có đề công khai mà không cần chuyển trang.
- Đạt `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build`, Prettier và 67 ca Playwright qua `test:e2e` (4), `test:e2e:authoring` (10), `test:e2e:exam` (16), `test:e2e:tools` (12), `test:e2e:classroom` (4), `test:e2e:moderation` (12) và `test:production` (9). Còn cảnh báo gói Excel tải khi cần (~932 kB). Không thay đổi SQL, chạy migration, push hay deploy.

## Chi tiết đề thi trước khi vào phòng thi — 14/12/2026

- Cập nhật `QuizDetailPage` tại `/quiz/:id`, `globals.css` và `quiz-detail.css` với [minh họa WebP và prompt](LEARNING_ART.md#chi-tiết-đề-thi). Hiển thị môn, chế độ, phiên bản, tác giả, số câu, thời lượng theo phút và giây, độ khó, điểm đạt, lịch mở đóng và chính sách xem lời giải. Khung hành động dùng trạng thái từ `get_quiz_detail`, cho đăng nhập có đường dẫn trở lại, bắt đầu, tiếp tục hoặc kiểm tra trạng thái. Làm mới dữ liệu khi quay lại trang, không tải nội dung câu hỏi trên trang này.
- Cập nhật `QuizCommunity` và nút yêu thích, chọn sao bằng chuột, cảm ứng hoặc bàn phím, đếm ký tự và xác nhận trước khi xóa đánh giá. Giữ quyền nhận xét, báo cáo và công bố xếp hạng theo dữ liệu máy chủ. Không thay đổi bài được giao trong lớp, RPC, Auth, SQL, RLS hay chấm điểm.
- Thêm 6 ca Playwright vào `tests/e2e-exam/runner.spec.js` cho khách, tiếp tục lượt cũ, trạng thái chặn, kiểm tra lại và đường dẫn lịch sử. Mở rộng `tests/e2e-tools/tools.spec.js` cho số sao, hủy xóa và xác nhận xóa. Hai ca chọn sao ban đầu bị hết thời gian chờ, đã sửa vùng bấm và kiểm tra lại đạt trên máy tính và điện thoại.
- Dùng HTTP fixtures trong Chromium kiểm tra 6 trường hợp ở 17 độ rộng từ 320 đến 1920 px, gồm tên và mô tả dài, không phát hiện tràn ngang. Axe không báo vi phạm trong nhóm WCAG 2.0/2.1 A/AA đã chạy với đề mở, khách và biểu mẫu đánh giá ở 360 và 1440 px, sáng và tối.
- Đạt `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build`, Prettier cho các file frontend đã sửa và 65 ca Playwright qua `test:e2e` (4), `test:e2e:authoring` (8), `test:e2e:exam` (16), `test:e2e:tools` (12), `test:e2e:classroom` (4), `test:e2e:moderation` (12) và `test:production` (9). Còn cảnh báo kích thước gói Excel tải khi cần (~932 kB). Chưa kiểm thử bằng tài khoản thật trên hosted, không chạy migration, push hoặc deploy.

## Giao diện phòng thi và kết quả — 14/12/2026

- Cập nhật `AttemptPage`, `AnswerInput`, thêm `ExamNavigator`, thay kiểu cũ trong `globals.css` bằng `exam.css`. Làm rõ lựa chọn, trạng thái đồng bộ, cảnh báo phút cuối, tiến độ, đánh dấu, nhảy đến câu bỏ trống từ câu cuối, xác nhận kèm số câu cần kiểm tra. Điện thoại có bảng chọn câu dạng ngăn kéo, thời gian và nút nộp bám theo khi cuộn. Giữ nguyên lưu, khôi phục và điều khiển thời hạn trong `ExamController`.
- `ResultPage` có vòng điểm, thời gian và trạng thái do server trả về, lối về lớp hoặc lịch sử, ảnh [result.webp và prompt gốc](LEARNING_ART.md#kết-quả-bài-thi). Khi `review_available` cho phép, người học có thể lọc đúng, sai, bỏ trống, đối chiếu phương án và mở lời giải. Giữ số câu gốc và đoạn đọc chung khi lọc. Không tính lại điểm ở trình duyệt. Không thay đổi RPC, SQL, RLS, migration hoặc cách công bố đáp án.
- Mở rộng `tests/e2e-exam/runner.spec.js` với HTTP fixtures cho điều hướng và xác nhận, lọc câu và đoạn đọc, bài lớp, kết quả hẹn công bố, axe và khôi phục sau mất mạng. Kiểm tra Chromium bổ sung ở 16 độ rộng từ 320 đến 1920 px, gồm nội dung dài, công thức, mã nguồn và điều hướng đề 100 câu, không thấy tràn trang ngang. Axe không phát hiện vi phạm trong nhóm WCAG 2.0/2.1 A/AA đã quét ở 360 và 1440 px, sáng và tối trên hai trang.
- Đạt `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build`, Prettier trên các file đã sửa trong lượt này và 59 ca Playwright qua `test:e2e` (4), `test:e2e:authoring` (8), `test:e2e:exam` (10), `test:e2e:tools` (12), `test:e2e:classroom` (4), `test:e2e:moderation` (12) và `test:production` (9). Vẫn có cảnh báo gói Excel tải khi cần (~932 kB). Chỉ kiểm thử frontend và bản build local, chưa kiểm thử lượt thi thật trên hosted. Không push hoặc deploy.

## Giao diện 10 tab Góc học tập — 13/12/2026

- `WorkspaceLayout`, `StudyUI`, `PublicLayout`, `globals.css` và `workspace.css` chia nhóm menu, giữ dấu chọn Góc học tập, thu gọn trên điện thoại, hỗ trợ theme và giảm chuyển động. Dùng hai ảnh WebP mới cho 10 phần đầu trang, xem [minh họa và prompt gốc](LEARNING_ART.md#góc-học-tập). Đã gỡ kiểu cũ trong `catalog.css`.
- `DashboardPage` và `ScoreChart` hiển thị điểm theo thời gian, môn học, chủ đề, lượt gần đây và gợi ý khi chưa có bài. `ProfilePage` có chọn giao diện và tùy chọn bảng xếp hạng. Đã cập nhật bộ lọc và hành động trong `HistoryPage`, `DrillPage`, thẻ lớp và biểu mẫu ở `ClassesPage`, đề yêu thích và báo cáo trong `PersonalListsPage`, ẩn phân trang thừa ở `QueryState`, tách trạng thái hai danh sách ở `App.jsx`. `CreatorPage`, `BanksPage`, `QuizzesPage` có hướng dẫn tạo đề, quản lý kho và trạng thái xuất bản.
- Thêm 4 ca trong `tests/e2e-tools/workspace.spec.js` kiểm tra điều hướng theo tiêu đề, đổi kỳ thống kê, điểm 0, đổi theme, xóa bộ lọc, trạng thái trống và axe. Dùng HTTP fixtures local. Kiểm tra bổ sung trong Chromium ở 15 độ rộng từ 320 đến 1920 px trên cả 10 tab không phát hiện tràn trang theo chiều ngang. Đã sửa vai trò ARIA của biểu đồ. Quét lại axe trên 10 tab với dữ liệu thử ở 360 px tối và 1440 px sáng không thấy vi phạm theo nhóm WCAG 2.0/2.1 A/AA đã chọn.
- Đạt `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build` và 53 ca Playwright qua `test:e2e` (4), `test:e2e:authoring` (8), `test:e2e:exam` (4), `test:e2e:tools` (12), `test:e2e:classroom` (4), `test:e2e:moderation` (12) và `test:production` (9). Sau sửa ARIA, đã chạy lại lint, unit, build, check:build, tools và production. Còn cảnh báo gói Excel tải theo nhu cầu (~932 kB). Không đổi SQL, Auth, RLS hay chấm điểm, không kiểm thử bằng tài khoản thật, không push hoặc deploy.

## Giao diện học tập xanh dương và trắng — 13/12/2026

- Cập nhật giao diện dùng chung ở `src/styles/globals.css`, `src/styles/catalog.css`, `PublicLayout`, `WorkspaceLayout`, `DashboardPage` và `public/favicon.svg`. Menu thu gọn, trạng thái focus, sáng/tối/theo thiết bị, bố cục đăng nhập, đăng ký và nhập mã. Thêm Be Vietnam Pro qua Fontsource (package.json, lockfile và giấy phép trong public). Ba ảnh WebP được phục vụ cùng ứng dụng, xem [minh họa và prompt gốc](LEARNING_ART.md).
- `HomePage`, `CategoryGrid`, `ExplorePage`, `QuizCatalog` dùng taxonomy hiện có và RPC công khai. Trang chủ hiển thị tối đa 4 lĩnh vực và 3 đề mới nhất. Có liên kết xem tất cả, vào trình tạo đề, tìm theo tiêu đề/mô tả và nhập mã khi chưa có đề. Nét gạch, sao và chuyển động khi trỏ chuột tôn trọng tùy chọn giảm chuyển động. Không thêm hiệu ứng nền cho bài thi.
- Thêm `tests/e2e-authoring/catalog.spec.js` với HTTP fixtures cho danh mục động, điều hướng đến môn, tìm kiếm tiếng Việt, bàn phím, menu di động và giảm chuyển động. Đã sửa độ tương phản tạm thời khi đổi theme (3 ca moderation ban đầu lỗi, chạy lại 12/12 đạt). Kiểm tra bằng Chromium ở 16 độ rộng từ 320 đến 1920 px trên trang chủ, khám phá, nhập mã, đăng nhập, đăng ký không thấy tràn ngang. Axe không báo vi phạm trong nhóm WCAG 2.0/2.1 A/AA đã chạy trên 5 trang này ở 360 px tối và 1440 px sáng.
- Trình duyệt local đọc được 4 lĩnh vực từ hosted và chưa có đề công khai tại thời điểm xem. Không đăng nhập tài khoản thật, không thay Auth, RLS, chấm điểm hay migration. Các kiểm thử có đăng nhập dùng fixtures. Không push hoặc deploy.
- Kết quả cuối đạt với `npm run lint`, `npm test` (69), `npm run build`, `npm run check:build` và 49 ca Playwright qua `npm run test:e2e` (4), `test:e2e:authoring` (8), `test:e2e:exam` (4), `test:e2e:tools` (8), `test:e2e:classroom` (4), `test:e2e:moderation` (12) và `test:production` (9). Còn cảnh báo kích thước gói Excel tải theo nhu cầu (~932 kB). Build và kiểm thử CSP local không xác minh production hosted.

## Hosted sau khi chủ dự án chạy SQL — 13/12/2026

- Chủ dự án báo đã chạy `hosted-bootstrap.sql`. Kiểm tra lại `npm run check:hosted` **exit0**: Auth reachable, Email/public signup enabled, cần xác nhận email; taxonomy đọc được bằng publishable key. Blocker taxonomy404 ghi ở các mục trước đã được gỡ trong phạm vi probe này.
- Probe chỉ đọc không chứng minh cả7 migration hoặc login/profile/RLS đầy đủ đã nghiệm thu. Vẫn cần xác minh URL callback/email delivery, tự đăng ký/xác nhận/đăng nhập bằng user thật, cấp admin đầu tiên có audit và hai-user ownership/attempt smoke. Chưa có account/password thật được kiểm thử trong lượt này.
- Trước commit đã chạy lại lint,69 unit/component,17 SQL/PGlite,build/check:build đạt. Rà soát staged files không thấy credential patterns; env thật/artifacts/backups không được đưa vào Git. Workbook lazy lớn vẫn có warning.

## Tự đăng ký và đăng nhập — 13/12/2026

- Theo yêu cầu, người dùng tự tạo tài khoản tại `/register` (liên kết từ `/login`), không cần admin tạo từng user trong Dashboard. Form tên2–50 ký tự/email/password>=8/xác nhận password, duplicate guard và busy state, lỗi policy/weak-password/rate-limit; xóa password sau request. Frontend gọi `supabase.auth.signUp`, metadata chỉ `full_name`, callback returnTo nội bộ an toàn.
- Nếu Auth trả session, dùng auth event/profile hiện có để vào trang đích; nếu chưa có session, chỉ hiện hướng dẫn kiểm tra email chung, không cấp quyền/khẳng định tài khoản tồn tại. Callback PKCE hiện có hỗ trợ xác nhận email, `/register` bị loại khỏi returnTo để tránh loop. Profile trigger hiện có tạo member/active và bỏ qua metadata role, không cần migration mới.
- Đã kiểm tra read-only hosted: Email enabled, public signup enabled (`disable_signup=false`), email cần xác nhận (`mailer_autoconfirm=false`). `check:hosted` hiện báo cả signup/confirmation policy. Taxonomy vẫn trả404, nên chưa nghiệm thu signup/profile/login thực hoặc email delivery. Không tạo account/email giả trên hosted, không gửi mail hoặc thay policy/SQL remote trong lượt này.
- Cần cài schema/seed trên project được phép trước khi mở cho user đăng ký; đặt Site URL và callback frontend chính xác trong URL Configuration, kiểm tra dịch vụ gửi email/SMTP phù hợp. Không cần tạo user thủ công cho người dùng thông thường. Quên/đổi mật khẩu chưa có trong UI.
- Đã cập nhật plan/README/setup/rules/security/test docs thay chỉ dẫn login-only trước đó. Ghi nhận quản trị viên phải tạo user ở các mục cũ là lịch sử, đã được yêu cầu tự đăng ký thay thế.
- Kết quả: lint,12 file/**69 unit/component**,17 SQL/PGlite,6 Node guard,6 authoring/signup browser (2 cũ +4 signup desktop/mobile),4 foundation browser,9 production CSP browser,build và check:build đều pass. Test signup browser dùng HTTP fixtures cho confirm-required/immediate session/member403, không chứng minh hosted Auth hoặc email thật; SQL Phase1 xác minh metadata role=admin không tự cấp quyền. Warning workbook lazy lớn vẫn còn.

## Đã cấu hình hosted public env — 13/12/2026

- Đã điền Project URL và publishable key do chủ dự án cung cấp vào root `.env.local`, đúng hai biến `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` (dự án Vite, không dùng `NEXT_PUBLIC_`). File quyền600/gitignored; không đưa key vào tài liệu.
- Kiểm tra read-only hosted: Auth settings truy cập thành công, Email provider enabled. Taxonomy Data API trả404/code `PGRST205` cho `public.categories`: bảng chưa có trong schema cache/API, cần cài schema hoặc rà lại migration/exposure nếu đã chạy SQL. Vì vậy `check:hosted` exit1; chưa nghiệm thu password login/profile/RLS/RPC.
- Build với public env hosted và check:build pass, CSP theo đúng hosted origin; workbook lazy lớn vẫn có warning. Chưa áp SQL remote, tạo user, cấp admin hoặc chuyển dữ liệu cũ. Bước tiếp theo: review/cài bundle trên project trống được phép, tạo email user đã xác nhận sau schema và smoke đăng nhập. Khởi động lại Vite để nạp env mới.

## Chuẩn bị chuyển Supabase hosted — 13/12/2026

- Repository hiện dùng hosted/email-password; đã bỏ `supabase/config.jsonc`, Google env template, CLI temp/branch state, `playwright.local.config.js`, local doctor script và Supabase CLI devDependency. Gỡ các npm scripts `check:local`, `test:supabase`, `test:e2e:local`, `test:load`. SDK frontend,7 SQL migration/seed và các bài kiểm thử được giữ.
- Root `.env` Google/backend, `.env.test.local` và `.env.local` cũ cùng config đã sao lưu quyền riêng tư ngoài repo tại `~/Library/Application Support/QuizHub/config-backups/hosted-*`. `.env.local` hiện chỉ có hai biến public trống, quyền600/gitignored. Không hardcode fallback localhost trong frontend. Không uninstall Docker trên máy hoặc xóa container/volume/dữ liệu user/đề/kết quả cũ.
- `npm run db:bundle` tạo `artifacts/hosted-bootstrap.sql` từ7 migration + taxonomy trong một transaction. Guard chỉ chấp nhận project chưa có `public.profiles` và Auth users; không tự connect/apply remote. Đã chạy bundle trên PGlite: schema/seed pass, chạy lần2 bị từ chối đúng guard. Đây không phải bằng chứng tương thích toàn bộ hosted runtime.
- `npm run check:hosted` chỉ đọc Auth settings/taxonomy qua HTTPS/publishable key, không login/tạo user/migrate. Chặn localhost và secret key trước kết nối; diagnostics không log credential. Hiện exit1 đúng trạng thái thiếu Project URL/key, chưa gọi hosted.
- README/setup/contributor/plan/deployment/test docs đã đổi hướng hosted; hướng dẫn Connect/Settings API Keys, SQL Editor, Email provider, user có email xác nhận, admin bootstrap và hai-user smoke. File/link đề mẫu local được đánh dấu lịch sử, chưa chuyển dữ liệu.
- Kiểm tra đạt lượt này: lint,64 unit/component,17 SQL/PGlite,6 Node guard/config tests (thay ca doctor đã bỏ bằng hosted checker rejection/redaction),1 query-plan,4 foundation browser,build/check:build. Bộ test Node lượt đầu lỗi vì còn gọi doctor đã xóa; đã cập nhật test và lượt sau6/6 pass. Workbook lazy lớn vẫn có warning.
- **Blocker tại lượt chuẩn bị:** lúc đó chưa có URL/key. Đã được bổ sung và kiểm tra Auth trong mục cập nhật phía trên; hiện chờ schema/seed, tài khoản và hosted smoke thật. Không đánh dấu chuyển dữ liệu hoặc hosted nghiệm thu hoàn tất.
- Bộ integration/live/load cũ chỉ được giữ để tham khảo/hồi quy và vẫn khóa localhost; không đổi guard hoặc đưa env hosted vào harness tạo/xóa fixture. Các kết quả Google/Docker, lệnh npm đã gỡ và blocker local phía dưới là **lịch sử**, không phải hướng dẫn vận hành hiện tại.

## Email/mật khẩu thay Google — 13/12/2026

- Theo yêu cầu mới, `/login` dùng form email/password và `signInWithPassword`, không còn nút hoặc lời gọi Google OAuth. Email trim, password giữ nguyên; field password xóa sau mỗi lần gửi, khóa form khi pending, lỗi credential/email chưa xác nhận/rate limit có thông báo phù hợp. Session/profile, safe returnTo, cache cleanup và role/status guards giữ nguyên.
- Phạm vi là đăng nhập tài khoản đã tồn tại; quản trị viên tạo user/email/password trong Supabase Dashboard. Chưa triển khai tự đăng ký hoặc quên/đổi mật khẩu. Google user cũ không tự có password; chưa sửa credential của user thật.
- Google trong `supabase/config.jsonc` đã disabled và không tham chiếu credential. Chưa áp thay đổi provider lên stack đang dừng hoặc project hosted; không thu hồi Google Cloud client/credential cũ. Callback cũ giữ để xử lý liên kết lỗi, không phải luồng login chính.
- Profile trigger có sẵn trên `auth.users`, không phụ thuộc Google; không cần migration schema cho email login. Đã cập nhật README, plan override, setup, security, project rules và test plan.
- Đã chạy đạt: lint,12 file/**64 unit/component tests**,4 foundation browser desktop/mobile,9 production CSP/browser cases, build và check:build. Có3 test mới cho SDK password call/whitespace, form pending/error/clear và safe redirect. Workbook lazy lớn vẫn có warning.
- **Kiểm thử backend bị chặn:** đã chạy `test:e2e:local`,6 cases (3 email login mới +3 moderation cũ) đều dừng do `ECONNREFUSED 127.0.0.1:54322`, chưa qua setup DB. Không coi là pass và không tự khởi động Docker trong hướng chuyển hosted. Test login mới tạo fixture riêng, không route mock/session injection; trace tắt. Chưa xác minh email login trên hosted vì chưa có project đích/public env mới.
- Các bằng chứng Google và Docker ngày12/12 dưới đây là lịch sử; kiểm thử Google account thứ2 đã được thay thế bởi yêu cầu email/password. Việc chuyển hosted/gỡ runtime local chưa hoàn tất và chưa chạy migration remote.

## Tiến độ

| Phase | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 0 | Frontend và Supabase local đã kiểm tra | Layout/routing/theme, SDK, CLI và test |
| 1 | JWT/RLS/admin và Google OAuth local pass cho1 tài khoản | OAuth/profile/taxonomy/admin/RLS/audit |
| 2 | Mã và JWT/PostgREST/race local pass | Source CRUD, editor 4 dạng, wizard, snapshots, codes/QR |
| 3 | Engine/runner và race/cutoff Supabase local pass | Migration, SQL grading, autosave/IndexedDB, recovery/conflict và tests |
| 4 | Mã, fixtures và integration Supabase local pass | Excel/generator/dashboard/drill/favorites/reviews/leaderboard/reports/export |
| 5 | Mã, fixtures và JWT/class-lock race local pass | Roster/codes, pinned context/revoke, bảng điểm/biểu đồ/filter/export |
| 6 | Local gates và Google OAuth pass; hosting/production OAuth pending | Scoped staff RPC/UI, persistent cutoffs, CSP/lazy chunks, tests và runbooks |
| 7 | Ngoài phạm vi hiện tại | Chỉ làm khi được yêu cầu riêng |

## Docker và nghiệm thu Supabase local — 12/12/2026

Các kết quả trong mục này và bảng **Kết quả thực tế** thay thế các ghi nhận Docker blocker trước đó. Các mục bổ sung phía dưới giữ lịch sử rà soát, không phải blocker hiện tại.

- Đã cài Docker Desktop 4.102.0 từ DMG chính thức (Homebrew cask rollback vì quyền `/usr/local/bin`), CLI/Engine 29.10.1, user CLI `~/.docker/bin` và PATH trong `~/.zprofile`. Supabase CLI 3.6.0, PostgreSQL 17.12 (`17.12.0.006`), Docker VM 8 GiB/8 CPU. Không dùng remote hoặc nâng gói.
- Stack `quizhub` khởi động từ DB mới: áp đủ 7 migration và seed thành công. `.env.test.local`/`.env.local` quyền 600, gitignored; frontend chỉ có URL/public key. Network `quizhub-local` và Docker Desktop **Network → Port binding behavior → Localhost by default**; đã kiểm tra 10 published bindings chỉ `127.0.0.1`/`::1`, không LAN. Chỉ network option/daemon `ip` chưa đủ với Desktop này, nên phải kiểm tra binding thực tế. Local Auth config cho phép bounded suites/load dùng chung IP.
- `check:local`, config validate và 6 suite `test:supabase` đều pass bằng Auth/JWT/PostgREST thật. Bao gồm admin race, owner isolation, start/save/submit và cutoff sau lock, import receipts, class removal và queued save chờ uncommitted hide của Phase 6. Migration/RPC sản phẩm không cần sửa.
- `test:load`: 20 learner × 40 câu, stagger 75 ms, 20 submitted/20 score10, errors 0. p95 start **22 ms**, save **6 ms**, submit **6 ms**, mỗi RPC 20 samples; pass target <2.000 ms. Đây là phép đo localhost/small sample, không phải production capacity. Báo cáo: `artifacts/load-local.json` (gitignored).
- Kiểm tra hồi quy sau khi có env thật: lint,61 unit/component,6 Node guard,17 PGlite,1 query-plan,43 fixture browser +3 live browser, build/check:build và audit đều pass; `config validate` không lỗi/warning. Workbook lazy/Worker vẫn có cảnh báo kích thước như trước.
- Thêm `test:e2e:local` và `playwright.local.config.js`: **3 pass** desktop/mobile/tablet, dùng JWT thật và backend thật, không route mocks. Learner UI start/autosave → staff hide/resolve/unhide → attempt expired giữ committed score10, không key khi hidden, không resume sau unhide; moderator bị chặn `/admin/users`. Session được nạp chỉ trong test harness sau password Auth; **không chứng minh Google OAuth**. Tắt trace để tránh lưu JWT. Sửa test Explore chưa cấu hình để mock rõ env, không phụ thuộc `.env.local` mới.
- Backup/restore trên stack riêng `quizhub-restore-phase6`, API54421/DB54422, cùng image/migrations, seed tắt. Data-only custom dump application + auth.users/identities, fixture tự tạo; **38 bảng count/checksum khớp, 89 FK không orphan, RLS/grants/triggers khớp, không session/token cũ**, password sign-in mới và owner isolation pass. COPY/restore **96 ms**, dump19.476 bytes; không coi là full RTO hoặc full-project DR. Lần đầu restore bằng `postgres` bị từ chối owner Auth; single transaction rollback, chạy lại bằng local operator `supabase_admin` mới pass. Manifest an toàn: `artifacts/restore-local.json`; dump/manifest riêng quyền 600 ngoài repo tại `~/Library/Application Support/QuizHub/local-backups/2026-12-12T05-13-18-299Z/`. Stack/volume restore đã dọn; giữ stack nguồn chạy, không giữ account fixture.

## Google OAuth local — đã kiểm thử thật ngày 12/12/2026

- Người dùng đã duyệt Google API Services User Data Policy và tạo cấu hình/client. Google Auth Platform trong **My First Project** có thương hiệu và Web Client **QuizHub local**, External/Testing, chỉ1 test user là tài khoản của chủ dự án. Không publish app, không bật Gmail/Drive hoặc gói trả phí.
- Origins `http://localhost:5173` và `http://127.0.0.1:5173`; Google callback `http://127.0.0.1:54321/auth/v1/callback`. Client ID/secret đã lưu trong root `.env` quyền600/gitignored, Google enabled=true qua env backend; không nằm trong `VITE_`, source, docs hoặc bundle. Giữ nonce check; runtime settings đã xác nhận provider Google bật.
- **Browser thật, không mocks/password fixture:** từ `/login?returnTo=%2Fprofile` chọn tài khoản Google đã đăng nhập và consent đúng phạm vi tên/ảnh hồ sơ/email → callback PKCE → `/profile`. URL cuối không code/token, hồ sơ `member/active`; reload giữ phiên; logout trả login và chặn truy cập lại `/profile`; đăng nhập lần2 thành công bằng Google SSO. Member truy cập `/admin/users` nhận `/403`. Giữ phiên đã đăng nhập trên tab QuizHub cho người dùng.
- SQL quan sát xác minh đúng1 `auth.identities.provider='google'`, có profile/member/active, email confirmed và last_sign_in. Không sửa role/thông tin user để làm test pass, không xóa account Google thật. Bằng chứng không chứa token/credential: `artifacts/google-oauth-smoke.json` (quyền600/gitignored).
- Kiểm tra sau khi bật provider: config validate valid, không còn Google env warning; lint,61 unit/component,6 Supabase integration,3 live browser cases và build/check:build đều pass. So sánh secret thật trong bộ nhớ với `.env.local` và built JS/CSS xác nhận không xuất hiện. Các case live browser này vẫn dùng test password JWT cho nghiệp vụ; lần Google smoke phía trên là riêng, bằng account thật.
- Chưa thử tài khoản Google thứ2, chưa kiểm tra flow Google trên mobile/browser khác và chưa có OAuth/HTTPS/CDN trên hosting. Kết quả này là **Google OAuth local pass cho1 tài khoản**, không phải full production verified. Các ghi nhận Google pending trước đó được thay thế trong phạm vi local này.

## Admin đầu tiên và nghiệm thu quản trị local — 12/12/2026

- Đã thực hiện yêu cầu chủ dự án: chọn duy nhất Google identity đã đăng nhập/confirmed, profile active, xác minh chưa có admin active; transaction bootstrap lấy global admin lock và actor access lock trước update. Chuyển `member → admin`, audit `bootstrap_admin` với source `owner_privileged_setup`. Không hardcode email/UUID trong source, không tạo public bootstrap RPC hoặc đổi quyền DB role.
- **Phiên Google thật:** mở `/admin`, `/admin/users`, `/admin/categories`, `/admin/audit`, `/admin/usage`, `/moderation`; bảng user hiển thị bản thân là admin và khóa nút tự đổi role/status. Tạo/sửa/ngừng hoạt động một lĩnh vực QA qua UI; dữ liệu/audit được xác minh bằng SQL, actor đúng Google admin, danh mục inactive không xuất hiện public. Dọn đúng row QA vừa tạo, giữ2 audit taxonomy và1 audit bootstrap của admin thật.
- Thêm `tests/integration/admin.test.mjs`: JWT fixture riêng kiểm tra search users, member/moderator bị từ chối API admin; member → teacher → moderator → member, suspend chặn business RPC với token cũ, reactivate hoạt động lại; self-demote/self-suspend bị chặn. Kiểm tra category/subject/topic create/edit/deactivate, slug duplicate/topic cycle, public filtering, admin taxonomy/audit/usage. Cleanup theo UUID fixture; không đổi hoặc xóa Google admin để giả lập guard.
- **7/7 suite Supabase thật pass** (6 phase +1 admin). Lint,61 unit/component,17 PGlite,3 live browser cases và build/check:build cũng pass. UI Google admin smoke là kiểm tra thủ công qua browser riêng, không cộng vào3 Playwright password fixture cases.
- Sau kiểm thử còn đúng1 active admin là Google user đã chọn, profile `admin/active`; không giữ account/taxonomy fixture. Bằng chứng riêng gitignored/quyền600: `artifacts/bootstrap-admin-local.json`, `artifacts/admin-google-ui-smoke.json`, `artifacts/admin-integration.log`. Giữ phiên Google và dashboard admin cho người dùng. Các ghi nhận member/403 ở mục Google OAuth phía trên là trạng thái **trước** bootstrap.
- Phạm vi: admin app trên Supabase local, không cấp admin trên remote/Google Cloud. Hosting/production và account Google thứ2 vẫn chưa nghiệm thu.

## Phase 3 đã triển khai

- `supabase/migrations/20261211030000_exam_engine.sql`: scopes, attempts, start-request receipts, persisted item/option order, answers/flags và event counts. RLS deny-by-default, không có quyền bảng trực tiếp; helpers private không callable từ client.
- `start_attempt`: kiểm tra active/access/schedule/attempt count phía DB; khóa user/scope, một in_progress/scope, pin version/deadline, shuffle một lần và giữ group liền nhau. Receipt cho cả create/resume để retry request cũ không mở lượt mới sau khi kết thúc. Max attempts đếm xuyên version, kể cả expired. Phase3 ban đầu chưa hỗ trợ assignment; Phase5 bên dưới đã bổ sung.
- Save/submit/finalize khóa chung attempt row; lấy clock_timestamp sau lock. Validate toàn batch, item ownership, option IDs/type/size, duplicate và revision. Save trễ commit finalization bằng business envelope; submit trễ bỏ final changes, chỉ chấm committed answers.
- Grading SQL 4 loại, multiple exact set, fill NFC/whitespace/case giữ dấu, weighted points, round /10 hai chữ số và passing-score theo điểm đã round. Kiểm tra tổng counts/points trước khi chốt. Submit idempotent; không dùng grading JS chính thức.
- Review release đúng policy; score_only/after_close chưa release không trả counts, raw score breakdown, items/key/explanation. Snapshot cũ được dùng khi nguồn hoặc version hiện tại đổi. Archive/code rotation không hủy ongoing hợp lệ; hide/revocation chặn nội dung, audit và chốt từ dữ liệu đã lưu.
- `src/features/exam/`: runner, 4 answer inputs, navigation/flags, đồng hồ server sample + monotonic clock, mobile question dialog, confirm submit và status lưu/offline. Autosave debounce 1 giây, một mutation/tab, flush khi chuyển câu; reconcile response mất và conflict không tự overwrite (kể cả sau reconnect).
- `src/lib/examPending.js`: IndexedDB chỉ lưu pending response/flag theo user/attempt/writer, chờ transaction complete. Reload lấy server trước, hỏi cách xử lý bản nháp; malformed record bị bỏ. Epoch chặn queued write cũ sau logout; clear khi đổi identity/finalize. Hết giờ không gửi pending muộn và thông báo số câu chưa xác nhận đồng bộ.
- Result/history cơ bản và lazy finalize batch 50/user. Detail có remaining/resume thật. Event logging tùy chọn, có throttle, không tự phạt điểm. Không polling API mỗi giây/Realtime.
- Đã thêm SQL/frontend/E2E/live-integration tests, cập nhật README, AGENTS, API, SCHEMA, SECURITY, SETUP_SUPABASE, TEST_PLAN. `fake-indexeddb` chỉ là dev dependency cho test.

## Phase 4 đã triển khai

- Migration thứ năm `20261211040000_tools_analytics_community.sql`: import receipt/favorites/reviews/reports private, RLS deny-by-default, explicit RPC grants; user lock serialize receipt/report retry. SQL validate batch 1–50 và payload, atomic rollback, SHA-256 conflict; random generator exact counts easy/medium/hard, owner/same-subject/topic/revision, không group/duplicate hoặc partial khi thiếu pool.
- `/dashboard`, `/history`, `/review`: own totals/timeline UTC/môn/topic, date/status/subject filters, own history export cap 5.000; wrong snapshots dedupe theo version item, practice feedback riêng không gọi start/submit/ghi điểm. Topic/drill dùng chung release gate; score_only/delayed/hide không lộ breakdown, n<5 accuracy null.
- ExcelJS lazy-load + Worker: template Questions 4 dạng, escaped fill, preview sửa/skip có xác nhận, input 2 MB/500 dòng, ZIP inflated20 MB/500 entries, reject formula/hyperlink/macro/external payloads, timeout10s. Batch payload/UUID freeze sau lần gửi đầu, hiển thị batch done/pending và retry không trùng. Không upload workbook. Reload/reupload là phiên mới, có thể thêm bản sao; đã ghi rõ UI và TOOLS.md.
- Generator trong bước 2: yêu cầu lưu draft trước, confirm replace, báo thiếu từng độ khó, success reload, không auto-publish. Creator results theo ngày/version chỉ aggregate và export `.xlsx`, không danh tính/điểm từng learner; pending expiry không bị tính thành 0. Bảng điểm lớp thuộc Phase 5.
- Favorites, qualified reviews 1–5/500 chars, own reports, public current-version opt-in leaderboard. Best/user theo score/duration/finish/id; exam/after_close trước close gated; không UID/email. Review soft-delete giữ FK và moderation, edit/repost không bypass hidden. Nội dung render text. Moderation actions thuộc Phase 6.
- Dependency ExcelJS/Recharts, overrides khóa các dependency có advisory; các module nặng lazy-loaded. Đã cập nhật README/AGENTS/API/SCHEMA/SECURITY/SETUP/DEPLOYMENT/TEST_PLAN và thêm TOOLS.md, suite SQL/frontend/browser/live integration Phase 4.

## Phase 5 đã triển khai

- Migration thứ sáu `20261211050000_classroom_assignments.sql`: private classes/join codes/members/assignments/assignment_members, RLS deny-by-default và explicit grants. Teacher active owner-only, admin/moderator không tự có quyền teacher. Quota10 retained classes/teacher,50 retained members/class,100 assignments/class; mã CSPRNG chỉ lưu SHA-256, expiry/rotate và committed join throttle30/giờ.
- `/classes`, `/classes/:id`: teacher create/update/archive, roster remove/restore với confirm và audit; learner join, không roster/điểm người khác. Rotation không xóa thành viên; removed không tự join lại. Danh sách bài theo đúng người nhận; teacher có counts/avg đã chốt.
- Assignment pin own published version, snapshot subset/all active members; add recipients/reinstate explicit, lịch/version immutable bằng trigger. Engine `start_attempt` hỗ trợ scope assignment riêng, composite FK assignment/quiz/version/user, request ID bind context, max-attempts không reset. Private assignment không mở khóa free catalog/start. Free detail không resume nhầm bài lớp.
- Class advisory lock trước attempt row trong write/start và teacher membership/finalize, chặn stale authorization. Remove thu hồi assignment membership, revoke/finalize committed answers; restore không revive lượt đã chốt, cần giao lại. Cancel/class archive ngừng new starts, ongoing hợp lệ được hoàn thành tới deadline cũ. Global release vẫn giữ theo version, không lấy deadline lớp để công bố key.
- `/classes/:id/assignments/:assignmentId` và `/results`: own assignment attempts, teacher-only gradebook best/user, teacher lazy finalize<=50, filters/include_removed và attempt details phân trang. Tổng hợp effective recipients, null/0 khác nhau, denominator0 null; không trộn free context. Biểu đồ lazy + dữ liệu văn bản; export `.xlsx` đúng roster/filter, không UID/email, formula-safe. Leaderboard assignment opt-in/pinned/membership/global-close gated.
- Thêm SQL4 scenarios, unit3, browser4 desktop/mobile cases và live JWT/revoke-lock-race suite. Cập nhật README/AGENTS/API/SCHEMA/SECURITY/SETUP/TEST_PLAN/TOOLS/DEPLOYMENT, thêm CLASSROOM.md. Sửa màu biểu đồ dùng token theme có thật, tắt animation khi dữ liệu cập nhật để không chụp/hiển thị chart trống thoáng qua.

## Phase 6 đã triển khai

- Migration thứ bảy `20261212060000_moderation_quality.sql`: staff metrics/queue/report preview, scoped hide/unhide quiz/review, resolve status, moderation-only audit và admin-only usage. Moderator không có full audit/admin/teacher/editor/key quyền rộng; private/unlisted chưa có report không được mở. Reason + optimistic expected status + audit; mutation dùng chung role lock với admin để recheck quyền.
- Persistent quiz/actor cutoff events (private RLS): min event từ sau start, giữ qua repeated hide/unhide, suspend/reactivate và teacher role return. Không hồi sinh attempt cũ; duration và grading chỉ từ committed responses. Metadata không resume blocked attempt. Lazy finalize self/teacher hoặc staff batch<=50; transaction hide không khóa attempt. Không sửa snapshot/finalized score.
- `/moderation`, `/moderation/reports`, `/moderation/content`, `/moderation/audit`; reason/confirm, xử lý report tách hide, literal text/limited reported snapshot. `/admin/usage` có DB size/counts/app limits. User suspension/taxonomy admin hiện có được giữ; profile refresh đổi role/status dọn cache cùng user.
- Quota100 retained versions/quiz, unchanged publish vẫn idempotent. FK/scope report indexes và assignment history sort index; EXPLAIN ANALYZE/PGlite trên4.000 reports dùng reports_queue index, không seq scan. Chưa có latency benchmark Supabase thật.
- Bundle tách React/router/SDK; plain question không tải KaTeX/grammars, rich blocks mới lazy-load renderer. Main ~93 kB/31 kB gzip, runtime ~218 kB, SDK ~219 kB; tổng initial JS không giảm tương ứng với main chunk. Excel ~932 kB lazy/Worker còn warning, không giấu warning. Charts/Excel/math/code không nằm trong initial manifest graph.
- CSP header generator theo exact Supabase origin + preview cùng policy, no unsafe-eval; Zod jitless, chỉ style inline cho renderers. Build reject secret/service-role VITE key; check:build quét credential patterns/manifest/header. Không top-level404/rewrite asset-all; Cloudflare SPA/headers thật còn pending hosting.
- Axe phát hiện muted contrast4.48:1, đã sửa theme token; moderation light/dark + Home có axe/keyboard/3 viewport checks. Root error boundary cho failed lazy route, không hiển thị stack. Production smoke actual bundle dưới CSP: math/code, template/Excel Worker, deep links/OAuth-error recovery và network chunk failure.
- Thêm SQL4 scenarios, unit key/CSP/access cache tests, moderation6/production9 browser cases, query-plan diagnostic, live Phase6 suite và localhost20x40 load harness. Đã cập nhật API/schema/security/setup/test/deployment/contributor docs; thêm MODERATION/OPERATIONS/SEED_PROVENANCE. Fixture backup/restore đã diễn tập trên stack riêng (mục Docker phía trên); retention/data deletion trên dữ liệu thật vẫn chỉ là runbook.

- Bổ sung Phase6: shared actor/quiz locks trước class/attempt, exclusive access locks cho hide/suspend/role change, recheck sau lock. Live Phase6 có learner save chờ uncommitted hide rồi assert committed score không bị late payload sửa; assertion này đã pass trên Supabase local thật trong lượt cài Docker.

## Lịch sử: bổ sung kiểm tra local trước khi cài Docker

- Thống nhất guard localhost cho 6 suite tích hợp và load runner. Đã tái hiện bằng parser `pg` (không kết nối): URL có authority localhost nhưng `?host=example.invalid` đổi đích sang host khác. Guard hiện chặn query/fragment, sai protocol, API userinfo/path và PostgreSQL thiếu user/database trước khi tạo client. Lỗi không chứa URL/password/key.
- Thêm `npm run check:local`: chỉ đọc, kiểm tra CLI container, env, Auth/PostgREST/seed và migration inventory; không start/reset/migrate DB. `test:supabase`/`test:load` tự nạp `.env.test.local`, shell ưu tiên. Preflight không chứng minh service-role/JWT/RLS hoặc race đã đạt.
- Kiểm tra lại 12/12/2026: lint, 58 unit/component, 6 test Node mới, 17 SQL/PGlite, 1 query-plan, build và check:build đều pass. Frontend không đổi; các kết quả browser phía dưới giữ từ lượt Phase 6 trước, không chạy lại trong lượt bổ sung này.
- `check:local` exit1: Docker/Podman không có, thiếu cả 4 biến TEST_*. Sáu suite Supabase và load cũng đã chạy lại, dừng tại preflight; chưa tạo fixture hay có p95/restore result. Blocker/gate thật giữ nguyên.

## Lịch sử: rà soát luồng xác nhận trước khi cài Docker

- Sửa lỗi report confirmation dùng `data.status` mới sau background refetch: giờ đóng băng expected status, trạng thái đích và lý do tại lúc mở hộp. Xung đột tải lại moderation data, đóng hộp và giữ lý do để staff xem/xác nhận lại; không tự gửi lại quyết định. Không thay SQL contract hoặc thêm migration.
- `useModerationAction` chặn request trùng ngay cả trước lần render tiếp theo, giải phóng khóa sau success/error. `ConfirmDialog` hỗ trợ busy, khóa hai nút/Escape khi đang xử lý; thông báo live chỉ ở một vị trí đang hiển thị. Áp dụng cho hai luồng moderation, giữ hành vi mặc định cho feature khác.
- Thêm 3 unit/component tests và 2 browser scenarios × 3 viewports: refetch/conflict/fresh confirmation, pending request, retry lỗi detail và empty queue. Lượt đầu test mới dùng selector label không ổn định với field có giá trị; đã đổi sang role/name và lượt sau cả 12 moderation cases pass, không tăng timeout/retry để che lỗi.
- Docker/Podman vẫn thiếu: đã chạy lại `npx --no-install supabase start`, `check:local`, `test:supabase` và `test:load`; stack không khởi động, 6 suite và load chưa qua preflight. OAuth/hosting/restore vẫn chưa được nghiệm thu. Rà soát này không biến gate Supabase thật thành pass.
- Lượt kiểm tra cuối: lint, 61 unit/component, 6 Node guard tests, 17 SQL/PGlite, 1 query-plan, 43 browser cases (4 foundation + 2 authoring + 4 exam + 8 tools + 4 classroom + 12 moderation + 9 production fixture), build/check:build và audit đều pass. Workbook lazy/Worker vẫn có cảnh báo chunk lớn.

## Kết quả thực tế

| Kiểm tra | Kết quả ngày 12/12/2026 |
| --- | --- |
| `npm run lint` | Pass, không lỗi/warning ESLint |
| `npm test` | Pass: 12 file/61 test; thêm snapshot confirmation/refetch conflict, action duplicate/error unlock và pending dialog; giữ hồi quy renderer/key/CSP/auth và Phase1–5 |
| `npm run test:db` | Pass: 17 kịch bản PostgreSQL nhúng (Phase1:1; Phase2:1; Phase3:4; Phase4:3; Phase5:4; Phase6:4), áp đủ 7 migration/seed từ DB trống |
| SQL Phase 3 | Fixture 2đ single đúng + 3đ multiple thiếu option + 1đ false đúng + 4đ fill đúng = 7/10; count, idempotency, atomic validation, expired commit, schedules, snapshot/version, release/hide và scope isolation đã chạy |
| `npm run test:e2e` | Pass: 4 Chromium desktop/mobile foundation tests |
| `npm run test:e2e:authoring` | Pass: 2 desktop/mobile authoring tests dùng fixture |
| `npm run test:e2e:exam` | Pass: 4 desktop/mobile runner tests; start/save/reload/offline/recovery/submit/result/history, score-only và mobile dialog; dùng HTTP/session fixtures + IndexedDB browser thật |
| `npm run test:e2e:tools` | Pass: 8 desktop/mobile tests với HTTP/session fixtures; browser Worker parse/import retry, dashboard/drill, literal XSS review/report/leaderboard, filters và aggregate workbook export |
| `npm run test:e2e:classroom` | Pass: 4 desktop/mobile tests dùng HTTP/session fixture; create/code/roster/giao/thêm người nhận, learner context, filters/chart và đọc lại gradebook Excel |
| `npm run test:e2e:moderation` | Pass: 12 Chromium desktop1440/tablet768/mobile360 cases; flows/scopes/XSS/native Escape/Enter + axe light/dark; thêm stale confirmation/refetch/conflict, fresh explicit retry, detail error/retry, pending/Escape và empty queue |
| `npm run test:production` | Pass: 9 Chromium cases/3 viewports; isolated build + CSP preview/deep links/OAuth-error, lazy math/code/Excel Worker và aborted route chunk retry; backend fixture/blocked, không real OAuth |
| `npm run test:query-plan` | Pass: 1 EXPLAIN ANALYZE case, synthetic4.000-report PGlite fixture dùng reports_queue index; không benchmark p95 |
| `npm run check:build` | Pass: manifest5 initial chunks, không optional renderers/charts/workbook trong initial graph, CSP và mẫu credential; negative build với synthetic secret key bị từ chối đúng guard, không thay thế manual secret review |
| `npm audit` | Pass: 0 vulnerabilities sau dependency overrides, lockfile đã cập nhật |
| Visual review | Đã xem ảnh moderation và gradebook desktop/mobile, hồi quy drill/runner; sửa radio bị giãn, menu câu mobile; kiểm tra không overflow ngang |
| `npm run build` | Pass; main ~93 kB/31 kB gzip, React ~218/router ~40/SDK ~219 kB; math ~259/code ~53/chart ~395 kB lazy. Workbook ~932 kB/258 kB gzip và Worker ~940 kB vẫn lớn, giữ warning và lazy-load |
| `npm run test:local-config` | Pass: 6 Node tests cho localhost/protocol/PG override, redaction, env file optional và shell precedence |
| `npm run check:local` | Pass: Auth/PostgREST/seed và đủ 7 migration trên localhost; env quyền600 |
| `npx supabase start` | Pass: fresh DB/7 migration/seed, mọi container healthy, port chỉ loopback sau cấu hình Docker Desktop |
| `npm run test:supabase` | Pass:7/7 (6 phase +1 admin), JWT/Auth/PostgREST/race, quản trị role/status/taxonomy/audit thật, không skip |
| Google admin bootstrap/UI | Pass:1 admin active, audit bootstrap; UI dashboard/users/taxonomy/audit/usage/moderation, tự đổi quyền bị khóa và QA cleanup |
| `npm run test:load` | Pass:20×40, 0 errors, consistency20/20, p95 start22/save6/submit6 ms |
| Backup/restore rehearsal | Pass phạm vi fixture:38 bảng/89 FK/protections/Auth smoke, không sessions; không full-project DR hoặc Google OAuth |
| `npm run test:e2e:local` | Pass:3 browser cases/3 viewports với Supabase thật, không HTTP mocks; Google OAuth vẫn manual |
| Hosting smoke | Chưa deploy/kiểm tra Cloudflare headers/routing thật; local CSP preview không thay thế hosting |
| Google OAuth thật | Pass local1 account: Google consent/PKCE/returnTo/profile, reload/logout/relogin, member403; account2/mobile/hosting chưa kiểm tra |

PGlite dùng Auth schema/claim context tối thiểu và SET ROLE. Browser tests dùng fixtures tách khỏi sản phẩm. PGlite/HTTP fixtures tự chúng không chứng minh Supabase runtime; 6 suite integration và live browser bổ sung phía trên đã kiểm chứng các assertions local thật. Google OAuth local đã verified trong phạm vi nêu trên; hosting/production vẫn chưa verified, chưa gọi MVP là production-verified.

## Ngân hàng 4 dạng và đề mẫu: Google thật, 12/12/2026

- Đã tạo bằng UI tài khoản Google hiện tại: bank `ecd4ae03-a318-47d9-9eb9-b0923f4b7e87` và quiz `b64e8dc2-8921-4fed-b99e-79f737982bf7`. Bốn câu JavaScript tự biên soạn: single2đ, multiple3đ, true/false1đ, fill4đ. [Hướng dẫn mở dữ liệu và kết quả](SAMPLE_QUIZ.md).
- Luồng thật đã chạy: tạo bank/câu → tạo và lưu draft → publish version1 → bắt đầu/lưu/nộp bài → xem đáp án/lời giải → lịch sử. Cấu hình exam/public,900 giây,3 lượt, passing5, immediate review, shuffle câu/phương án, leaderboard tắt.
- Lượt `5dbbbf3c-fdd7-4755-b5d0-fd4d8e96c2a7`: **7/10**,3 đúng/1 sai,63 giây; cố ý chọn thiếu ở multiple được0/3, fill có khoảng trắng/chữ hoa được4/4. Lượt `c809c17f-6599-4d84-af84-061ad078b415`: **10/10**,4 đúng,16 giây. Điểm do RPC chấm, không cập nhật điểm/status bằng SQL.
- Reload sau đồng bộ giữ đáp án; thứ tự câu/phương án đổi giữa hai lượt. Lịch sử có cả hai kết quả; reload trang kết quả giữ10/10. Truy vấn chỉ đọc PostgreSQL xác nhận Google identity, mỗi lượt4 answers, submitted, deadline900 giây, cùng version1 và digest snapshot không đổi. Bằng chứng riêng `artifacts/sample-quiz-local.json`, gitignored/quyền600.
- Hồi quy chạy lại trong lượt này: lint,12 file/61 unit tests,7/7 Supabase integration,3/3 live browser desktop/mobile/tablet, build và check:build đều pass. Warning workbook lazy ~932kB vẫn còn. Live browser tự động dùng fixture riêng; không cộng vào hai lượt Google thủ công.
- Giữ nguyên bank/quiz/hai lượt theo yêu cầu; tài khoản còn1 lượt. Không thêm seed/migration, không thay code ứng dụng. Cùng một Google user làm tác giả và learner; chưa chứng minh hai Google account riêng hoặc hosting. **Không có blocker Docker cho luồng đề mẫu này.**

## Đang kiểm thử Google account thứ hai — 12/12/2026

- Đã bắt đầu đổi phiên từ tác giả sang người thi riêng. Phát hiện Google SSO tự chọn lại tài khoản cũ; thêm `prompt=select_account` trong OAuth options để người dùng chọn đúng tài khoản, giữ callback/PKCE hiện có. Browser thật đã hiển thị màn hình chọn tài khoản.
- Hồi quy thay đổi đăng nhập: lint,61 unit/component tests, build và check:build pass; warning workbook lazy lớn vẫn còn.
- **Chưa nghiệm thu account thứ hai:** browser hiện chỉ có phiên Google của tác giả. Chờ chủ dự án tự đăng nhập tài khoản Google khác; không dùng password fixture thay thế. Chưa có lượt thi thứ hai-account hay kết quả phân quyền mới để ghi pass. Docker không phải blocker. Google app đang External/Testing; nếu Google từ chối tài khoản, cần cấu hình test user phù hợp trước khi tiếp tục.
- Lần tiếp tục sau bàn giao gặp callback `bad_oauth_state` / `OAuth state has expired`; QuizHub vẫn chưa có phiên người thi. Đã khởi tạo OAuth mới nhưng Google chooser chỉ hiển thị tài khoản tác giả; SQL chỉ đọc xác nhận vẫn1 Google user trong Auth. Cần hoàn tất đăng nhập tài khoản khác trong luồng mới trước khi kiểm thử, chưa ghi pass cross-account.

## Blocker và nghiệm thu còn lại

1. **Không còn Docker/local-stack blocker.** Migration, 6 suite tích hợp, load20×40, live UI moderation và fixture restore đã chạy đạt. Bằng chứng local không chứng minh mọi cấu hình cloud hoặc mọi ca T01–T45 end-to-end đã nghiệm thu.
2. **Google OAuth local đã pass cho1 tài khoản.** Chưa chạy account thứ2, mobile/browser khác hoặc callback trên URL hosting/production; không coi password fixtures là bằng chứng Google OAuth.
3. **Hosting pending:** chưa deploy; Cloudflare routing/CSP/HTTPS/deep links trên URL được cấp phép chưa xác minh. Local production smoke vẫn dùng backend fixture. Không có deployment mới.
4. Restore chỉ xác minh phạm vi application/Auth fixture; chưa full-project DR, Storage/managed configuration hoặc OAuth sau disaster recovery. Chưa đo production capacity; 20 samples/RPC trên máy local không ngoại suy traffic thực.
5. **Deploy-ready có điều kiện; chưa production verified, chưa đánh dấu mọi P0/P1 đã đạt.** Phase7 vẫn ngoài phạm vi.

Không push, deploy, gửi mail hay apply migration remote. Không tạo điểm/user stats giả trong sản phẩm. Các browser fixtures và synthetic SQL nằm ngoài luồng production.

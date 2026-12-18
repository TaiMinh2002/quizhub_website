# Trạng thái triển khai

Cập nhật: 18/12/2026. Nguồn yêu cầu: [QUIZHUB_PROJECT_PLAN.md](../QUIZHUB_PROJECT_PLAN.md). Chỉ ghi pass cho kiểm thử đã chạy.

[Danh sách tính năng theo mức kiểm thử production và thứ tự ưu tiên](FEATURE_STATUS.md)

## Loại và khôi phục học sinh đang làm bài

- Cục bộ đạt 36 ca SQL/PGlite và 22 ca Playwright lớp học trên desktop và mobile. Ca SQL đối chiếu điểm từ đáp án đã lưu, trạng thái đã chốt, mẫu số bảng điểm khi thu hồi quyền và lượt mới khi được giao lại. Lint, 75 ca Vitest, build và `check:build` đạt.
- Website production và kiểm tra chỉ đọc Supabase truy cập được. Đăng ký tài khoản thử qua biểu mẫu gặp `429 over_email_send_rate_limit` kể cả khi thử lại qua hộp thư tạm riêng. Một tài khoản tạo trong bước chuẩn bị đã được xóa và đối chiếu không còn phiên. Chưa mở được phiên giáo viên và học sinh để thực hiện ca loại và khôi phục trên production.
- Lần thử tiếp theo, cả hai lần đăng nhập bằng tài khoản cung cấp đều trả `invalid_credentials`. Đối chiếu chỉ đọc trên đúng Supabase production xác nhận hai địa chỉ thử chưa có tài khoản tại dự án này. Chưa tạo lớp hoặc lượt làm từ hai tài khoản này.

## Nhập Excel, CSV, sinh đề và nộp bài trên production

- Hai tài khoản thử đăng ký và xác nhận email qua website. Tác giả tạo ngân hàng và tải mẫu Excel từ giao diện. Worker đọc tệp có hai dòng, một dòng lỗi điểm. Sửa lỗi trên bản xem trước rồi nhập hai câu. Bộ đo làm mất phản hồi sau lần ghi đầu tiên. Bấm thử lại trên cùng trang trả biên nhận đã ghi và ngân hàng không có câu trùng.
- Tệp CSV UTF-8 có dấu, dấu phẩy và ngoặc kép trong nội dung nhập được một câu. Giao diện báo lỗi đáp án ở dòng còn lại và khóa nút nhập tới khi xác nhận bỏ qua. PostgreSQL xác nhận hai biên nhận nhập tương ứng 2 và 1 câu. Tài khoản người làm bài không mở được ngân hàng của tác giả.
- Bộ sinh báo thiếu khi yêu cầu hai câu dễ từ ngân hàng chỉ có một câu dễ. Phiên bản và nội dung bản nháp giữ nguyên. Lần sinh một dễ, một vừa và một khó lấy đúng ba câu khác nhau từ ngân hàng. Đã xem trước, xuất bản phiên bản 1 chia sẻ bằng mã và nộp trên Chromium ở kích thước di động. Điểm web, lịch sử và PostgreSQL khớp 7/10 với điểm từng câu 2/2, 0/3 và 5/5.
- Đã lưu trữ ngân hàng và đề thử, thu hồi mã, xóa lượt nộp và tài khoản người làm, khóa tài khoản tác giả và xác nhận không còn phiên thử. Hai hộp thư thử đã được xóa. Không phát hiện lỗi ứng dụng trong các ca chạy. Lint, 22 ca Playwright công cụ, 75 ca Vitest, build và `check:build` đều đạt. [Báo cáo kiểm thử](../artifacts/quizhub-hosted-authoring-tools.json) · [Dịch vụ hộp thư thử Mail.tm](https://mail.tm)

## Phân quyền quản trị và kiểm duyệt trên production

- Trước kiểm thử, production có 0 quản trị viên hoạt động. Chủ dự án cho phép cấp một tài khoản quản trị thử và thu hồi sau nghiệm thu. Qua giao diện, tài khoản thử cấp quyền kiểm duyệt viên và giáo viên, khóa rồi mở khóa học sinh, tạo mục danh mục ẩn và mở trang hạn mức. UI và RPC chặn quản trị viên tự hạ quyền hoặc tự khóa. Phiên học sinh đã đăng nhập bị từ chối thao tác ghi khi tài khoản đang khóa.
- Qua giao diện và RPC, ba vai trò còn lại không có quyền quản lý tài khoản, xem hạn mức hoặc đọc nhật ký quản trị. Giáo viên tạo lớp, nhưng vai trò quản trị viên và kiểm duyệt viên không tự có quyền tạo hoặc xem lớp đó. Giáo viên và học sinh bị chặn khỏi hàng đợi kiểm duyệt. Tài khoản ngoài tác giả không đọc được trình soạn đề. Tài khoản kiểm duyệt xem được báo cáo với phạm vi dữ liệu theo quy định và bị chặn khi thử ẩn một đề riêng tư chưa được báo cáo.
- Học sinh gửi báo cáo đề thử. Kiểm duyệt viên ẩn đề, xử lý báo cáo và khôi phục đề. Trong lúc ẩn, học sinh bị chặn đọc, mở lượt mới và ghi thêm đáp án. Lượt đã mở chốt đúng 6,67/10 từ đáp án đã lưu và không mở lại sau khi khôi phục đề. Người báo cáo thấy đúng lý do xử lý. Tám bản ghi cấp quyền, trạng thái, danh mục và kiểm duyệt khớp người thực hiện, đối tượng và các giá trị trước/sau hoặc lý do khi có. Nhật ký riêng của kiểm duyệt chỉ trả thao tác kiểm duyệt.
- Đã thu hồi quản trị viên tạm, khóa bốn tài khoản thử, xóa phiên đăng nhập và lưu trữ nội dung thử. Nhật ký và sự kiện thu hồi quyền được giữ. Đã kiểm tra production trở về 0 quản trị viên hoạt động. Không phát hiện lỗi ứng dụng trong phạm vi đã thử. [Báo cáo kiểm thử và đối chiếu](../artifacts/quizhub-hosted-permissions-audit.json)

## Đăng ký, xác nhận email và đăng nhập lần đầu trên production

- Chromium mở trang đăng ký trên website chính, gửi biểu mẫu và nhận HTTP 200 từ Supabase Auth. Đã kiểm tra callback HTTPS và PKCE. PostgreSQL ghi nhận tài khoản mới và hồ sơ `member`/`active` trong khi email còn chờ xác nhận.
- Một hộp thư thử nhận được thư xác nhận. Mở liên kết trong cùng phiên Chromium đưa người dùng đến Hồ sơ. Một phiên Chromium mới đăng nhập bằng mật khẩu, tải lại vẫn giữ phiên và bị chặn ở trang quản trị. PostgreSQL ghi nhận email đã xác nhận. Phạm vi giao thư đã thử là một hộp thư. [Báo cáo kiểm thử production](../artifacts/quizhub-hosted-signup.json) · [Dịch vụ hộp thư thử Mail.tm](https://mail.tm)
- Đã xóa hộp thư, tài khoản, hồ sơ và phiên thử. Kiểm tra lại không còn tài khoản thử. `check:hosted` và bốn ca Playwright đăng ký với dữ liệu mô phỏng đạt. Không phát hiện lỗi cần sửa trong luồng đã thử.

## Giao bài và nộp sát hạn trên production

- Trên website chính, giáo viên tạo lớp và giao đề riêng tư đúng phiên bản cho hai trong ba học sinh. Cả hai người nhận mở đúng bài từ thông báo. Học sinh ngoài lớp và thành viên chưa được giao không có thông báo và bị chặn khi mở bài hoặc bắt đầu qua RPC. Học sinh không đọc được bảng điểm giáo viên hoặc kết quả của người khác.
- Trên Chromium mobile, học sinh lưu câu trả lời, tải lại vẫn giữ đáp án, sửa câu cuối rồi nộp 1,13 giây trước hạn theo PostgreSQL. Đáp án cuối đi cùng yêu cầu nộp, bài đạt 10/10 và gửi lại yêu cầu giữ nguyên lượt và điểm. Lượt thử sau hạn được chốt từ các đáp án đã lưu, đạt 6,67/10. PostgreSQL giữ nguyên câu trả lời cũ ở câu được sửa sau hạn.
- Kết quả học sinh, bảng điểm giáo viên, Excel và PostgreSQL khớp. Học sinh chỉ xem được điểm tổng sau hạn của lớp. Đáp án được mở khi đến giờ đóng chung của phiên bản đề, muộn hơn 35 giây trong ca thử. Không ghi nhận lỗi ứng dụng trong phạm vi kiểm tra. Không có bản sửa ứng dụng hoặc triển khai mới.
- Đã xóa lớp, bài giao, hai lượt làm và bốn tài khoản học sinh thử, lưu trữ một đề riêng tư, khóa tài khoản giáo viên thử và xác nhận không còn phiên thử. [Báo cáo kiểm thử production](../artifacts/quizhub-hosted-classroom-deadline.json)

## Live Quiz khi chủ phòng đóng câu hết giờ

- Trước migration, ba đợt 90 người với cấu hình pool mặc định có p95 lần lượt 1,73, 2,17 và 1,36 giây. Thử tăng Data API pool lên 20 cho p95 8,94 giây ở đợt đầu. Đợt hai chỉ xác nhận 21/90, có 12 biên nhận hết cửa sổ chuyển tiếp và 57 yêu cầu hết thời gian ở máy khách. PostgreSQL lưu 23/90 đáp án ở đợt hai và không phát hiện sai điểm trong các đáp án đã lưu. Dừng thử nghiệm và đặt mức 10, là mặc định PostgREST, vì Management API từ chối giá trị `null` ban đầu. Ba đợt đối chứng ở mức 10 có p95 1,91, 2,43 và 1,04 giây, với 270/270 đáp án lưu đúng và khớp bảng điểm.
- Đã thử thay đổi khóa để thao tác đóng câu hết hạn có thể chạy đồng thời với giao dịch ghi đáp án. Đợt đầu sau khi áp trên production có p95 2,41, 5,43 và 1,52 giây, lưu đủ 270 đáp án. Hai đợt tiếp theo có câu lưu lần lượt 89/90 và 1/90 khi các yêu cầu còn lại hết thời gian mà không trả dấu giờ nhận. Các đáp án đã lưu giữ đúng điểm. Đã chốt phòng thử bị gián đoạn, hoàn tác migration thử nghiệm trên production và kiểm tra hàm đóng câu đã trở về phiên bản trước. Bundle cài mới đã bỏ migration thử nghiệm.
- Sau hoàn tác, 90 tài khoản gửi trong 7–11 ms mỗi đợt ở ba phòng. Cloudflare ghi đủ 270 biên nhận trước hạn 495–1.135 ms. Chủ phòng bấm đóng khoảng 125 ms sau hạn và bảng điểm Realtime khớp 90/90 người mỗi đợt. PostgreSQL có 270/270 đáp án với nội dung và điểm đúng. P95 lần lượt là 3,15, 1,36 và 1,10 giây. Ở đợt chậm nhất, p95 từ lúc Cloudflare gọi Data API đến lúc câu lệnh PostgreSQL bắt đầu là 2,62 giây, còn p95 xử lý câu lệnh là 135 ms. Chưa đạt mục tiêu p95 dưới 2 giây ổn định.
- Lint, 75 ca Vitest, 36 ca SQL/PGlite, kiểm tra hosted và bundle 35 migration đều đạt. Đã xóa 24 phòng và 90 tài khoản người chơi thử, lưu trữ 24 đề thử riêng tư, khóa ba tác giả và thu hồi phiên thử. [Báo cáo đo và đối chiếu dữ liệu](../artifacts/quizhub-live90-pool-comparison.json)

## Tối ưu xác nhận đáp án Live Quiz

- Migration `20261216200000_live_quiz_submit_latency.sql` dùng khóa giao dịch chia sẻ theo phòng cho lượt gửi và khóa độc quyền khi chuyển trạng thái. Sau khi nhận xác nhận, trình duyệt cập nhật đáp án đã lưu ngay từ phản hồi. Người chơi nhận mốc chốt điểm qua Realtime và đọc lại qua RPC khi cần. Bản sửa giữ dấu biên nhận đã ký, mốc đóng câu và cửa sổ chuyển tiếp 10 giây. Hai mốc PostgreSQL được trả trong chẩn đoán có mã đối chiếu hợp lệ.
- Đã thử rollback rồi áp migration trên Supabase production. Đã triển khai [bản Cloudflare Pages `0e39a724`](https://0e39a724.quizhub-taiminh.pages.dev) có relay. Website chính phục vụ asset `index-ByjAAWJu.js`. Lint, 75 ca Vitest, 36 ca SQL/PGlite, 4 ca Playwright Live Quiz, 9 ca Playwright kiểm tra bản build, query plan, cấu hình, build, `check:build` và bundle 35 migration đạt.
- Chạy bốn lượt độc lập với cùng 90 tài khoản trong ba phòng, mỗi phòng 30 người và mỗi lượt hai câu. Hai lượt đối chứng mô phỏng truy vấn đọc phòng do trình duyệt cũ tạo ra sau xác nhận và lúc chốt. P95 gửi sớm là 4,49–5,51 giây trước triển khai và 1,66–1,80 giây sau triển khai. P95 gửi sát hạn là 1,48–1,62 giây ở hai lượt đối chứng và 1,54–3,35 giây ở hai lượt sau triển khai, so với 5,62 giây ở lần đo trước đó. Kết quả sát hạn còn dao động. Trong hai lượt sau triển khai, p95 từ lúc Cloudflare gọi Supabase tới lúc câu lệnh PostgreSQL bắt đầu là 1,09–2,87 giây, còn p95 xử lý câu lệnh là 86–870 ms ở câu sát hạn.
- Hai lượt sau triển khai ghi nhận 180/180 đáp án sát hạn đến Cloudflare trước hạn 318–536 ms và đều được nhận dù chủ phòng đóng câu ngay khi hết giờ. Bảng xếp hạng Realtime khớp 90/90 người ở mỗi câu. PostgreSQL đối chiếu đủ 360/360 đáp án của bản mới và 360/360 của bản đối chứng, không có điểm sai. Đã dọn 12 phòng và 90 tài khoản người chơi, lưu trữ 12 đề thử riêng tư, khóa ba tài khoản tác giả và thu hồi phiên. [Báo cáo so sánh](../artifacts/quizhub-live90-latency-comparison.json)

## Sửa và nghiệm thu Live Quiz khi đóng câu sát giờ

- Migration `20261216190000_live_quiz_round_settlement.sql` ghi mốc ngừng nhận là thời điểm sớm hơn giữa hạn của câu và lúc chủ phòng đóng câu trên máy chủ. Biên nhận trước mốc này vẫn được xử lý trong cửa sổ chuyển tiếp 10 giây hiện có. Nếu còn người chưa có đáp án, hoãn công bố điểm và khóa chuyển câu cho tới khi chốt. Nếu đã đủ đáp án, bảng xếp hạng được phát ngay. Việc chốt và ghi đáp án dùng khóa trên cùng phòng để bảng xếp hạng đọc đủ điểm đã lưu.
- Cục bộ đạt lint, 75 ca Vitest, 36 ca SQL/PGlite, 4 ca Playwright Live Quiz desktop/mobile, 9 ca Playwright kiểm tra bản build, kiểm tra query plan và cấu hình, build, `check:build` và bundle 34 migration. Ca SQL xác nhận biên nhận đúng hạn vẫn được lưu sau khi đóng câu, còn biên nhận từ mốc đóng trở đi bị từ chối. Ca trình duyệt xác nhận tự hiện bảng điểm khi không nhận được Broadcast.
- Đã chạy thử migration bằng rollback trên Supabase hosted rồi áp dụng và kiểm tra lại sau commit. Đã triển khai bản build có bật relay lên [Cloudflare Pages `b9425c97`](https://b9425c97.quizhub-taiminh.pages.dev). Tên miền chính trả cùng asset `index-NpfIcFvp.js`.
- Kiểm thử trên website chính với ba phòng × 30 người gửi trong 9–10 ms mỗi đợt. Đợt sát hạn ghi nhận 90/90 biên nhận trước hạn 263–498 ms. Cả ba phòng vào trạng thái chốt điểm khi chủ phòng đóng câu và cuối cùng nhận đủ 90/90. PostgreSQL có 180/180 đáp án cho hai đợt, mỗi phòng đủ 30 mỗi câu. Điểm của 90/90 người khớp với bảng xếp hạng Realtime ở cả hai đợt. Trình duyệt chủ phòng cũng hiển thị trạng thái chốt và kết quả cuối. P95 xác nhận ở đợt sát hạn là 5,62 giây. [Báo cáo kiểm thử 90 người](../artifacts/quizhub-live90-settlement-700.json)
- Đã dọn ba phòng và 90 tài khoản người chơi thử, lưu trữ ba đề riêng tư, khóa ba tài khoản tác giả và xác nhận không còn phiên thử.

## Kiểm tra Live Quiz và giao bài trên production

- Kiểm tra trên [website chính](https://quizhub-taiminh.pages.dev), cùng asset với bản `ab840619`, bằng tài khoản, phòng và lớp thử riêng. Một phòng đầy 30 người nhận 30/30 đáp án ở cả hai đợt gửi dồn, p95 xác nhận 0,61–1,76 giây. 8/8 đáp án Cloudflare nhận 117–124 ms trước hạn được lưu và 2/2 đáp án sau hạn bị từ chối. Gửi lại cùng đáp án không cộng thêm điểm. Người thứ 31 và tài khoản ngoài phòng bị chặn đúng phạm vi. [Báo cáo một phòng](../artifacts/quizhub-hosted-live-recheck.json)
- Ba phòng × 30 người, chừa một suất phòng trên production. Khi chủ phòng chờ xác nhận rồi mới đóng câu, cả hai đợt đều nhận 90/90 đáp án, điểm khớp cho 90/90 người. P95 xác nhận 2,19 giây ở đợt gửi sớm và 4,34 giây ở đợt sát hạn. Ở đợt thứ hai, 81/90 yêu cầu mất hơn 2 giây, p95 đoạn Cloudflare chờ Supabase là 3,89 giây. Đợt gửi cực sát hạn có 89 lượt đến Cloudflare sau hạn và bị từ chối. Lần chuẩn bị đăng nhập dồn từ cùng một IP gặp HTTP 429 ở Supabase Auth, sau đó chuẩn bị đủ phiên bằng cách giãn các lượt đăng nhập trước khi đo gửi đáp án. [Báo cáo ba phòng](../artifacts/quizhub-hosted-live90-recheck.json)
- **Lỗi đóng câu sát giờ trên bản trước khi sửa.** Đợt đối chứng ba phòng × 30 người có 90/90 đáp án đến Cloudflare trước hạn 312–534 ms, nhưng chỉ 80 được nhận. Cả 10 lượt bị trả `LIVE_ROUND_CLOSED` đều có dấu biên nhận trước hạn 312–333 ms. PostgreSQL có 29, 22 và 29 bản ghi ở ba phòng, thiếu đúng 10 lượt này, trong đó 8 đáp án đúng. Bảng xếp hạng phản ánh dữ liệu đã lưu. RPC xét trạng thái câu tại lúc xử lý, nên lệnh đóng có thể khiến đáp án đang chờ bị từ chối dù Cloudflare đã nhận đúng giờ. [Báo cáo đối chiếu](../artifacts/quizhub-hosted-live90-close-recheck.json)
- Giáo viên tạo lớp, hai học sinh tham gia bằng mã. Giao riêng cho một học sinh thành công. Học sinh còn lại không nhận thông báo và không mở được bài cho tới khi được bổ sung. Học sinh nhận đúng liên kết, làm trên Chromium mobile, lưu, tải lại rồi nộp 6,67/10. Kết quả web, PostgreSQL, bảng điểm và Excel khớp. Excel để trống điểm người chưa làm. Học sinh không mở được bảng điểm giáo viên. Nhận xét mở đúng lượt nộp. Giao từ trang soạn đề cũng đạt, gồm phiên bản đã chọn và chặn mở lượt trước giờ mở hoặc sau hạn nộp. [Báo cáo lớp học](../artifacts/quizhub-hosted-classroom-recheck.json)
- **Thông báo đến chậm trên trang đang mở.** Đo 43,9 giây từ khi giao bài thành công tới khi thấy thông báo mới mà không tải lại. Trang kiểm tra lại dữ liệu mỗi 45 giây hoặc khi lấy lại tiêu điểm. Tải lại sau khi bấm thông báo vẫn giữ trạng thái đã đọc.
- Đã dọn bảy phòng, một lớp, hai bài giao, một lượt làm và 90 tài khoản người học thử. Đã lưu trữ tám đề riêng tư, khóa ba tài khoản tác giả và thu hồi toàn bộ phiên thử. Không thay đổi mã ứng dụng, migration, cấu hình hoặc bản triển khai.

## Rà soát khả năng sử dụng trên bản đang chạy

- Chromium ở độ rộng 360 px đã mở Trang chủ, Khám phá, chi tiết đề, Nhập mã và Demo trên [website chính](https://quizhub-taiminh.pages.dev). Nộp và làm lại demo thành công. Tìm `Nghe hiểu` và `Nghe hieu` trả cùng 24 đề ở trang đầu. Live Quiz, Lớp học và Quản trị chuyển khách đến trang đăng nhập.
- Mã hiện tại đạt lint, 75 ca Vitest, 35 ca SQL/PGlite, build và `check:build`. Playwright cục bộ dùng dữ liệu mô phỏng cho 20 ca thi thường và 22 ca lớp học trên desktop và mobile, tất cả đều đạt. Build vẫn cảnh báo gói Excel tải theo nhu cầu có kích thước khoảng 932 kB trước gzip.
- `check:hosted` đọc được danh mục và xác nhận Supabase cho đăng ký bằng email với xác nhận email bắt buộc. Lượt rà soát này chỉ kiểm tra website ở chế độ khách và cấu hình công khai. Kết quả với tài khoản thật và các mốc tải đã đo nằm ở những mục bên dưới.

## Phát hành bản sửa giữ bản nháp khi hết phiên — 18/12/2026

- Commit `77fc2b4` đã push lên Git `dev` và triển khai production Cloudflare Pages `ab840619` bằng build có bật relay Live Quiz. Tên miền chính trả đúng asset của build. Git `main` giữ nguyên tại `a399a0e`. Không cần migration Supabase. [Website thật](https://quizhub-taiminh.pages.dev)
- Tái hiện phiên hết hạn bằng lỗi làm mới token trên production mới. Hai đáp án vẫn ở IndexedDB. Đăng nhập lại đúng tài khoản khôi phục đủ hai đáp án, nộp đúng 7,50/10. Tài khoản khác không mở được lượt thi. Đã dọn dữ liệu thử. Lint, 75 ca Vitest, build và `check:build` đạt khi phát hành. [Báo cáo kiểm tra](../artifacts/quizhub-exam-session-expiry-release-smoke.json)

## Sáu ca bổ sung cho thi thường trên production — 18/12/2026

- **Hết phiên khi có bản nháp:** Trên production `74dda12`, thu hồi token làm mới của tài khoản thử để tạo lỗi `refresh_token_not_found` khi nối mạng. Hai đáp án đang nằm trong IndexedDB bị xóa. Đăng nhập lại chỉ thấy đáp án đã lưu trên Supabase. Tài khoản khác không truy cập được lượt thi. Đã sửa trên `dev` để giữ bản nháp khi phiên hết hạn, vẫn xóa khi chủ động đăng xuất hoặc khi đổi tài khoản. Chạy bản cục bộ với Supabase thật, đăng nhập lại đúng tài khoản, khôi phục cả hai đáp án và nộp được 7,50/10. Bản sửa chưa deploy.
- **Bắt đầu đồng thời:** Hai yêu cầu mở đề giới hạn một lượt trả cùng ID, cả với hai tab cùng phiên và hai phiên đăng nhập độc lập. Supabase có một lượt duy nhất, chấm đúng 5,00/10 khi nộp và từ chối mở lượt mới sau đó.
- **Thi trên thiết bị di động:** Production đạt ca mất mạng, nối lại và nộp 7,50/10 trên WebKit mô phỏng iPhone và Chromium mô phỏng Android. Không có điện thoại vật lý khả dụng để kiểm tra khóa màn hình, chuyển ứng dụng hoặc đổi Wi‑Fi sang 4G.
- **Chấm sáu dạng câu:** Giao diện production lưu và chấm đúng chọn một, chọn nhiều, đúng/sai, điền đáp án, sắp xếp và ghép cặp. Điểm theo thứ tự là 2, 0, 1, 1, 2, 2. Kết quả và lịch sử khớp 8,00/10 với PostgreSQL.
- **Mở thẳng Lịch sử sau hạn:** Đóng tab làm bài trước hạn thật. Mở Lịch sử sau hạn tự chốt đúng một lượt `expired` với 5,00/10, không cần mở lại trang bài thi hoặc gửi yêu cầu nộp.
- **Tải thi thường trên production:** 30 tài khoản thử gửi theo đợt mở bài, lưu và nộp. P95 mở và tải bài 1,424 giây, lưu 433 ms, nộp 481 ms. Lưu đủ 90 đáp án, đúng 30 lượt, không lỗi RPC hay sai điểm. Đây là mức tải đã đo của một lượt thử.
- Đã dọn lượt thi, thu hồi mã, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Kiểm tra cục bộ đạt lint, 75 ca Vitest, 20 ca Playwright thi thường, build và `check:build`. Không push, áp migration hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-followup-production.json)

## Mất phản hồi lưu bản nháp, nối lại sau hạn trên production — 18/12/2026

- Trên production `74dda12`, xác nhận khôi phục hai đáp án trong đề thi 60 giây. Supabase lưu cả hai trước hạn 4.650 ms. Chromium bị ngắt mạng và bỏ hẳn phản hồi thành công. Giao diện báo chưa đồng bộ rồi báo hết giờ khi mất mạng. PostgreSQL xác nhận cả hai đáp án đã được ghi trước hạn.
- Khi nối mạng lại sau hạn, RPC đọc lượt thi tự chốt `expired`. Trình duyệt mở kết quả mà không gửi yêu cầu lưu hoặc nộp lại. Hai đáp án giữ nguyên, đúng một lượt thi. Kết quả, lịch sử và PostgreSQL khớp 7,50/10 với hai câu đúng, một câu bỏ trống. Bản nháp được dọn.
- Đã dọn lượt thi và thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi cần sửa. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-confirm-lost-ack-production-smoke.json)

## Supabase lưu bản nháp khôi phục trước hạn nhưng trình duyệt nhận phản hồi sau hạn — 18/12/2026

- Trên production `74dda12`, dùng đề thi 60 giây. Xác nhận khôi phục hai đáp án. Yêu cầu thật tới Supabase và trả xác nhận đã lưu cả hai đáp án trước hạn 4.507 ms. Chromium giữ phản hồi thành công đến sau hạn. Truy vấn PostgreSQL xác nhận cả hai đáp án đã được lưu trước hạn và vẫn giữ nguyên khi trình duyệt chưa nhận phản hồi.
- Sau khi nhận phản hồi, trình duyệt tự yêu cầu chốt với revision vừa lưu và danh sách thay đổi rỗng. Supabase chốt đúng một lượt `expired`, tính đủ hai đáp án đã ghi trước hạn. Trang kết quả, lịch sử và PostgreSQL đều khớp 7,50/10 với hai câu đúng, một câu bỏ trống. Bản nháp được dọn.
- Đã dọn lượt thi thử và thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi cần sửa. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-confirm-late-ack-production-smoke.json)

## Xác nhận khôi phục trước hạn nhưng yêu cầu tới máy chủ sau hạn — 18/12/2026

- Trên production `74dda12`, dùng đề thi 60 giây có một đáp án đúng đã lưu và hai thay đổi trong bản nháp. Bấm xác nhận trước hạn. Chromium giữ riêng yêu cầu `get_attempt` ở lượt đầu và `save_attempt_answers` ở lượt hai. Khi yêu cầu bị giữ, còn lần lượt 2.784 ms và 2.250 ms theo đồng hồ Supabase. Chỉ chuyển tiếp sau khi PostgreSQL xác nhận đã qua hạn và bài vẫn chưa chốt.
- `get_attempt` tới muộn tự chốt bài trước khi web gửi yêu cầu lưu bản nháp. `save_attempt_answers` tới muộn mang đủ hai thay đổi nhưng trả `ATTEMPT_EXPIRED` và chốt theo dữ liệu đã lưu trước hạn. Cả hai lượt giữ nguyên đáp án, hiển thị 5,00/10 với một câu đúng và hai câu bỏ trống. Kết quả, lịch sử và PostgreSQL khớp. Không phát sinh yêu cầu nộp thêm.
- Đã dọn hai lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-confirm-slow-production-smoke.json)

## Xác nhận khôi phục bản nháp sau hạn trên production — 18/12/2026

- Trên production `74dda12`, mở lại bài thi 60 giây có hai thay đổi còn trong bản nháp, sau khi Supabase đã lưu một đáp án đúng khác với bản nháp. Mở hộp xác nhận khôi phục khi còn khoảng 15 giây. Tạm dừng bộ đếm trong Chromium để mô phỏng giao diện chưa cập nhật khi qua hạn. Đợi Supabase xác nhận đã qua hạn thật rồi bấm xác nhận. RPC đọc lượt thi trả `expired`, không phát sinh yêu cầu ghi đáp án hoặc nộp bài.
- Lượt đối chứng dùng bộ đếm trình duyệt bình thường. Khi hết giờ, hộp khôi phục đóng và web tự nộp với danh sách thay đổi rỗng. Cả hai lượt chỉ tính đáp án đã lưu trước hạn, chốt một bài với 5,00/10, một câu đúng và hai câu bỏ trống. Kết quả, lịch sử và PostgreSQL khớp. Bản nháp được dọn.
- Đã dọn các lượt thi và thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi trong hai kịch bản. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-confirm-after-expiry-production-smoke.json)

## Mở lại bản nháp offline sau hạn khi tab khác đã lưu nhưng chưa nộp — 17/12/2026

- Trên production `74dda12`, dùng đề thi 60 giây. Đóng tab offline còn hai đáp án nháp trong IndexedDB. Tab còn kết nối lưu đáp án đúng khác bản nháp và đóng khi còn giờ để không tự nộp. Sau khi hết hạn và trước khi mở lại, PostgreSQL vẫn ghi trạng thái đang làm và giữ đáp án đã lưu. Hai đáp án nháp vẫn tồn tại cục bộ.
- Mở lại URL lượt thi sau hạn. RPC đọc lượt thi tự chốt trạng thái `expired`. Web mở thẳng kết quả, không hiện nút khôi phục hay xử lý xung đột và không gửi yêu cầu lưu hoặc nộp. Bản nháp cục bộ được dọn. Supabase, trang kết quả và lịch sử khớp 5,00/10 với một câu đúng và hai câu bỏ trống. Đáp án đã lưu giữ nguyên, đúng một lượt thi.
- Đã dọn lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi cần sửa. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-restore-after-expiry-production-smoke.json)

## Mở lại bản nháp offline sau khi tab khác đã lưu đáp án mới — 17/12/2026

- Trên production `74dda12`, đóng tab offline có hai đáp án nháp, sau đó dùng tab còn mạng lưu đáp án khác cho câu đã sửa trong bản nháp. Cả hai lượt thử đều mở lại trước hạn và ở trạng thái đang làm. Màn hình **Khôi phục bản nháp** cảnh báo rằng giữ bản trên máy có thể thay thế đáp án đã lưu ở tab khác. Web hiển thị bản mới trên Supabase và khóa nộp trong khi chờ lựa chọn.
- Mở lại, mở hộp xác nhận và bấm **Hủy** đều không gửi yêu cầu ghi. Xác nhận **Dùng bản đã lưu trên server** giữ đáp án mới và bỏ bản nháp. Xác nhận **Giữ thay đổi trên máy** mới gửi hai đáp án nháp theo revision hiện tại. Đối chiếu PostgreSQL và tải lại xác nhận đúng đáp án của từng lựa chọn. Hai bài vẫn ở trạng thái đang làm.
- Đã dọn hai lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi, không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-restore-conflict-production-smoke.json)

## Khôi phục lượt thi sau khi đóng tab offline và mở lại trước hạn — 17/12/2026

- Trên production `74dda12`, đóng tab đang mất mạng với hai đáp án trong IndexedDB. Tab còn kết nối để bài ở trạng thái đang làm. Mở lại trước hạn thì web hiện **Khôi phục bản nháp** và khóa nộp trong khi chờ lựa chọn. Supabase giữ nguyên bản đã lưu và tab mới chưa gửi yêu cầu ghi.
- Chọn **Giữ thay đổi trên máy** và xác nhận. Hai đáp án tự đồng bộ, còn nguyên sau tải lại. Nộp được 7,50/10 với hai câu đúng và một câu bỏ trống, khớp trang kết quả, lịch sử và Supabase. Hai kịch bản cùng phiên Chromium và tách phiên đều ghi đúng một lượt thi.
- Đã dọn lượt thi và thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi cần sửa. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-restore-before-submit-production-smoke.json)

## Mở lại lượt thi sau khi đóng tab offline và tab kia đã nộp — 17/12/2026

- Trên production `74dda12`, đóng tab đang mất mạng sau khi xác nhận hai thay đổi đã lưu vào IndexedDB và chưa tới Supabase. Tab còn kết nối nộp và nhận 5,00/10. Kiểm thử cả hai tab dùng chung phiên Chromium và hai phiên tách riêng. Ở phiên tách riêng, bản nháp vẫn còn sau khi tab kia đã nộp.
- Mở lại URL lượt thi khi đã có mạng. Web mở thẳng kết quả **Đã nộp** và dọn bản nháp. Theo dõi giao diện không thấy tùy chọn khôi phục hoặc xử lý xung đột. Tab mở lại không gửi yêu cầu lưu hay nộp bài. Kết quả, lịch sử và Supabase giữ nguyên đáp án, điểm 5,00/10, revision và thời điểm nộp. Mỗi kịch bản có đúng một lượt thi.
- Đã dọn các lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi trong hai kịch bản. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-reopen-after-submit-production-smoke.json)

## Thi thường nối mạng lại sau khi tab kia đã nộp trên production — 17/12/2026

- Trên production `74dda12`, kiểm tra hai tab cùng phiên trình duyệt và hai phiên trình duyệt tách riêng dùng cùng tài khoản. Một tab mất mạng, sửa một câu và điền thêm một câu. Hai thay đổi có trong bộ nhớ lưu trữ của trình duyệt nhưng chưa tới PostgreSQL. Tab còn kết nối lưu câu 1 đúng, nộp bài và nhận 5,00/10.
- Khi nối mạng lại, tab offline tự mở kết quả **Đã nộp** và dọn bản nháp cục bộ. Không phát sinh yêu cầu lưu đáp án hoặc nộp lại từ tab đó. Supabase, kết quả và lịch sử ghi đúng một lượt, giữ nguyên đáp án, điểm 5,00/10, revision và thời điểm nộp.
- Đã dọn các lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi trong kịch bản đã thử. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-offline-other-submit-production-smoke.json)

## Thi thường sửa hoặc nộp từ tab cũ sau khi bài đã chốt trên production — 17/12/2026

- Trên build production `74dda12`, mở cùng lượt thi ở hai tab Chromium. Tab đầu lưu đáp án `8` và nộp được 5,00/10. Tab còn lại vẫn ở trang làm bài với đáp án `7`, sửa thành `9` và thử tự lưu hoặc bấm nộp ngay trong hai lượt riêng.
- Yêu cầu tự lưu trả `ATTEMPT_FINALIZED`. Yêu cầu nộp lại trả kết quả đã chốt cho cùng lượt thi. Cả hai tab cũ tự chuyển sang kết quả **Đã nộp** với 5,00/10. Đáp án `8`, điểm, revision và mốc nộp trong PostgreSQL giữ nguyên. Mỗi tài khoản chỉ có một lượt nộp.
- Đã dọn hai lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-finalized-tab-production-smoke.json)

## Thi thường nộp từ tab đang giữ bản cũ trên production — 17/12/2026

- Trên production `74dda12`, mở cùng một lượt thi ở hai tab khi câu 1 đang lưu đáp án `7`. Tab thứ nhất tự lưu `8`. Tab thứ hai vẫn thấy `7`, nhập `9` rồi bấm nộp. Yêu cầu dùng revision cũ bị Supabase trả `REVISION_CONFLICT`. Web hiện cảnh báo và khóa nộp khi chưa xử lý. PostgreSQL vẫn giữ `8`, revision mới và trạng thái đang làm.
- Thử hai lựa chọn bằng hai lượt riêng. Xác nhận **Dùng bản đã lưu trên server** giữ `8`, nộp được 5,00/10. Xác nhận **Giữ thay đổi trên máy** mới thay `8` bằng `9`, nộp được 0,00/10. Mỗi lượt chỉ có một kết quả, khớp lịch sử và PostgreSQL.
- Đã dọn hai lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-stale-tab-production-smoke.json)

## Thi thường nộp đồng thời từ hai tab trên production — 17/12/2026

- Trên production `74dda12`, hai tab Chromium dùng cùng một phiên đăng nhập và cùng một lượt thi. Đã lưu câu 1 lên Supabase trước khi thử. Hai kịch bản lần lượt sửa cùng một câu và sửa hai câu khác nhau. Mỗi cặp yêu cầu nộp dùng cùng revision và mang thay đổi chưa tự lưu. Chromium chuyển từng cặp yêu cầu đi cách nhau 0,2 ms và 0,1 ms theo đồng hồ tiến trình thử.
- Mỗi kịch bản chốt đúng một lượt. Cả hai tab nhận cùng ID lượt thi, revision và điểm. Đáp án đã lưu trước đó giữ nguyên. Bản chốt chứa thay đổi từ yêu cầu được máy chủ xử lý trước. Thay đổi chưa lưu của tab còn lại không được gộp, kể cả khi sửa câu khác. Điểm là 7,50/10 và 5,00/10, khớp PostgreSQL, trang kết quả và lịch sử.
- Đã dọn hai lượt thi, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không phát hiện lỗi trong hai kịch bản. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-two-tabs-production-smoke.json)

## Thi thường mất mạng lúc nộp bài trên production — 17/12/2026

- Trên production `74dda12`, Chromium giả lập lỗi mạng ngay khi thí sinh xác nhận nộp đề 10 phút. Khi yêu cầu đầu bị chặn trước máy chủ, Supabase vẫn ghi lượt đang làm và giao diện giữ đáp án cuối chưa lưu. Sau khi nối mạng, đáp án đồng bộ và thí sinh bấm nộp lại thành công.
- Khi máy chủ đã chốt bài nhưng Chromium bỏ phản hồi, nối mạng lại tự mở trang kết quả. Gửi lại đúng yêu cầu nộp bằng RPC trả cùng lượt và điểm. Thời điểm nộp, phiên bản dữ liệu và đáp án trong PostgreSQL giữ nguyên.
- Mỗi kịch bản có đúng một lượt nộp, đủ hai đáp án, điểm 7,50/10 ở kết quả, lịch sử và PostgreSQL. Đã dọn lượt thi, thu hồi mã và lưu trữ các đề thử. Không phát hiện lỗi trong hai kịch bản. Không sửa mã ứng dụng, push hoặc deploy. [Báo cáo kiểm tra](../artifacts/quizhub-exam-submit-retry-production-smoke.json)

## Thi thường mất mạng đến hết giờ trên production — 17/12/2026

- Trên production `74dda12`, thí sinh thử mở đề 60 giây bằng mã, lưu đúng câu 1 lên máy chủ, rồi ngắt mạng trong Chromium. Khi offline, thí sinh đổi câu 1 sang đáp án sai và điền đúng câu 2. Đến hạn, giao diện báo hết giờ khi mất mạng và có hai thay đổi chưa đồng bộ. PostgreSQL vẫn giữ đúng đáp án đã lưu trước hạn.
- Khi nối mạng lại sau hạn, bài tự chốt trạng thái `expired` và mở trang kết quả sau khoảng 1,12 giây ở lượt đo này. Không cần bấm nộp. PostgreSQL, kết quả sau tải lại và lịch sử đều khớp 5,00/10, một câu đúng và hai câu bỏ trống. Đáp án đã lưu ở câu 1 giữ nguyên, hai thay đổi offline không được ghi lên máy chủ. [Báo cáo kiểm tra](../artifacts/quizhub-exam-offline-expiry-production-smoke.json)
- Đã dọn lượt thi và mã thử, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả. Không phát hiện lỗi trong kịch bản này. Không sửa mã ứng dụng, push hoặc deploy.

## Thi thường khi mất mạng rồi kết nối lại trên production — 17/12/2026

- Trên build production `74dda12`, hai tài khoản thử tạo đề 10 phút chia sẻ bằng mã và mở bài thi. Dùng Chromium ngắt mạng khoảng hai giây trong phiên của thí sinh khi đang làm bài. Thí sinh sửa một câu đã lưu và điền thêm một câu. Giao diện báo chưa đồng bộ và khóa nút nộp. PostgreSQL vẫn giữ dữ liệu trước lúc ngắt mạng.
- Khi khôi phục mạng trước hạn, cả hai thay đổi tự đồng bộ trong khoảng 328 ms ở lần đo này. Đã đối chiếu đáp án trong PostgreSQL và xác nhận cả hai câu còn nguyên sau tải lại. Nộp bài được 5,00/10 với một câu đúng, một câu sai, một câu bỏ trống. Trang kết quả, lịch sử và PostgreSQL khớp nhau. [Báo cáo kiểm tra](../artifacts/quizhub-exam-offline-production-smoke.json)
- Đã dọn lượt thi và mã thử, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả. Không phát hiện lỗi trong kịch bản này. Không sửa mã ứng dụng, push hoặc deploy.

## Kiểm tra luồng thi thường trên production — 17/12/2026

- Dùng hai tài khoản thử trên [website thật](https://quizhub-taiminh.pages.dev), build `74dda12`. Qua giao diện Chromium, tác giả xuất bản đề thi 10 phút gồm ba câu điền đáp án, chỉ chia sẻ bằng mã. Thí sinh nhận mã và mở lượt thi từ một phiên trình duyệt riêng.
- Đáp án ở hai câu được tự lưu trên Supabase và còn nguyên khi tải lại trang và mở lượt thi trong tab mới. Thí sinh nộp một câu đúng, một câu sai và một câu bỏ trống. Trang kết quả và lịch sử đều hiển thị 5,00/10. Đối chiếu PostgreSQL xác nhận trạng thái đã nộp, hai đáp án đã lưu và đúng 2/4 điểm thô.
- Không phát hiện lỗi trong luồng đã thử. Đã dọn lượt thi và đáp án, thu hồi mã, lưu trữ đề, xóa tài khoản thí sinh và khóa tài khoản tác giả thử. Không sửa mã ứng dụng, chạy migration, push hoặc deploy.

## Chẩn đoán thời gian chờ Supabase sau khi ký biên nhận Live Quiz — 17/12/2026

- Đối chiếu 240 yêu cầu production theo thời gian và trạng thái tại API Gateway Supabase. Với 20 lượt gửi trước hạn khoảng 120 ms, p95 Worker chờ là 2.743 ms, p95 `origin_time` tại Supabase là 2.735 ms và p95 `x-envoy-upstream-service-time` là 2.298 ms. Hai nguồn log không có ID chung để ghép từng yêu cầu. Số đo theo nhóm đặt phần lớn độ trễ sau khi yêu cầu đã đến Supabase. [Định nghĩa trường log Supabase](https://supabase.com/docs/guides/observability/log-field-reference)
- Bộ đếm PostgreSQL bao phủ lần đo production ghi nhận 2.136 lượt thực thi SQL thành công của RPC, trung bình 22,15 ms và tối đa 1.074,52 ms. Log hiện có chưa đo riêng thời gian chờ kết nối PostgREST, các giai đoạn khác của giao dịch và thời gian trong gateway.
- Chạy lại 4 phòng × 30 người trên preview `dev` hiện có ở `74dda12`. P95 Worker chờ Supabase là 198 ms cho nhóm −120 ms và 4.247 ms khi 120 người gửi dồn. Với đợt gửi dồn, 99/120 lượt chờ hơn hai giây. Bộ đếm SQL tăng đúng 220 lượt thành công, trung bình 10,46 ms/lượt và không tăng số khối đọc. Nhận đủ 20/20 lượt ở −120 ms, từ chối đúng 20/20 lượt sau hạn, lưu đủ 220/220 đáp án và đối chiếu đúng điểm của 120/120 người. [Số liệu đối chiếu](../artifacts/quizhub-live120-supabase-origin-diagnosis.json)
- Chưa xác định được giai đoạn có thể tối ưu trong SQL/RPC. Không sửa code ứng dụng, áp migration, deploy hoặc push Git. Đã xóa bốn phòng, đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng thử đã khóa.

## Phát hành log thời gian Live Quiz và đo production — 17/12/2026

- Deploy build của commit `74dda12` từ Git `dev` lên Cloudflare Pages production `16126531`. Bật binding ghi log thời gian và xác nhận tên miền chính trả cùng build đã kiểm tra. Không merge, push Git hoặc áp migration. Git `main` giữ nguyên tại `a399a0e`. [Website production](https://quizhub-taiminh.pages.dev)
- Đo bốn phòng × 30 người, hai câu/phòng. Nhận 120/120 lượt gửi dồn, 56/56 ở khoảng −2,3 giây, 24/24 ở −500 ms và 20/20 ở −120 ms. Từ chối đúng 20/20 ở khoảng +500 ms. Lưu đúng 220/220 đáp án đã nhận và điểm của 120/120 người khớp kỳ vọng. Kiểm tra 240 bảng điểm cá nhân hóa, không sai khác. P95 nhận bảng xếp hạng lần đầu 0,35 giây, bảng cuối 0,74 giây.
- 240/240 lượt có đủ mốc thời gian trong phản hồi, 58 mẫu khớp log tiến trình Cloudflare. Nhóm khoảng −120 ms có p95 từ mốc phát ước tính đến khi Worker bắt đầu là 62,3 ms, đọc nội dung 4 ms, Worker chờ phản hồi Supabase 2,74 giây. Worker nhận đủ nội dung trước hạn 52–89 ms ở cả 20 lượt. Nhóm này vẫn được nhận dù Supabase trả lời sau hạn. Mốc nhận đủ và ký xong trùng nhau ở độ phân giải đồng hồ quan sát.
- P95 chờ Supabase là 1,93 giây ở đợt 120 người gửi dồn và 4,57 giây ở nhóm phát trước khoảng 2,3 giây. Đây là thời gian từ Worker gửi yêu cầu đến khi nhận phản hồi, chưa tách riêng mạng, chờ và xử lý trong Supabase. Không tái hiện lần thử cũ từ chối nhóm −120 ms. [Báo cáo và log lấy mẫu](../artifacts/quizhub-live120-production-worker-timing.json)
- Đã xóa bốn phòng, đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng thử đã khóa. Binding log vẫn bật ở production.

## Log các mốc nhận đáp án Live Quiz trên preview — 17/12/2026

- Worker ghi log có mã đối chiếu, mốc bắt đầu xử lý, nhận đủ nội dung, ký xong, bắt đầu gọi Supabase và nhận phản hồi. Yêu cầu thử có thể nhận lại các mốc trong response headers để kiểm tra toàn bộ lượt gửi dù luồng log phía Cloudflare lấy mẫu. Không ghi token, chữ ký, nội dung đáp án hoặc ID người học. Thời điểm dùng để xét hạn giữ nguyên là mốc Worker nhận đủ nội dung.
- Chỉ bật binding thời gian ở Cloudflare Preview. Build, kiểm tra build, lint và 74 ca Vitest đạt, gồm kiểm thử chữ ký giữ mốc nhận đủ nội dung và log bỏ dữ liệu riêng tư. Bản preview là commit `74dda12`. Git `main` và bản production `0d4dfcd5` giữ nguyên. [Preview đã đo](https://5261a812.quizhub-taiminh.pages.dev)
- Ba đợt, mỗi đợt bốn phòng × 30 người, dùng chung tập tài khoản thử. Đủ 720 bản ghi thời gian qua response headers. Đối chiếu được 151 mẫu với log trực tiếp Cloudflare, không sai mốc. Nhận đủ 360/360 lượt gửi dồn, 168/168 lượt phát trước khoảng 2,3 giây, 72/72 trước khoảng 500 ms và 60/60 trước khoảng 120 ms. Từ chối 60/60 lượt phát sau khoảng 500 ms. Lưu đúng 660/660 đáp án được xác nhận và điểm khớp cho 120/120 người ở mỗi đợt.
- Nhóm phát trước khoảng 120 ms có p95 từ lúc phát ước tính tới lúc Worker bắt đầu là 44,4 ms. P95 nhận nội dung là 1 ms và chờ phản hồi Supabase 183 ms. Worker ghi nhận đủ nội dung trước hạn 71–90 ms. Với nhóm gửi dồn, p95 nhận nội dung là 13 ms và chờ phản hồi Supabase 3,75 giây. Mốc nhận đủ và ký xong trùng nhau ở độ phân giải đồng hồ quan sát. Giai đoạn chờ phản hồi Supabase bao gồm chuyển tiếp, chờ/xử lý và trả kết quả, chưa tách riêng bên trong. Dữ liệu preview không tái hiện lần production từ chối nhóm phát trước khoảng 120 ms. [Báo cáo và log lấy mẫu](../artifacts/quizhub-live120-preview-worker-timing.json)
- Đã xóa 12 phòng, đáp án và 120 tài khoản người chơi thử, lưu trữ 12 đề riêng tư và khóa bốn tài khoản chủ phòng thử. Commit vẫn nằm trên `dev` cục bộ và không cần migration.

## Chẩn đoán lượt gửi Live Quiz trước hạn khoảng 120 ms — 17/12/2026

- Đối chiếu nhật ký của cùng build `7078832`. Hai buổi đo đều gọi RPC có biên nhận ký. Cụm 20 lượt production bị từ chối đến API Gateway Supabase lúc 02:06:50.669–.678 UTC, sau giới hạn trên ước tính của hạn là 02:06:50.666. Lệnh đóng câu đến sau lúc 02:06:51.529. Cụm 20 lượt preview được nhận đến Gateway lúc 01:52:40.473–.497, trước mốc hết hạn sớm nhất 01:52:40.501. RPC dùng dấu thời gian nhận đủ nội dung đã ký ở Cloudflare, nên thời gian chờ PostgreSQL xử lý sau khi ký không làm thay đổi kết quả. Nhật ký lịch sử chỉ có mốc của yêu cầu từ Worker đến Supabase, thiếu mốc vào Worker và lúc Worker nhận đủ nội dung.
- Chạy phép đo ghép cặp trong bốn phòng thử × 30 người, luân phiên đường gửi production và bản preview chẩn đoán cùng một hạn máy chủ. Không tái hiện lỗi cũ: mốc khoảng −120 ms nhận 12/12 lượt qua production và 8/8 qua preview chẩn đoán, còn 20/20 sau hạn khoảng 500 ms bị từ chối. Ở tám lượt đo đủ trên preview chẩn đoán, Worker nhận đủ nội dung sau 0–2 ms kể từ khi hàm bắt đầu và dấu biên nhận trước hạn 81–89 ms. Tail production không có bản ghi cho nhóm −120 ms trong lượt chẩn đoán, nên chưa đo được phần tương ứng ngay trong Worker production.
- Lưu đúng 220/220 đáp án và đối chiếu đúng điểm của 120 người. Chưa có bằng chứng về lỗi xử lý trong hàm hoặc cơ sở dữ liệu trong lần đo này. Không sửa cơ chế xét hạn, migration, Git `main`, bản preview `dev` hay bản production. Đã dọn dữ liệu thử và xóa bản preview chẩn đoán. Số liệu tại `artifacts/quizhub-live120-receipt-diagnosis.json`.

## Phát hành bảng xếp hạng Live Quiz và đối chiếu production — 17/12/2026

- Build và kiểm tra build đạt với commit `7078832` từ Git `dev`. Cloudflare Pages Production dùng deployment `0d4dfcd5`. Đã cấu hình binding mã hóa cho Pages Function nhận đáp án sát hạn trên production. Tên miền chính trả cùng build như preview và endpoint yêu cầu đăng nhập. Các migration cần thiết đã có trên Supabase dùng chung. Không chạy migration, merge hoặc push Git trong lượt phát hành. Git `main` giữ nguyên tại `a399a0e`. [Website production](https://quizhub-taiminh.pages.dev) · [Preview đối chiếu](https://61f236cb.quizhub-taiminh.pages.dev)
- Bài đo bốn phòng × 30 người, hai câu/phòng và bốn phiên Chromium quan sát. P95 bảng xếp hạng đầu 0,45 giây trên production so với 0,37 giây trên preview. P95 bảng cuối 0,63 so với 0,53 giây. Không phiên nào vượt hai giây ở hai bảng. 240/240 bảng cá nhân hóa khớp điểm đã nhận và vị trí của người xem. P95 xác nhận đợt 120 người gửi là 2,74 giây trên production và 1,96 giây trên preview.
- Production nhận 120/120 lượt gửi đồng thời, 56/56 ở khoảng −2,3 giây và 24/24 ở −500 ms. Ở mốc khoảng −120 ms, production từ chối 20/20 với `LIVE_ROUND_CLOSED`, còn preview nhận 20/20. Cả hai môi trường từ chối 20/20 ở +500 ms. Mốc phát là ước tính từ máy đo. Lượt này không ghi thời điểm Pages Function nhận từng yêu cầu nên chưa xác định nguyên nhân chênh lệch.
- Supabase lưu đúng 200/200 đáp án đã xác nhận trên production và điểm của 120/120 người khớp. Không có đáp án đã xác nhận bị mất hay chấm sai. Báo cáo tại `artifacts/quizhub-live120-production-ranking.json`.
- Đã xóa bốn phòng, đáp án và 120 tài khoản người chơi thử, lưu trữ bốn đề riêng tư và khóa bốn tài khoản chủ phòng thử.

## Tối ưu bảng xếp hạng Live Quiz trên preview — 17/12/2026

- Khi chủ phòng đóng câu hoặc kết thúc phòng, PostgreSQL tổng hợp điểm đã lưu một lần, rồi gửi bảng qua kênh riêng của từng người chơi còn quyền. Kênh chung chỉ thông báo số phiên bản. Nếu sự kiện riêng không tới, giao diện tải phòng qua RPC. Luồng đọc phòng và gửi bảng dùng chung cách tính điểm và thứ tự khi bằng điểm.
- Đo lại bốn phòng × 30 người với hai câu mỗi phòng trên preview `7078832`. P95 bảng xếp hạng đầu giảm từ 6,48 còn 0,37 giây, số phiên vượt 2 giây giảm từ 115/120 còn 0/120. P95 bảng kết quả cuối giảm từ 1,32 còn 0,53 giây. Cả 120 phiên nhận trực tiếp ở cả hai lần. Đối chiếu đủ 240 bảng cá nhân hóa, không sai tên, điểm, thứ tự điểm hoặc vị trí đánh dấu người xem.
- Nhận 120/120 lượt gửi dồn, 56/56 khoảng 2,3 giây trước hạn, 24/24 khoảng 500 ms trước hạn và 20/20 khoảng 120 ms trước hạn. Từ chối 20/20 khoảng 500 ms sau hạn. Lưu đúng 220/220 đáp án đã nhận và điểm cuối của 120/120 người khớp. Không mất tín hiệu. P95 xác nhận đợt gửi đồng thời 1,96 giây. Các mốc sát hạn là ước tính thời điểm phát theo đồng hồ máy chủ.
- Lint, 72 ca Vitest, 35 ca SQL, bốn ca Playwright, build, kiểm tra build và bundle 33 migration đều đạt. Đã áp migration `20261216180000` trên Supabase dùng chung. Bản production `1e6ed837` và Git `main` giữ nguyên. Commit mới nằm trên `dev` cục bộ. Kết quả tại `artifacts/quizhub-live120-preview-ranking.json`. [Preview đã đo](https://61f236cb.quizhub-taiminh.pages.dev)
- Đã xóa bốn phòng, đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng đã được khóa.

## Biên nhận đáp án Live Quiz sát hạn trên preview

- Đối chiếu phép đo production `0b171d9` với nhật ký Supabase. Hai yêu cầu bị từ chối của nhóm phát trước hạn khoảng 120 ms đến API Gateway lúc 16:09:17.130 và 16:09:17.132 UTC. Mốc hết giờ sớm nhất là 16:09:17.158 UTC, suy từ khi cổng nhận lệnh mở câu và thời lượng 18 giây. PostgreSQL ghi hai lỗi lúc 16:09:17.218 và 16:09:17.225 UTC, trước mọi lệnh đóng câu. RPC cũ xét hạn lúc câu lệnh bắt đầu trong PostgreSQL, trước khi chờ khóa phòng. Bằng chứng xác định độ trễ nằm giữa cổng và lúc PostgreSQL bắt đầu xử lý. Nhật ký hiện có không phân rã riêng thời gian chuyển tiếp và chờ kết nối.
- Pages Function ở preview ghi thời gian khi nhận đủ nội dung đáp án và ký thời gian cùng UUID người dùng và toàn bộ nội dung. RPC kiểm tra chữ ký, phiên đăng nhập, độ mới của biên nhận và thời hạn gốc. SQL kiểm thử chấp nhận biên nhận hợp lệ trước hạn dù xử lý sau đó, đồng thời từ chối sai tài khoản, nội dung hoặc thời gian, biên nhận cũ và yêu cầu tới sau hạn. Khóa ký nằm trong Vault và binding mã hóa của preview. Luồng mới không dùng timestamp từ trình duyệt hoặc tăng thời hạn.
- Lượt thử dùng biên nhận cho mọi lượt gửi nhận đủ 20/20 ở mốc khoảng −120 ms, với p95 xác nhận nhóm 120 người gửi dồn là 3,01 giây. Thử chỉ đưa lượt gửi trong 1,5 giây cuối qua Pages Function giảm p95 nhóm gửi dồn còn 1,51 giây nhưng chỉ nhận 5/20 ở mốc −120 ms. Đã bỏ phương án chia luồng này và khôi phục bản dùng biên nhận cho mọi lượt gửi trên preview.
- Lượt lặp với cửa sổ chuyển tiếp 3 giây nhận 20/20 ở mốc −120 ms nhưng 75 lượt bị từ chối ở đợt gửi dồn khi phản hồi xấp xỉ 4 giây. Migration `20261216170000` tăng tuổi tối đa của biên nhận lúc vào PostgreSQL lên 10 giây và từ chối biên nhận có timestamp trước lúc mở câu. Hạn trả lời giữ nguyên.
- Sau khi tiếp tục ngày 17/12, bản `aad402a` trên preview chạy đủ bốn phòng × 30 người với 120 kết nối Realtime. Nhận 120/120 ở đợt gửi đồng thời, 56/56 ở mốc khoảng −2,3 giây, 24/24 ở −500 ms và 20/20 ở −120 ms. Từ chối 20/20 ở +500 ms. Lưu đúng 220/220 đáp án đã xác nhận và đối chiếu đúng điểm của 120/120 người. Không mất cập nhật. P95 mở câu đầu 0,69 giây với 0/120 phiên vượt 2 giây. P95 xác nhận gửi dồn 2,52 giây, p95 tải bảng xếp hạng lần đầu 6,48 giây và 115/120 phiên vượt 2 giây ở bước đó. Tệp đo `artifacts/quizhub-live120-preview-receipt.json`. [Preview đã đo](https://c219dab5.quizhub-taiminh.pages.dev)
- Lint, 72 ca Vitest, 34 ca SQL, bốn ca Playwright Live Quiz/flashcard, chín ca Playwright kiểm tra bản build, build và kiểm tra bundle đều đạt trong lượt triển khai. Hai ca SQL về mốc nhận và chữ ký cũng pass khi chạy lại ngày 17/12. Hai migration biên nhận đã áp trên Supabase dùng chung. Frontend production `1e6ed837` giữ nguyên và vẫn dùng RPC trực tiếp. Git `main` giữ nguyên, các commit mới vẫn ở `dev` cục bộ.
- Đã dọn phòng, đáp án và các tài khoản người chơi thử ở các lượt đo. Đề riêng tư đã được lưu trữ và tài khoản tác giả thử đã được khóa.

## Phát hành tối ưu câu đầu Live Quiz và đo tải production — 16/12/2026

- Build và kiểm tra build đạt với commit `0b171d9` trên Git `dev`. Tải bản build trực tiếp lên Cloudflare Pages Production, deployment `1e6ed837`. HTML tại `/live` của tên miền chính trùng bản preview đã đo, với CSP cho đúng WebSocket. Git `main` vẫn ở `a399a0e`. Không merge, push Git hay áp migration trong lượt phát hành này. [Website chính](https://quizhub-taiminh.pages.dev) · [Bản phát hành](https://1e6ed837.quizhub-taiminh.pages.dev)
- Chạy lại bốn phòng × 30 người, hai câu mỗi phòng, với bốn phiên Chromium quan sát. Cả 120 phiên nhận câu đầu qua kênh riêng. P95 từ lúc chủ phòng bắt đầu tới khi có trạng thái câu đầu là 0,52 giây trên production, 0,49 giây trên preview cùng build và 2,07 giây trên production bản cũ. Số phiên vượt 2 giây lần lượt là 0/120, 0/120 và 21/120. Không mất tín hiệu ở cả bốn lần chuyển. P95 xác nhận đợt gửi 120 đáp án là 1,15 giây trên production, so với 1,40 giây trên preview.
- Production nhận 120/120 ở đợt gửi đồng thời, 56/56 khoảng 2,3 giây trước hạn, 24/24 khoảng 500 ms trước hạn, 18/20 khoảng 120 ms trước hạn và 0/20 khoảng 500 ms sau hạn. Preview nhận 20/20 ở nhóm khoảng 120 ms và cho kết quả giống production ở các nhóm còn lại. Hai yêu cầu chênh lệch trả mã `LIVE_ROUND_CLOSED`. Thời điểm phát ước tính theo đồng hồ máy chủ. Phép đo không xác định chính xác lúc từng yêu cầu bắt đầu ở PostgreSQL.
- PostgreSQL lưu đúng 218/218 đáp án được xác nhận, không có bản ghi cho lượt bị từ chối và cả 120 điểm trên bảng xếp hạng đều khớp. Báo cáo gồm `artifacts/quizhub-live120-production-opening.json` và `artifacts/quizhub-live120-preview-opening.json`.
- Đã xóa bốn phòng, đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng thử đã bị khóa.

## Tối ưu mở câu đầu Live Quiz trên preview — 16/12/2026

- Commit `0b171d9` dùng RPC mở câu đầu để gửi nội dung đã được phép xem qua kênh riêng của mỗi người chơi còn quyền. Payload chỉ chứa câu đã mở và thông tin đồng hồ, không có đáp án chấm. Nếu payload vượt 16 KiB hoặc thông báo riêng không tới, client đọc trạng thái qua RPC. SQL xác nhận người đã bị đình chỉ không nhận snapshot và tài khoản ngoài phòng không đăng ký được kênh trong phép thử hosted.
- Chạy lại bốn phòng riêng × 30 người trên preview. Cả 120 phiên nhận trạng thái câu đầu trực tiếp từ Broadcast. P95 từ lúc chủ phòng gửi yêu cầu đến khi người chơi có trạng thái là 0,49 giây, so với 1,89 giây trên preview trước. Số phiên vượt 2 giây giảm từ 5/120 còn 0/120. Bốn phiên Chromium hiển thị câu đầu trong tối đa 1,32 giây, so với 1,83 giây trên preview trước.
- Nhận đủ 120/120 ở đợt gửi đồng thời và chấp nhận 44/44 lượt được phát trước hạn khoảng 500 hoặc 120 ms. Từ chối đúng cả 20 lượt phát sau hạn khoảng 500 ms. Kiểm tra PostgreSQL thấy 220/220 đáp án được xác nhận có giá trị và điểm chính xác. Bảng xếp hạng của 120/120 người khớp kỳ vọng. Không mất tín hiệu ở bốn lần chuyển trạng thái.
- Lint, 72 ca Vitest, 33 ca SQL, bốn ca Playwright desktop/mobile, build, kiểm tra build và bundle 30 migration đều đạt. Đã áp migration bổ sung lên Supabase dùng chung. Bản production `eaca56a1` vẫn dùng RPC cũ và Git `main` giữ nguyên. Commit mới nằm trên `dev` cục bộ. [Preview mới](https://bfa94daa.quizhub-taiminh.pages.dev)
- Đã xóa bốn phòng, đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng thử đã bị khóa. Số liệu tại `artifacts/quizhub-live120-preview-opening.json`.

## So sánh tải Live Quiz production và preview — 16/12/2026

- Chạy trên tên miền production với bốn phòng riêng, 30 người chơi và một chủ phòng mỗi phòng, hai câu/phòng. Dùng 120 kết nối Realtime thật và thêm bốn phiên Chromium quan sát. Production và preview đối chiếu cùng build `0912ab0`, dùng chung Supabase và cùng kịch bản. Không chạy thêm deploy, migration, merge hoặc push.
- Cả hai lần đo đều nhận 120/120 ở đợt gửi đồng thời, 56/56 khi phát trước hạn khoảng 2,3 giây, 24/24 trước khoảng 500 ms, 20/20 trước khoảng 120 ms và từ chối 20/20 sau khoảng 500 ms. Mốc gửi ước tính theo đồng hồ máy chủ. Production lưu đúng 220/220 đáp án được xác nhận và bảng xếp hạng khớp điểm 120/120 người. Không có lỗi gửi ngoài từ chối hợp lệ vì hết hạn.
- P95 xác nhận đợt 120 người gửi là 1,72 giây trên production và 1,66 giây trên preview. Lần mở câu đầu có p95 tín hiệu 0,39 so với 0,55 giây, nhưng p95 tải xong trạng thái là 2,07 so với 1,89 giây và có 21 so với 5 phiên tải quá 2 giây. Ba lần chuyển khác trên production đều có p95 tải trạng thái dưới một giây. Cả 120 phiên nhận đủ mọi tín hiệu; giao diện chậm nhất trong bốn phiên Chromium là 1,35 giây trên production và 1,83 giây trên preview. Hai lượt đo diễn ra ở thời điểm khác nhau nên chưa xác lập chênh lệch cố định giữa hai tên miền.
- Số liệu chi tiết nằm tại `artifacts/quizhub-live120-production.json` và `artifacts/quizhub-live120-preview-optimized.json`. [Website production](https://quizhub-taiminh.pages.dev) · [Preview đối chiếu](https://fe3af658.quizhub-taiminh.pages.dev)
- Đã xóa bốn phòng, đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng thử đã bị khóa. Git `main` giữ nguyên ở `a399a0e`.

## Phát hành production Phase 7 đã tối ưu — 16/12/2026

- Build và `check:build` đạt với commit `0912ab0` trên `dev`. Cloudflare Pages Production dùng bản `eaca56a1`. Tên miền chính trả đúng HTML của build ở `/live` và `/flashcards`, với CSP cho đúng WebSocket Supabase. Git `main` trên origin giữ nguyên tại `a399a0e`. Không merge, push Git hay chạy migration trong lượt phát hành này. [Website chính](https://quizhub-taiminh.pages.dev) · [Bản phát hành](https://eaca56a1.quizhub-taiminh.pages.dev)
- Lượt mở trình duyệt đầu tiên sau deploy không tìm thấy form đăng nhập trong thời hạn bài kiểm thử. Kiểm tra lại ba đường dẫn `/login`, `/live` và `/flashcards` đều tải form trong phiên khách, sau đó bốn tài khoản thử đăng nhập thành công trên tên miền chính.
- Live Quiz đạt với một chủ phòng, hai người chơi và một người ngoài phòng. Hai người chơi nhận tín hiệu WebSocket thật khi mở câu, gửi đáp án và thấy điểm cuối 2 và 0 đúng theo câu trả lời. Tải lại giữ đáp án, gửi lại không cộng điểm, câu đã đóng từ chối đáp án mới và người ngoài phòng không đọc được trạng thái hoặc tín hiệu. Ca production kiểm tra chức năng. Số đo 4 phòng × 30 người nằm ở lượt kiểm thử trên preview.
- Flashcard đạt trên production. Tạo thẻ, lật mặt sau, đánh giá **Nhớ** và tải lại đều đúng. Gửi lại cùng đánh giá không đổi lịch, và tài khoản khác không đọc được thẻ.
- Đã xóa phòng, thẻ và tài khoản người chơi thử. Đề thử riêng tư đã lưu trữ và tài khoản tác giả thử đã bị khóa.

## Tối ưu Live Quiz và đo lại bốn phòng — 16/12/2026

- Bản `0912ab0` dùng kênh Broadcast riêng tư chỉ gửi số phiên bản trạng thái. RPC kiểm tra lại quyền khi tải phòng. Người chơi gửi song song bằng khóa chia sẻ, còn thao tác chuyển câu của chủ phòng dùng khóa độc quyền. PostgreSQL so hạn với thời điểm bắt đầu câu lệnh, trước khi chờ khóa. Ca SQL xác nhận yêu cầu bắt đầu trước hạn vẫn được nhận dù xử lý sau hạn. Không dùng giờ máy người chơi.
- Áp migration `20261216140000_live_quiz_latency.sql` lên Supabase hosted sau khi chạy thử rollback. Cloudflare Pages phát bản `0912ab0` trên preview nhánh `dev`; Git `main` và deployment production giữ nguyên. Lint, 72 ca Vitest, 32 ca SQL, 4 ca Playwright desktop/mobile cho Live Quiz và flashcard, build, kiểm tra build và bundle 29 migration đều đạt. [Preview tối ưu](https://fe3af658.quizhub-taiminh.pages.dev)
- Đo lại bốn phòng × 30 người, hai câu mỗi phòng. Câu đầu nhận đủ 120/120, p95 xác nhận gửi 1,66 giây so với 1,16 giây ở phép đo trước. Trước hạn khoảng 2,3 giây nhận 56/56, trước khoảng 500 ms nhận 24/24 (trước đây 1/24), trước khoảng 120 ms nhận 20/20 (trước đây 0/20). Sau hạn khoảng 500 ms bị từ chối 20/20. Mốc phát ước tính theo giờ máy chủ; RTT hiệu chuẩn tốt nhất theo phòng 133–139 ms. Lưu chính xác 220/220 đáp án đã nhận và đối chiếu đúng điểm 120/120 người.
- P95 tín hiệu theo lần chuyển câu là 0,20–0,55 giây, trước đây 0,62–1,64 giây. Ở lần mở câu đầu, p95 tải trạng thái giảm từ 2,18 còn 1,89 giây và số phiên vượt 2 giây giảm từ 60 còn 5. Giao diện Chromium chậm nhất 1,83 giây, trước đây 2,36 giây. 120 phiên nhận đủ cả bốn lần chuyển; tài khoản phòng khác bị từ chối đăng ký kênh. Số liệu tại `artifacts/quizhub-live120-preview-optimized.json`.
- Đã dọn bốn phòng, đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng thử đã bị khóa. Commit tối ưu nằm trên `dev` cục bộ và được tải trực tiếp lên Cloudflare Preview.

## Kiểm tra đồng thời bốn phòng Live Quiz và gửi sát hạn — 16/12/2026

- Trên preview `dev` commit `3e09dd8`, chạy bốn phòng riêng cùng lúc với bốn chủ phòng và 120 người chơi. Dùng API Supabase thật với 120 kết nối Realtime riêng, quan sát thêm một phiên Chromium mỗi phòng trên desktop hoặc mobile. Chỉ tạo dữ liệu thử và chỉ gửi hai câu/phòng.
- Câu đầu phát 120 yêu cầu trong khoảng 3,2 ms, hệ thống nhận đủ 120, p95 phản hồi 1,16 giây. Ở câu hai, nhóm gửi trước hạn khoảng 2,3 giây được nhận 56/56, trước khoảng 500 ms nhận 1/24, trước khoảng 120 ms nhận 0/20 và sau khoảng 500 ms nhận 0/20. Mốc gửi là ước tính từ thời gian máy chủ, với RTT hiệu chuẩn tốt nhất theo phòng khoảng 130–150 ms. 63 lượt bị từ chối đều trả mã `LIVE_ROUND_CLOSED`.
- Đối chiếu PostgreSQL xác nhận đủ 177/177 đáp án đã được API nhận, đúng giá trị và điểm từng câu. Điểm trên bảng xếp hạng khớp với đáp án của cả 120 người. Hàm nhận đáp án kiểm tra hạn sau khi khóa phòng. Phép đo không phân rã thời gian truyền mạng và thời gian chờ khóa, nên không xác định được yêu cầu cụ thể nào đã tới máy chủ trước hạn.
- Cả 120 phiên nhận WebSocket ở cả bốn lần mở/đóng câu. P95 theo từng lần chuyển là 0,62–1,64 giây cho tín hiệu và 1,19–2,18 giây cho trạng thái mới. Ở lần mở câu đầu, 60/120 phiên mất hơn 2 giây để tải trạng thái. Giao diện Chromium hiển thị trạng thái mới chậm nhất 2,36 giây. Đây là một lượt đo trên project hosted dùng chung với website chính. Không thay đổi Git `main`, code, migration hoặc deployment. [Preview đã đo](https://b4698601.quizhub-taiminh.pages.dev)
- Đã dọn bốn phòng, toàn bộ đáp án và 120 tài khoản người chơi thử. Bốn đề riêng tư đã lưu trữ và bốn tài khoản chủ phòng thử đã bị khóa. Số liệu nằm trong `artifacts/quizhub-live120-preview.json`.

## Kiểm tra tải Live Quiz với 30 người trên preview dev — 16/12/2026

- Dùng một phòng riêng trên preview commit `3e09dd8`, một chủ phòng và 30 người chơi có tài khoản Supabase riêng. Ba đợt, mỗi đợt phát 30 yêu cầu gửi đáp án trong dưới 1 ms từ máy đo. Cả 30 người chơi dùng API và Realtime thật. Chromium xem giao diện preview bằng ba phiên gồm chủ phòng, một người chơi desktop và một người chơi mobile.
- Đạt 90/90 đáp án ở cả RPC đọc trạng thái và bảng lưu. Giá trị đáp án, điểm từng câu và điểm tổng của cả 30 người khớp kỳ vọng. Gửi lại 30 đáp án của câu cuối vẫn giữ 90 bản ghi và tổng điểm 120. Không có lỗi gửi hoặc tải trạng thái.
- P95 xác nhận gửi là 289–437 ms theo đợt, chậm nhất 440 ms. P95 nhận WebSocket khi mở hoặc đóng câu là 544–965 ms. P95 nhận tín hiệu và tải trạng thái mới là 760–1.450 ms, chậm nhất 1.459 ms. Ba phiên Chromium cập nhật giao diện trong tối đa 1.821 ms kể từ yêu cầu chuyển trạng thái của chủ phòng. Số đo bao gồm mạng từ máy kiểm thử đến Supabase. Đây là kết quả cho một phòng với ba câu, chưa đo nhiều phòng song song hoặc đáp án gửi sát hạn.
- Sau khi đối chiếu, đã dọn phòng, đáp án và 30 tài khoản người chơi thử. Đã lưu trữ đề riêng tư và khóa tài khoản tác giả thử. Ghi số liệu chi tiết tại `artifacts/quizhub-live30-preview.json`. Không sửa code, push, chạy migration hay deploy trong lượt đo này. [Bản preview đã đo](https://b4698601.quizhub-taiminh.pages.dev)

## Nghiệm thu preview Phase 7 trên dev — 16/12/2026

- Đã áp đúng năm migration `20261216090000`, `20261216100000`, `20261216110000`, `20261216120000` và `20261216130000` lên dự án Supabase hosted của QuizHub. Chạy thử trong giao dịch rollback trước, sau đó áp năm tệp của commit `3e09dd8` cùng một giao dịch. Đã xác nhận các đối tượng Live Quiz, flashcard, thư viện, ghép cặp/sắp xếp, bảng tín hiệu trong publication Realtime và bucket media riêng tư.
- Cloudflare Pages ghi nhận commit `3e09dd8` ở môi trường **Preview**, nhánh **dev**. Hai đường dẫn tải trực tiếp với CSP cho đúng WebSocket Supabase. GitHub `main` vẫn ở `a399a0e` và deployment Production vẫn là `3601eb7b`. [Preview dev](https://dev.quizhub-taiminh.pages.dev) · [Bản build đã kiểm tra](https://b4698601.quizhub-taiminh.pages.dev)
- Chromium dùng bốn tài khoản và phiên riêng qua Auth thật. Một chủ phòng mở đề hai câu, hai người chơi tham gia trên desktop và mobile, một tài khoản ngoài phòng bị từ chối cả giao diện lẫn API. Hai người chơi nhận thay đổi qua WebSocket thật. Cả hai gửi câu trả lời trong cùng câu và nhận điểm 2 và 0 như dự kiến. Tải lại vẫn giữ câu trả lời, gửi lại cùng dữ liệu không tính thêm điểm và câu đã đóng từ chối đáp án mới. Ca này kiểm tra chức năng với hai người chơi, chưa đo tải đồng thời.
- Flashcard trên preview chạy qua UI và API thật. Kiểm tra tạo thẻ, ẩn mặt sau đến khi lật, chọn **Nhớ**, giữ ngày ôn tiếp sau khi tải lại, gửi lại không dời lịch lần nữa và tài khoản khác không đọc được thẻ.
- Sau khi nghiệm thu, đã xóa phòng, thẻ và ba tài khoản thử. Đề riêng tư đã được lưu trữ và tài khoản tác giả thử đã bị khóa để giữ tham chiếu phiên bản.

## Phase 7 trên nhánh dev — 16/12/2026

- **Live Quiz** tại `/live` có mã phòng, người chủ trì, từng câu tính giờ và bảng điểm. Phòng cần tài khoản đăng nhập và chứa tối đa 30 người chơi. PostgreSQL giữ phiên bản đề, chặn câu trả lời trễ, chấm điểm và xử lý yêu cầu gửi lại. WebSocket chỉ báo thay đổi cho người được phép đọc phòng. Khi mất kết nối, trang tự tải lại trạng thái định kỳ. Phòng hỗ trợ bốn dạng câu hỏi có sẵn trước Phase 7.
- **Flashcard** tại `/flashcards` có bộ thẻ riêng, hàng đợi ôn, lật thẻ và bốn mức đánh giá để lên lịch. **Thư viện** tại `/library` có bộ sưu tập đề, theo dõi tác giả và ba huy hiệu theo kết quả học.
- Trình soạn và lượt thi thường hỗ trợ **ghép cặp**, **sắp xếp** và **rút ngẫu nhiên một số câu độc lập theo lượt**. Câu hỏi có thể đính kèm ảnh và audio trong bucket riêng tư. Người được cấp quyền tải media qua phiên đăng nhập và trình duyệt dùng URL nội bộ trong bộ nhớ. Luồng này dùng phiên xác thực thay cho signed URL. Tác giả có thể xóa tệp chưa được tham chiếu.
- Thêm nhập câu hỏi từ CSV UTF-8, in hoặc lưu PDF từ trang kết quả qua trình duyệt và lựa chọn tiếng Việt/Anh cho điều hướng, trang chủ và một phần màn hình Live Quiz. Các phần giao diện khác vẫn dùng tiếng Việt. Chấm bài tự luận thủ công chưa được triển khai.
- Cục bộ đạt lint, 72 ca Vitest, 31 ca SQL/PGlite, 6 ca kiểm tra cấu hình, 1 ca query plan, build, kiểm tra build và tạo bundle 28 migration. SQL xác nhận phòng lưu điểm cho đủ 30 người theo lượt và từ chối người thứ 31. Đây là phép thử giới hạn và tính đúng của dữ liệu. Đạt 117 ca Playwright gồm nền tảng (8), soạn đề và tài khoản (26), phòng thi (20), công cụ (20), lớp học (22), kiểm duyệt (12) và bản build (9). Các luồng Live Quiz và flashcard chạy trên desktop/mobile bằng HTTP và WebSocket fixtures.
- Trong lượt phát triển cục bộ, nâng cấp từ migration thứ 7 đến thứ 28 chạy thành công trong một giao dịch rollback trên PostgreSQL 17 có schema Supabase. Kiểm tra được mục publication Realtime và bucket riêng tư. Kết quả hosted của lượt tiếp theo nằm ở mục nghiệm thu preview phía trên.

## Đo tải phòng thi và đối chiếu đáp án — 16/12/2026

- Chạy trên PostgreSQL 17.12 và PostgREST 16.7 cô lập, với máy ảo Docker 8 CPU, khoảng 7,75 GiB RAM và pool 30 kết nối. Áp 23 migration hiện tại vào database trống. Dùng tài khoản giả và một đề có thời gian gồm 40 câu đúng/sai. Mỗi đợt gửi đồng thời yêu cầu mở bài, tải đề, lưu đáp án, tải lại, nộp các câu còn chờ lưu, gửi lại yêu cầu nộp và đọc kết quả. Mục tiêu p95 của từng luồng chính dưới 2 giây.
- Tăng tải qua 20, 50, 100, 200, 400, 600, 800 rồi 900 người. Ba đợt 800 người đều đạt ngưỡng, p95 mở bài 1,69–1,85 giây, lưu 0,54–0,86 giây, nộp 0,84–1,18 giây. Ở 900 người, tất cả bài vẫn chốt đúng và chứa đủ 36.000 đáp án. p95 nộp 1,03 giây, p95 mở bài 2,37 giây nên dừng tăng tải.
- Đợt trộn 400 người lưu và 400 người nộp cùng lúc có p95 lần lượt 0,83 và 0,81 giây. Cả 800 lượt cuối cùng được chốt đúng. Tổng cộng 11 đợt có 5.470 lượt thi, 218.800 đáp án, 0 lỗi RPC và 0 sai khác khi kiểm tra từng đáp án, cờ đánh dấu, điểm và kết quả gửi lại. Báo cáo số liệu cục bộ nằm trong `artifacts/quizhub-burst-load.json` và `artifacts/quizhub-burst-load-boundary.json`.
- Chạy lại `npm run test:e2e:exam`. Đạt 20/20 ca Chromium desktop và mobile với HTTP fixtures, gồm tự lưu, tải lại, mất mạng, kết nối lại, khôi phục đáp án chờ đồng bộ và nộp bài.
- Phép đo dùng cổng localhost, không tạo tải lên website hoặc Supabase production. 800 người là mức đạt đã lặp lại trong môi trường đo. Số người đồng thời trên hosted còn phụ thuộc tài nguyên, pool, mạng và lưu lượng thực. Tài khoản đã xác thực bằng JWT thử, không đo lượt đăng nhập dồn dập qua Supabase Auth. Không thay đổi nhánh `main`.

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

# Đề mẫu JavaScript trên Supabase local (lịch sử)

Từ13/12/2026, dự án dùng hosted và đã bỏ cấu hình stack local. Dữ liệu/link dưới đây chưa được chuyển; không dùng làm bằng chứng đề có sẵn trên project hosted.

Ngày 12/12/2026, tạo nội dung tự biên soạn bằng giao diện thật và tài khoản Google đã đăng nhập. Dữ liệu được giữ lại theo yêu cầu, không nằm trong `seed.sql`; reset database sẽ xóa dữ liệu này. Cần chạy frontend tại `http://localhost:5173` và stack Supabase local hiện tại.

## Mở ngân hàng và đề

- [Ngân hàng: DEMO – JavaScript cơ bản – 4 dạng câu hỏi](http://localhost:5173/creator/banks/ecd4ae03-a318-47d9-9eb9-b0923f4b7e87). Chỉ chủ sở hữu có quyền sửa.
- [Đề đã xuất bản: DEMO – JavaScript 4 dạng – kiểm thử local](http://localhost:5173/quiz/b64e8dc2-8921-4fed-b99e-79f737982bf7).

| Dạng câu | Chủ đề | Điểm |
| --- | --- | --- |
| Một lựa chọn | `typeof` | 2 |
| Nhiều lựa chọn | Phương thức mảng | 3 |
| Đúng/sai | `const` và object | 1 |
| Điền từ | Hàm bất đồng bộ | 4 |

Đề phiên bản 1 có 4 câu, tổng trọng số 10 điểm, chế độ exam, thời gian 15 phút, tối đa 3 lượt, ngưỡng đạt 5/10. Đề public trong stack local, xáo trộn câu/phương án, công bố đáp án và lời giải ngay sau nộp; leaderboard tắt. Đây là nội dung demo, không phải kỳ thi chính thức.

## Kết quả kiểm thử bằng tài khoản thật

1. Tạo ngân hàng → soạn đủ 4 dạng → tạo/lưu nháp → xuất bản qua giao diện.
2. Lượt đầu chọn thiếu một phương án ở câu nhiều lựa chọn: [7/10](http://localhost:5173/attempt/5dbbbf3c-fdd7-4755-b5d0-fd4d8e96c2a7/result), 3 đúng/1 sai. Câu điền từ với khoảng trắng và chữ hoa được chấm đúng.
3. Lượt hai trả lời đúng cả 4 câu: [10/10](http://localhost:5173/attempt/c809c17f-6599-4d84-af84-061ad078b415/result). Thứ tự câu/phương án thay đổi giữa hai lượt.
4. Đồng bộ rồi reload giữ câu trả lời; reload kết quả và lịch sử vẫn hiển thị cả hai lượt. PostgreSQL xác nhận mỗi lượt có 4 câu trả lời, deadline 900 giây và cùng version 1; digest snapshot không đổi. Điểm được chấm qua RPC, không sửa bằng SQL.

Còn 1 lượt cho tài khoản này. Hai link kết quả yêu cầu đăng nhập đúng chủ lượt thi. Tác giả và người làm bài là **cùng một tài khoản Google**; chưa kiểm thử hai tài khoản Google riêng hoặc hosting. Không còn blocker Docker cho luồng này. Báo cáo đối chiếu riêng: `artifacts/sample-quiz-local.json` (gitignored).

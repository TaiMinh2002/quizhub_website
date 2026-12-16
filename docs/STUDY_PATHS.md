# Lộ trình ôn tập của QuizHub

Giai đoạn 1 cung cấp danh mục để tra cứu và chọn nội dung. [Dữ liệu lộ trình](../supabase/study_paths.sql) bổ sung 1.030 chủ đề vào 36 chủ đề gốc. Trong tổng số 1.066 chủ đề, 1.031 chủ đề được dùng trong 125 lộ trình, 35 chủ đề chung vẫn chọn được khi lọc toàn môn. Có 418 nhóm chuyên đề tính theo từng lộ trình và 1.222 liên kết lộ trình – chủ đề.

| Môn | Phạm vi | Số lộ trình |
| --- | --- | ---: |
| Toán | Lớp 1–12, vào 10, vào 10 chuyên, tốt nghiệp THPT, HSA, TSA, học sinh giỏi | 18 |
| Vật lý | Lớp 6–12, vào 10 chuyên, tốt nghiệp THPT, học sinh giỏi | 10 |
| Hóa học | Lớp 6–12, vào 10 chuyên, tốt nghiệp THPT, học sinh giỏi | 10 |
| Sinh học | Lớp 6–12, vào 10 chuyên, tốt nghiệp THPT, học sinh giỏi | 10 |
| Ngữ văn | Lớp 6–12, vào 10, tốt nghiệp THPT | 9 |
| Lịch sử | Lớp 4–12, tốt nghiệp THPT | 10 |
| Địa lý | Lớp 4–12, tốt nghiệp THPT | 10 |
| Triết học | Nhập môn, lịch sử triết học, Mác – Lênin, nhận thức luận, đạo đức học | 5 |
| Tiếng Anh | Lớp 3–12, CEFR A1–C2, vào 10, tốt nghiệp THPT, IELTS, TOEIC, VSTEP | 21 |
| Tiếng Nhật | Hiragana, Katakana, JLPT N5–N1 | 7 |
| Tiếng Hàn | Hangul, TOPIK I nhắm cấp 1–2, TOPIK II nhắm cấp 3–6 | 7 |
| Tiếng Trung | Pinyin và chữ Hán, HSK 1–6 và bài thi chung HSK 7–9 | 8 |

## Cách sử dụng

- Trong Khám phá, chọn môn rồi chọn lớp, trình độ, học phần hoặc kỳ thi. Chọn tiếp chuyên đề, chủ đề, độ khó hoặc tìm theo tên đề. Ví dụ `/subjects/toan-hoc?path=lop-9` và `/subjects/tieng-nhat?path=n5`. Nút Bỏ chọn quay về toàn môn.
- Định lý Viète và ứng dụng dùng chung một ID trong Toán lớp 9 và ôn vào 10. Tiếng Nhật N5 có 25 chủ đề thuộc từ vựng, Kanji, ngữ pháp, đọc hiểu và nghe hiểu. Từ vựng có 10 chủ đề riêng.
- Khi soạn câu hỏi mới, giáo viên nhập nội dung và đáp án. Điểm, độ khó, chủ đề, nhóm đọc hiểu, thẻ và lời giải nằm trong phần tùy chọn. Đề chưa gắn chủ đề vẫn xuất hiện trong danh sách chung nếu đủ điều kiện công khai.
- Kết quả theo lộ trình là đề công khai có ít nhất một câu hỏi thuộc phạm vi đã chọn. Sự trùng khớp này không chứng nhận đề bám sát một kỳ thi hay chỉ dành cho đúng một lớp. Các hình thức luyện tập chỉ là gợi ý. Chưa tạo câu hỏi, đề mẫu, bài nghe, chức năng thu âm hay chấm bài tự luận.

## Quy ước biên soạn

Phạm vi phổ thông tham khảo [Chương trình GDPT 2018](https://moet.gov.vn/content/tintuc/Lists/News/Attachments/8421/chuong-trinh-tong-the-ctgdpt-2018.pdf). Lý, Hóa, Sinh lớp 6–9 thuộc Khoa học tự nhiên. Sử và Địa lớp 4–9 thuộc Lịch sử và Địa lí. Các phần Toán trong [HSA](https://www.hsa.edu.vn/huong-dan/dang-thuc-bai-thi) và [TSA](https://ts.hust.edu.vn/vi/tin-tuc/cam-nang-thi-danh-gia-tu-duy-tsa-2026-xuat-ban-lan-thu-2) có mục riêng. Khi làm đề phải kiểm tra lại chương trình, địa phương, hệ tuyển sinh, năm thi và cấu trúc áp dụng.

Ngoại ngữ tham khảo [CEFR](https://www.coe.int/en/web/common-european-framework-reference-languages/introduction-and-context), [JLPT](https://www.jlpt.jp/sp/e/faq/), [TOPIK](https://www.niied.go.kr/web/NIIED/contents/niiedEng/eng_topikOverview), [HSK](https://www.chinesetest.cn/hsk?lang=en) và [HSK 7–9](https://www.chinesetest.cn/HSK/7-9?lang=en). Việc xếp từ vựng, ngữ pháp và từng kỹ năng vào cấp độ là gợi ý biên soạn của QuizHub. Cần kiểm tra phiên bản đề và hình thức thi trước khi xuất bản.

## Dữ liệu và quyền

[Migration lộ trình](../supabase/migrations/20261214080000_study_paths.sql) tạo hai bảng riêng có RLS. Khách và thành viên dùng `get_study_paths` theo môn và `list_study_quizzes` để lọc trước phân trang. RPC chỉ đọc danh mục đang hoạt động và thông tin công khai của đề đủ điều kiện. Chủ đề bị ẩn hoặc chuyển sang môn khác không còn được ghép vào lộ trình cũ. Giữ nguyên phiên bản đề đã xuất bản và quy tắc truy cập đáp án.

Mỗi dòng trong tệp dữ liệu tương ứng một lộ trình. Dấu chấm phẩy ngăn cách chuyên đề, dấu hai chấm phân cách tên chuyên đề với danh sách chủ đề, dấu gạch đứng ngăn cách các chủ đề. Mã chủ đề tạo từ tên trong phạm vi môn. Khi thêm nhãn có chữ ngoài bảng Latin, kiểm tra xung đột mã và cập nhật kiểm thử số lượng. Tệp chỉ bổ sung bản ghi còn thiếu. Đổi tên, đổi thứ tự hay chuyển chuyên đề cần bản cập nhật riêng để giữ ID cũ.

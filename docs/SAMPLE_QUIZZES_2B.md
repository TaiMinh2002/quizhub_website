# Đề luyện tập QuizHub · Đợt 2B

Đợt 2B đã xuất bản 384 đề với 4.746 câu cho 12 môn trên Supabase ngày 15/12/2026, mỗi chuyên đề thuộc phạm vi đợt này có một đề. Phạm vi bao phủ 125 lộ trình và 1.121 lượt gắn chủ đề theo lộ trình. Chủ dự án đã cho phép xuất bản trực tiếp.

| Môn         | Đề biên soạn | Câu biên soạn | Đề trên Supabase đã xác minh |
| ----------- | -----------: | ------------: | ---------------------------: |
| Toán học    |           53 |           570 |                           53 |
| Vật lý      |           32 |           360 |                           32 |
| Hóa học     |           29 |           324 |                           29 |
| Sinh học    |           28 |           312 |                           28 |
| Ngữ văn     |           26 |           260 |                           26 |
| Lịch sử     |           25 |           345 |                           25 |
| Địa lý      |           28 |           324 |                           28 |
| Triết học   |           14 |           210 |                           14 |
| Tiếng Anh   |           65 |           875 |                           65 |
| Tiếng Nhật  |           25 |           353 |                           25 |
| Tiếng Hàn   |           24 |           314 |                           24 |
| Tiếng Trung |           35 |           499 |                           35 |
| **Tổng**    |      **384** |     **4.746** |                      **384** |

## Cách luyện tập

Mỗi đề có 8–20 câu. Các câu tính toán có bước giải và chỉ dẫn về đơn vị. Câu chọn đáp án có lời giải dựa vào công thức, ngữ cảnh hoặc chi tiết trong bài. Tổng cộng có 3.768 câu chọn một đáp án, 978 câu điền số và 39 ngữ liệu đọc. Mức độ dự kiến gồm 2.648 câu dễ, 1.804 câu trung bình và 294 câu khó. Các mức này chưa được hiệu chỉnh theo kết quả học tập thực tế.

Một số bài tính dùng dữ kiện khác nhau để luyện cùng phương pháp. Các đề luyện viết chấm bằng lựa chọn phương án. Phạm vi 2B là bài tập văn bản. 22 chuyên đề chỉ luyện nghe hoặc nói dành cho đợt có âm thanh.

Vào **Khám phá**, chọn môn, lộ trình và chuyên đề. Bài luyện tập không giới hạn thời gian hoặc lượt làm. Đáp án và lời giải mở sau khi người học nộp bài.

## Căn cứ biên soạn

- Chương trình phổ thông và Ngữ văn đối chiếu [Chương trình giáo dục phổ thông 2018](https://ahs.siu.edu.vn/wp-content/uploads/2024/11/thong-tu-32-2018-tt-bgddt-ban-hanh-chuong-trinh-giao-duc-pho-thong-moi-1.pdf).
- Toán và khoa học tham khảo OpenStax về [giải tích](https://openstax.org/books/calculus-volume-1/pages/5-key-concepts), [xác suất](https://openstax.org/books/introductory-statistics-2e/pages/3-3-two-basic-rules-of-probability), [vật lý](https://openstax.org/details/books/physics), [hóa học](https://openstax.org/details/books/chemistry-2e) và [sinh học](https://openstax.org/details/books/biology-2e).
- Lịch sử và Địa lý đối chiếu [Bảo tàng Lịch sử Quốc gia](https://baotanglichsu.vn/), [danh mục di sản của UNESCO](https://whc.unesco.org/en/statesparties/vn) và [tài liệu kiến tạo mảng của National Geographic](https://education.nationalgeographic.org/resource/resource-library-plate-tectonics/). Số liệu bài tính được xây dựng cho mục đích luyện tập.
- Triết học tham khảo Stanford Encyclopedia of Philosophy về [duy lý và kinh nghiệm luận](https://plato.stanford.edu/entries/rationalism-empiricism/) và [đạo đức học bổn phận](https://plato.stanford.edu/entries/ethics-deontological/).
- Ngoại ngữ đối chiếu [British Council](https://learnenglish.britishcouncil.org/free-resources/grammar), [IELTS](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing), [ETS TOEIC](https://www.ets.org/toeic/about/listening-reading.html), [JLPT](https://www.jlpt.jp/e/about/levelsummary.html), [TOPIK](https://www.niied.go.kr/web/NIIED/contents/niiedEng/eng_topikOverview) và [HSK](https://www.chinesetest.cn/HSK?lang=en). Đề là bài luyện tập tự biên soạn theo lộ trình QuizHub.

## Xuất bản và kiểm tra

PGlite kiểm tra đủ 384 đề và 4.746 khóa đáp án cùng lời giải. Hai lượt nộp trên mỗi đề, đúng toàn bộ và sai toàn bộ, cho điểm lần lượt 10 và 0. API bắt đầu bài không gửi khóa đáp án. API kết quả mở lời giải cho người nộp. Các lô nhập lại bị chặn theo lộ trình và chuyên đề.

Supabase xác nhận 384 đề công khai cho 12 môn, 4.746 câu có đáp án và lời giải, cùng 39 ngữ liệu. Đã đối chiếu nội dung câu hỏi, phương án, đáp án và lời giải của từng đề với tệp nguồn qua mã băm. API công khai trả đủ 384 đề theo chuyên đề và xác nhận 24 đề đợt 2A với các mã đề đã công bố.

Lô 01 được nhập qua SQL Editor. Năm lô sau được nhập qua Supabase CLI. Mỗi lô kiểm tra mã băm và số lượng câu trước khi lưu. Tệp nguồn và câu lệnh có đáp án lưu riêng tại `/Users/minhpt/Documents/QuizHub-2B`.

| Tệp      | Nội dung bổ sung                   | Đề cộng dồn | Câu cộng dồn |
| -------- | ---------------------------------- | ----------: | -----------: |
| `02.sql` | Hóa học, Sinh học                  |         142 |        1.566 |
| `03.sql` | Ngữ văn, Lịch sử                   |         193 |        2.171 |
| `04.sql` | Địa lý, Triết học                  |         235 |        2.705 |
| `05.sql` | Tiếng Anh                          |         300 |        3.580 |
| `06.sql` | Tiếng Nhật, Tiếng Hàn, Tiếng Trung |         384 |        4.746 |

Chạy `node /Users/minhpt/Documents/QuizHub-2B/verify-hosted.mjs` sau khi nhập để đối chiếu danh mục công khai, số câu và bộ lọc lộ trình bằng khóa công khai của dự án.

# Đề thử nghe và nói QuizHub

Xem [kho đầy đủ 44 đề nghe và nói](AUDIO_LIBRARY.md) sau đợt mở rộng.

Đã xuất bản trên Supabase ngày 15/12/2026. Mở các liên kết khi chạy phiên bản QuizHub mới ở localhost với dự án Supabase hiện tại. Tìm đề trong **Khám phá → Môn học → Lộ trình → Chuyên đề**.

| Đề thử                                                                                      |   Nội dung |             Audio |
| ------------------------------------------------------------------------------------------- | ---------: | ----------------: |
| [IELTS Listening](http://localhost:5173/quiz/13acb78c-9d2f-4493-880c-dd8af44eb619)          |     20 câu |       4 đoạn nghe |
| [JLPT N5 Nghe hiểu](http://localhost:5173/quiz/a44bbad3-6b58-4f42-a037-516d5327f70e)        |     10 câu |       7 đoạn nghe |
| [TOPIK II cấp 4 Nghe hiểu](http://localhost:5173/quiz/a416aa20-b500-420a-9e47-43195d34ee75) |     12 câu |       4 đoạn nghe |
| [HSK 4 Nghe hiểu](http://localhost:5173/quiz/02c34061-8ecc-4fdf-ad52-93bf8abd3757)          |     12 câu |       4 đoạn nghe |
| [IELTS Speaking](http://localhost:5173/quiz/a5b9c7a3-61d0-49b5-8b03-af156e90b904)           | 7 nhiệm vụ | 7 câu hỏi thu sẵn |

## Làm bài

- **Nghe** cho phát lại theo nhóm câu. Supabase chấm trên thang 10 và trả đáp án, lời giải cùng bản chép lời có mốc thời gian sau khi nộp. IELTS Listening có thêm câu điền với các dạng trả lời được chấp nhận. Audio dùng giọng tổng hợp tiếng Anh, Nhật, Hàn và Trung với kịch bản do QuizHub biên soạn. Tiếng Anh, Nhật và Hàn dùng Supertonic 3. Tiếng Trung dùng MeloTTS.
- **Nói** gồm 3 câu ngắn, 1 thẻ chủ đề và 3 câu thảo luận. Có đồng hồ chuẩn bị cho thẻ chủ đề, giới hạn thời lượng từng câu, nghe lại, lưu, tải lại và xóa bản ghi. Lưu đủ 7 nhiệm vụ để mở bài nói tham khảo và hướng dẫn tự đánh giá theo bốn tiêu chí. Điểm tự động chỉ áp dụng cho các đề nghe trong đợt thử.
- Sau khi ghi âm, hãy lưu trước khi rời trang. Khi lưu lỗi, nút lưu có thể thử lại trên bản ghi đang mở. Micrô cần trình duyệt hỗ trợ ghi âm trên localhost hoặc HTTPS.

## Dữ liệu và kiểm tra

- Bản migration ghi audio theo mã nhóm câu của phiên bản đã xuất bản. Supabase Storage phục vụ 26 file đề bài. Bản ghi của người học lưu trong bucket riêng và chính sách truy cập gắn với tài khoản và nhiệm vụ. Đáp án, bản chép lời và bài nói tham khảo lấy qua RPC đúng quyền.
- Đã đối chiếu 5 đề bằng API công khai theo lộ trình và kiểm tra mã SHA-256 của cả 26 file tải từ Supabase. Đợt 2B vẫn có 384 đề. Trên hosted, 4 lượt nộp đúng toàn bộ và 4 lượt sai toàn bộ đạt 10 và 0 điểm theo dự kiến. Các lượt kiểm tra được hoàn tác trong giao dịch. Cơ sở dữ liệu thử nghiệm xác nhận toàn bộ 54 đáp án và lời giải cùng quyền sở hữu bản ghi nói.
- Playwright kiểm tra phát hiện audio, mở bản chép lời sau khi nộp, ghi âm bằng MediaRecorder, thử lưu lại sau lỗi mạng và mở hướng dẫn sau khi lưu. Toàn bộ 20 ca kiểm thử phòng thi đạt trên Chromium desktop và Chromium với viewport di động.
- Tệp nguồn audio, dữ liệu và SQL nhập nằm ngoài repo tại `/Users/minhpt/Documents/QuizHub-Audio-Pilot`. Phiên bản giao diện mới đã build cục bộ. Website đang phục vụ bản giao diện cũ sẽ cần bản build mới để hiện nút phát audio và luồng thu âm.

Tham chiếu [IELTS Listening](https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-listening), [IELTS Speaking](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking), [JLPT](https://ns.jlpt.jp/sp/e/guideline/testsections.html), [TOPIK](https://www.niied.go.kr/web/niied/contents/niied_topik) và [HSK 3.0](https://www.chinesetest.cn/hsk?lang=cn).

Công cụ tạo giọng và giấy phép mô hình được ghi tại [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) và [MeloTTS](https://huggingface.co/myshell-ai/MeloTTS-Chinese).

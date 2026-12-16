-- Reference data only. Re-running fills missing slugs without overwriting admin edits.
insert into public.categories(name, slug, description, icon_key, sort_order) values
  ('Ngoại ngữ', 'ngoai-ngu', 'Học và luyện tập ngôn ngữ.', 'languages', 1),
  ('Khoa học tự nhiên', 'khoa-hoc-tu-nhien', 'Khám phá toán học và thế giới tự nhiên.', 'flask', 3),
  ('Khoa học xã hội', 'khoa-hoc-xa-hoi', 'Ngữ văn, lịch sử, địa lý và triết học.', 'globe', 4)
on conflict (slug) do nothing;

insert into public.subjects(category_id, name, slug, description, sort_order)
select c.id, v.name, v.slug, v.description, v.sort_order
from (values
  ('ngoai-ngu', 'Tiếng Anh', 'tieng-anh', 'Ngữ pháp, từ vựng và đọc hiểu.', 1),
  ('ngoai-ngu', 'Tiếng Trung', 'tieng-trung', 'Luyện phiên âm, nhận biết chữ Hán và đặt câu.', 2),
  ('ngoai-ngu', 'Tiếng Nhật', 'tieng-nhat', 'Học các bảng chữ và mẫu câu tiếng Nhật.', 3),
  ('ngoai-ngu', 'Tiếng Hàn', 'tieng-han', 'Luyện chữ Hàn, từ vựng và cấu trúc câu.', 4),
  ('khoa-hoc-tu-nhien', 'Toán học', 'toan-hoc', 'Đại số và hình học.', 1),
  ('khoa-hoc-tu-nhien', 'Vật lý', 'vat-ly', 'Khám phá chuyển động, điện và ánh sáng.', 2),
  ('khoa-hoc-tu-nhien', 'Hóa học', 'hoa-hoc', 'Từ cấu tạo nguyên tử đến các hợp chất vô cơ và hữu cơ.', 3),
  ('khoa-hoc-tu-nhien', 'Sinh học', 'sinh-hoc', 'Tìm hiểu tế bào, quy luật di truyền và hệ sinh thái.', 4),
  ('khoa-hoc-xa-hoi', 'Lịch sử', 'lich-su', 'Tìm hiểu những dấu mốc lịch sử.', 1),
  ('khoa-hoc-xa-hoi', 'Địa lý', 'dia-ly', 'Thiên nhiên và con người.', 2),
  ('khoa-hoc-xa-hoi', 'Ngữ văn', 'ngu-van', 'Đọc hiểu văn bản, tìm hiểu tác phẩm và luyện viết.', 3),
  ('khoa-hoc-xa-hoi', 'Triết học', 'triet-hoc', 'Khám phá các trường phái triết học, nhận thức và đạo đức.', 4)
) v(category_slug, name, slug, description, sort_order)
join public.categories c on c.slug = v.category_slug
on conflict (slug) do nothing;

insert into public.topics(subject_id, name, slug)
select s.id, v.name, v.slug
from (values
  ('tieng-anh', 'Ngữ pháp', 'ngu-phap'),
  ('tieng-anh', 'Từ vựng', 'tu-vung'),
  ('tieng-anh', 'Đọc hiểu', 'doc-hieu'),
  ('tieng-trung', 'Phiên âm Pinyin', 'phien-am-pinyin'),
  ('tieng-trung', 'Chữ Hán', 'chu-han'),
  ('tieng-trung', 'Ngữ pháp', 'ngu-phap'),
  ('tieng-nhat', 'Hiragana và Katakana', 'hiragana-va-katakana'),
  ('tieng-nhat', 'Kanji', 'kanji'),
  ('tieng-nhat', 'Ngữ pháp', 'ngu-phap'),
  ('tieng-han', 'Bảng chữ cái Hangul', 'bang-chu-cai-hangul'),
  ('tieng-han', 'Từ vựng', 'tu-vung'),
  ('tieng-han', 'Ngữ pháp', 'ngu-phap'),
  ('toan-hoc', 'Đại số', 'dai-so'),
  ('toan-hoc', 'Hình học', 'hinh-hoc'),
  ('toan-hoc', 'Xác suất và thống kê', 'xac-suat-va-thong-ke'),
  ('vat-ly', 'Cơ học', 'co-hoc'),
  ('vat-ly', 'Điện học', 'dien-hoc'),
  ('vat-ly', 'Quang học', 'quang-hoc'),
  ('hoa-hoc', 'Cấu tạo nguyên tử', 'cau-tao-nguyen-tu'),
  ('hoa-hoc', 'Hóa vô cơ', 'hoa-vo-co'),
  ('hoa-hoc', 'Hóa hữu cơ', 'hoa-huu-co'),
  ('sinh-hoc', 'Tế bào', 'te-bao'),
  ('sinh-hoc', 'Di truyền học', 'di-truyen-hoc'),
  ('sinh-hoc', 'Sinh thái học', 'sinh-thai-hoc'),
  ('lich-su', 'Lịch sử Việt Nam', 'lich-su-viet-nam'),
  ('lich-su', 'Lịch sử thế giới', 'lich-su-the-gioi'),
  ('lich-su', 'Các nền văn minh cổ đại', 'cac-nen-van-minh-co-dai'),
  ('dia-ly', 'Địa lý Việt Nam', 'dia-ly-viet-nam'),
  ('dia-ly', 'Địa lý thế giới', 'dia-ly-the-gioi'),
  ('dia-ly', 'Bản đồ và biểu đồ', 'ban-do-va-bieu-do'),
  ('ngu-van', 'Đọc hiểu', 'doc-hieu'),
  ('ngu-van', 'Văn học Việt Nam', 'van-hoc-viet-nam'),
  ('ngu-van', 'Viết văn nghị luận', 'viet-van-nghi-luan'),
  ('triet-hoc', 'Lịch sử triết học', 'lich-su-triet-hoc'),
  ('triet-hoc', 'Nhận thức luận', 'nhan-thuc-luan'),
  ('triet-hoc', 'Đạo đức học', 'dao-duc-hoc')
) v(subject_slug, name, slug)
join public.subjects s on s.slug = v.subject_slug
on conflict (subject_id, slug) do nothing;

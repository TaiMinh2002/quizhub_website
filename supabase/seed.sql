-- Non-sensitive taxonomy only. Idempotent; preserves existing admin edits.
insert into public.categories(name,slug,description,icon_key,sort_order) values
 ('Ngoại ngữ','ngoai-ngu','Học và luyện tập ngôn ngữ.','languages',1),
 ('Công nghệ thông tin','cong-nghe-thong-tin','Lập trình và tư duy công nghệ.','code',2),
 ('Khoa học tự nhiên','khoa-hoc-tu-nhien','Khám phá toán học và thế giới tự nhiên.','flask',3),
 ('Khoa học xã hội','khoa-hoc-xa-hoi','Lịch sử và địa lý.','globe',4)
 on conflict(slug) do nothing;
insert into public.subjects(category_id,name,slug,description,sort_order)
select c.id,v.name,v.slug,v.description,v.sort_order from (values
 ('ngoai-ngu','Tiếng Anh','tieng-anh','Ngữ pháp, từ vựng và đọc hiểu.',1),
 ('cong-nghe-thong-tin','Java','java','Ngôn ngữ Java và lập trình hướng đối tượng.',1),
 ('cong-nghe-thong-tin','JavaScript','javascript','Kiến thức JavaScript nền tảng.',2),
 ('khoa-hoc-tu-nhien','Toán học','toan-hoc','Đại số và hình học.',1),
 ('khoa-hoc-xa-hoi','Lịch sử','lich-su','Tìm hiểu những dấu mốc lịch sử.',1),
 ('khoa-hoc-xa-hoi','Địa lý','dia-ly','Thiên nhiên và con người.',2)
) v(category_slug,name,slug,description,sort_order) join public.categories c on c.slug=v.category_slug
on conflict(slug) do nothing;
insert into public.topics(subject_id,name,slug)
select s.id,v.name,v.slug from (values ('tieng-anh','Ngữ pháp','ngu-phap'),('java','Lập trình hướng đối tượng','oop'),('javascript','ES6','es6'),('toan-hoc','Đại số','dai-so')) v(subject_slug,name,slug)
join public.subjects s on s.slug=v.subject_slug on conflict(subject_id,slug) do nothing;

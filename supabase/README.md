# Supabase hosted schema

Thư mục này giữ 31 migration SQL và danh mục mặc định gồm 12 môn cho QuizHub. Tệp `retire-expanded-catalog.sql` chỉ dùng để thu gọn danh mục cũ theo hướng dẫn thiết lập. Không có Docker/local stack config hoặc yêu cầu Supabase CLI.

Lệnh `npm run db:bundle` tạo hai tệp SQL. Dùng `artifacts/hosted-bootstrap.sql` để cài mới trên dự án hosted trống đã được cho phép. Dùng riêng `artifacts/quizhub-study-paths.sql` để nâng cấp dự án đã có 7 migration và 12 môn theo [hướng dẫn](../docs/SETUP_SUPABASE.md). Xem [lộ trình ôn tập](../docs/STUDY_PATHS.md) để biết phạm vi của `study_paths.sql`.

Khi cài mới, kiểm tra tệp trước khi chạy một lần trong SQL Editor. Tạo Auth user sau khi cài schema. Không chạy bundle lại trên database đã có dữ liệu.

Xem [hướng dẫn hosted/email-password](../docs/SETUP_SUPABASE.md). URL và publishable key đặt trong root `.env.local`, không đặt credential trong thư mục này. SDK `@supabase/supabase-js` vẫn cần cho frontend. Migration/seed không tự chuyển dữ liệu local cũ.

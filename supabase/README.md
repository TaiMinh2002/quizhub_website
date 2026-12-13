# Supabase hosted schema

Thư mục này chỉ giữ 7 migration SQL và taxonomy seed cho QuizHub. Không có Docker/local stack config hoặc yêu cầu Supabase CLI.

Chạy `npm run db:bundle` tạo `artifacts/hosted-bootstrap.sql`; review rồi chạy một lần trong SQL Editor của project hosted trống được cho phép. Tạo Auth user sau khi cài schema. Không chạy bundle lại trên database đã có dữ liệu.

Xem [hướng dẫn hosted/email-password](../docs/SETUP_SUPABASE.md). URL và publishable key đặt trong root `.env.local`, không đặt credential trong thư mục này. SDK `@supabase/supabase-js` vẫn cần cho frontend. Migration/seed không tự chuyển dữ liệu local cũ.

# Thiết lập Supabase

**Trạng thái:** repository chưa có Supabase SDK, `supabase/config.toml`, migration, `.env.example` hoặc OAuth code. Hướng dẫn này là checklist cho lúc Phase 0–1 được triển khai; không thể dùng để xác nhận kết nối hiện nay. Xem [mục 16 của plan](../QUIZHUB_PROJECT_PLAN.md).

## Môi trường local

1. Cài Supabase CLI và Docker theo tài liệu chính thức nếu dùng local stack.
2. Sau khi đã có `supabase/` và migration, chạy `supabase start`, `supabase status`, rồi `supabase db reset` **chỉ trên local** để áp migration/seed từ database trống.
3. Khi frontend đã dùng Supabase, tạo `.env.local` từ `.env.example` và điền URL cùng publishable key của môi trường local. Không điền service-role key vào biến `VITE_`.
4. Chạy `npm run dev`; kiểm tra catalog/auth/RPC trên local theo [TEST_PLAN.md](TEST_PLAN.md). Nếu CLI/Docker hoặc config chưa có, ghi blocker vào [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Project hosted và Google OAuth

Các bước sau chỉ thực hiện khi chủ dự án cung cấp hoặc cho phép project phù hợp:

1. Tạo/chọn Supabase Free project; lưu DB password bên ngoài repository. Kiểm tra hạn mức/gói tại thời điểm thực hiện.
2. Review migration và RLS/grants trên local trước. Chỉ apply lên remote sau khi được cho phép; ghi migration đã áp để tránh drift.
3. Tạo Google OAuth Web Client; cấu hình redirect URI do Supabase Auth provider hiển thị. Giữ Google client secret trong dashboard/provider, không đưa vào Vite.
4. Đăng ký chính xác URL `/auth/callback` của local và site triển khai trong Supabase redirect allowlist; kiểm tra login/logout bằng tài khoản được phép.
5. Bootstrap admin đầu tiên bằng thao tác SQL đặc quyền có kiểm soát khi migration tương ứng tồn tại. Không tạo endpoint public hoặc hardcode email/password admin.

Chưa có credential hay project remote nào được xác minh trong repository. Không chạy test hoặc migration trên production chỉ để hoàn tất checklist tài liệu.

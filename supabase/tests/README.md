# Kiểm thử database

`npm run test:db` áp migration/seed vào PGlite và kiểm tra quyền, RPC, snapshot/attempt/grading/classroom/moderation. Không cần Docker, không chứng minh hosted Auth/PostgREST hay race thực.

Bộ JWT/race cũ trong `tests/integration/` và live UI trong `tests/e2e-local/` được giữ làm hồi quy tham khảo, chỉ cho localhost và đã gỡ scripts/config runtime. Không trỏ chúng lên hosted vì có tạo/xóa fixture và operator SQL. Guard localhost vẫn cần được giữ.

Hosted smoke dùng tài khoản được phép theo [SETUP_SUPABASE.md](../../docs/SETUP_SUPABASE.md). `npm run check:hosted` chỉ đọc Auth Email/taxonomy; pass không chứng minh login hoặc RLS toàn bộ.

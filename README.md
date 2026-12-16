# QuizHub

Nền tảng tạo đề và làm bài bằng React/Vite và **Supabase hosted**, đăng nhập email/mật khẩu. Không cần Docker hoặc Supabase CLI để chạy ứng dụng. Đã triển khai code Phase0–6; hosted login và nghiệp vụ cần kiểm tra trên project đích sau khi cấu hình, xem [IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## Thiết lập

1. Trong Supabase Dashboard của project, lấy **Project URL** ở **Connect** và **publishable key** (`sb_publishable_…`) ở **Settings → API Keys**.
2. Điền hai biến trong `.env.local` theo `.env.example`. Chỉ dùng thông tin public, không đặt secret/service-role key vào `VITE_`.
3. Chạy `npm ci` và `npm run db:bundle`. Review `artifacts/hosted-bootstrap.sql`, chạy một lần trong SQL Editor của **project trống được cho phép**, trước khi tạo Auth users.
4. Bật Email provider và Allow new users to sign up trong Authentication. Người dùng tự đăng ký tại `/register`, xác nhận email theo policy rồi đăng nhập tại `/login`. `/forgot-password` gửi liên kết đặt lại mật khẩu. Người đã đăng nhập có thể đổi mật khẩu trong hồ sơ. Cấu hình redirect và SMTP theo hướng dẫn setup.
5. Chạy `npm run check:hosted`, rồi `npm run dev`. Mở URL Vite in ra và vào `/login`.

Chi tiết từng bước, cấp admin đầu tiên và xử lý lỗi tại [SETUP_SUPABASE.md](docs/SETUP_SUPABASE.md). Thay URL/key không tự cài bảng/RPC hoặc chuyển dữ liệu cũ.

## Lệnh phát triển

| Lệnh | Mục đích |
| --- | --- |
| `npm ci` | Cài dependency theo lockfile |
| `npm run dev` | Chạy frontend Vite |
| `npm run lint` / `npm test` | ESLint / Vitest |
| `npm run test:db` | 17 kịch bản PostgreSQL nhúng, không Docker |
| `npm run test:query-plan` | EXPLAIN/PGlite trên dữ liệu tổng hợp |
| `npm run test:local-config` | Hồi quy guard fixture localhost, không chạy stack |
| `npm run test:e2e` | Browser foundation desktop/mobile |
| `npm run test:e2e:authoring` / `test:e2e:exam` | Soạn đề / runner với HTTP fixtures |
| `npm run test:e2e:tools` / `test:e2e:classroom` / `test:e2e:moderation` | Feature browser với fixtures |
| `npm run test:production` | CSP/lazy chunks/deep links từ bản build với backend fixtures |
| `npm run build` / `npm run check:build` | Build / quét credential, CSP và lazy imports |
| `npm run preview` | Xem bản build |
| `npm run db:bundle` | Tạo SQL khởi tạo hosted, không kết nối DB |
| `npm run check:hosted` | Chẩn đoán chỉ đọc Auth Email và taxonomy |

Browser tests cần `npx playwright install chromium`. Các test fixture/PGlite không chứng minh hosted Auth/RLS hoạt động; nghiệm thu bằng hai tài khoản thật trên project được phép. Bộ test tích hợp cũ trong `tests/integration/`, `tests/e2e-local/` và load harness được giữ làm bằng chứng/hồi quy tham khảo, không nằm trong scripts chạy stack và vẫn chặn remote. Không trỏ chúng vào hosted.

## Cấu trúc

- `src/app/`: router/providers; `src/features/`: auth, tác giả, thi, lớp học, quản trị.
- `src/components/`: UI/layout; `src/lib/`: Supabase client/env; `src/styles/`: theme.
- `supabase/migrations/`, `supabase/seed.sql`: schema/RPC/RLS và taxonomy.
- `tests/`: unit, SQL nhúng, browser fixtures và kiểm thử tích hợp lịch sử.

Hướng dẫn contributor: [AGENTS.md](AGENTS.md), [PROJECT_RULES.md](docs/PROJECT_RULES.md). Đặc tả: [plan](QUIZHUB_PROJECT_PLAN.md), [API](docs/API.md), [schema](docs/SCHEMA.md), [bảo mật](docs/SECURITY.md), [deploy](docs/DEPLOYMENT.md).

Cấu hình local cũ đã được sao lưu riêng ngoài repository. Dữ liệu user/đề/kết quả trong Docker cũ chưa chuyển sang hosted hoặc bị xóa; [đề mẫu local](docs/SAMPLE_QUIZ.md) là lịch sử, không tự xuất hiện trên project mới. Không có remote migration hoặc deployment nào được thực hiện chỉ bằng các lệnh chuẩn bị trên.

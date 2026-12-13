# Repository Guidelines

## Nguồn yêu cầu và cách làm việc

Đọc `QUIZHUB_PROJECT_PLAN.md`, code hiện tại và `docs/IMPLEMENTATION_STATUS.md` trước khi sửa. Plan là đặc tả chính; [quy tắc dự án](docs/PROJECT_RULES.md) tóm tắt ràng buộc. Triển khai Phase 0–6 theo thứ tự, chỉ ghi hoàn thành khi có code và kiểm thử. Cập nhật status sau mỗi phase; không báo placeholder hoặc mock là tính năng đã chạy.

## Cấu trúc repository

`src/app/` chứa router/providers; `src/features/` nhóm trang theo nghiệp vụ; `src/components/` chứa layout/UI/feedback; `src/styles/globals.css` chứa theme. Supabase client/env ở `src/lib/`, theme store ở `src/stores/`. Migration ở `supabase/migrations/`, không có cấu hình Docker/local runtime; hosted setup ở `docs/SETUP_SUPABASE.md`, test frontend/E2E ở `tests/`. Chỉ tạo module khi cần.

## Lệnh phát triển và kiểm tra

`npm ci` cài dependency; `npm run dev` chạy Vite; `npm run lint`, `npm test`, `npm run build` và `npm run check:build` kiểm tra frontend/bundle. `test:e2e` và các biến thể authoring/exam/tools/classroom/moderation dùng HTTP fixtures; `test:production` kiểm tra artifact/CSP. `test:db` chạy SQL/PGlite, `test:query-plan` kiểm tra EXPLAIN nhúng, `test:local-config` giữ guard hồi quy cho fixture cũ, đều không cần Docker. `db:bundle` chỉ tạo SQL cài mới hosted; `check:hosted` chỉ đọc Email settings/taxonomy bằng publishable key. Không còn scripts chạy stack/load/integration local. Bộ integration/fixture cũ vẫn chặn remote; không đổi guard để chạy chúng trên hosted. Ghi kết quả thực và blocker vào status.

## Quy ước code và kiểm thử

Frontend dùng JavaScript/JSX, thụt đầu dòng 2 dấu cách, nháy đơn, không dấu chấm phẩy theo code hiện tại. Component dùng PascalCase (`QuizCard.jsx`), hook bắt đầu bằng `use`, hàm/biến dùng camelCase. Dùng CSS variables cho màu và spacing. `eslint.config.js` bật JavaScript recommended, React Hooks và Vite refresh rules.

Kiểm thử dùng Vitest/React Testing Library, Playwright và PGlite; hosted Auth/RLS cần smoke bằng tài khoản được phép. Đặt test gần feature hoặc trong `tests/`, tên `*.test.js`/`*.test.jsx`. Kiểm tra RLS/RPC bằng các user khác nhau. Chưa có ngưỡng coverage.

## Commit và pull request

Lịch sử hiện có commit khởi tạo `create project`, chưa đủ để suy ra convention ổn định. Dùng subject ngắn, dạng mệnh lệnh, ví dụ `Add quiz editor validation`. PR cần mô tả thay đổi, issue/phase liên quan, lệnh và kết quả, ảnh chụp UI, migration hoặc bước cấu hình.

## Bảo mật và thao tác bên ngoài

Moderation theo `docs/MODERATION.md`, không trả key cho staff, không xóa revocation events còn áp dụng; vận hành theo `docs/OPERATIONS.md`. Classroom giữ scope, version và release policy theo `docs/CLASSROOM.md`; shared actor/quiz access locks trước class rồi attempt; hide/suspend dùng exclusive access lock trước row mutation. Excel/charts phải lazy-load; xem `docs/TOOLS.md` về import receipts và export đúng quyền. Không hardcode answer key hoặc chấm điểm chính thức trong frontend; chỉ trả đáp án qua RPC editor/review khi được phép. Không đưa secret hay service-role key vào biến `VITE_`. Phân quyền, deadline và chấm điểm nằm ở Supabase SQL/RPC, với RLS và privilege tối thiểu. Không chạy migration remote, push hoặc deploy khi chưa được chủ dự án cho phép. Xem [SECURITY.md](docs/SECURITY.md).

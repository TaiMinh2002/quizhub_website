# Repository Guidelines

## Nguồn yêu cầu và cách làm việc

Đọc `QUIZHUB_PROJECT_PLAN.md`, code hiện tại và `docs/IMPLEMENTATION_STATUS.md` trước khi sửa. Plan là đặc tả chính; [quy tắc dự án](docs/PROJECT_RULES.md) tóm tắt ràng buộc. Triển khai Phase 0–6 theo thứ tự, chỉ ghi hoàn thành khi có code và kiểm thử. Cập nhật status sau mỗi phase; không báo placeholder hoặc mock là tính năng đã chạy.

## Cấu trúc repository

Hiện có React/Vite starter: `src/main.jsx` mount `src/App.jsx`; CSS ở `src/index.css` và `src/App.css`; ảnh ở `src/assets/`, file tĩnh ở `public/`. Mã mới nhóm theo feature trong `src/features/`; migration SQL ở `supabase/migrations/`; test ở `tests/`; tài liệu ở `docs/`. Chỉ tạo thư mục khi cần.

## Lệnh phát triển và kiểm tra

`npm ci` cài dependency theo lockfile; `npm run dev` chạy Vite; `npm run lint` chạy ESLint; `npm run build` tạo `dist/`; `npm run preview` kiểm tra bản build. Chưa có `npm test`: thêm script cùng test framework khi viết test đầu tiên. Trước khi kết thúc phase, chạy mọi lệnh lint/test/build khả dụng và ghi kết quả thật.

## Quy ước code và kiểm thử

Frontend dùng JavaScript/JSX, thụt đầu dòng 2 dấu cách, nháy đơn, không dấu chấm phẩy theo code hiện tại. Component dùng PascalCase (`QuizCard.jsx`), hook bắt đầu bằng `use`, hàm/biến dùng camelCase. Dùng CSS variables cho màu và spacing. `eslint.config.js` bật JavaScript recommended, React Hooks và Vite refresh rules.

Plan dự kiến Vitest/React Testing Library, Playwright và Supabase local. Đặt test gần feature hoặc trong `tests/`, tên `*.test.js`/`*.test.jsx`. Kiểm tra RLS/RPC bằng các user khác nhau. Chưa có ngưỡng coverage.

## Commit và pull request

Checkout không có Git metadata để suy ra commit convention. Dùng subject ngắn, dạng mệnh lệnh, ví dụ `Add quiz editor validation`. PR cần mô tả thay đổi, issue/phase liên quan, lệnh và kết quả, ảnh chụp UI, migration hoặc bước cấu hình.

## Bảo mật và thao tác bên ngoài

Không hardcode answer key hoặc chấm điểm chính thức trong frontend; chỉ trả đáp án qua RPC editor/review khi được phép. Không đưa secret hay service-role key vào biến `VITE_`. Phân quyền, deadline và chấm điểm nằm ở Supabase SQL/RPC, với RLS và privilege tối thiểu. Không chạy migration remote, push hoặc deploy khi chưa được chủ dự án cho phép. Xem [SECURITY.md](docs/SECURITY.md).

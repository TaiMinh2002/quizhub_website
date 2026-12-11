# QuizHub

QuizHub là dự án nền tảng tạo, chia sẻ và làm bài trắc nghiệm đa lĩnh vực bằng React và Supabase. [Đặc tả dự án](QUIZHUB_PROJECT_PLAN.md) mô tả phạm vi, kiến trúc và các cổng nghiệm thu theo Phase 0–6.

> **Trạng thái hiện tại:** repository mới có ứng dụng mẫu React/Vite. Chưa có luồng QuizHub, kết nối Supabase, migration, OAuth hoặc bộ kiểm thử. Xem [tiến độ triển khai](docs/IMPLEMENTATION_STATUS.md) trước khi bắt đầu công việc.

## Chạy ứng dụng hiện tại

Cần Node.js và npm tương thích với phiên bản Vite trong `package-lock.json`.

```bash
npm ci
npm run dev
```

Mở địa chỉ do Vite in ra trong terminal. Các lệnh đang có:

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Chạy development server |
| `npm run lint` | Kiểm tra JavaScript/JSX bằng ESLint |
| `npm run build` | Tạo bản static trong `dist/` |
| `npm run preview` | Xem thử bản build trên máy local |

Chưa có lệnh `npm test`. Không dùng màn hình mẫu hoặc dữ liệu giả làm bằng chứng tính năng đã hoàn thành.

## Cấu trúc hiện tại

- `src/main.jsx`, `src/App.jsx`: điểm vào và giao diện mẫu.
- `src/index.css`, `src/App.css`: CSS hiện tại; `src/assets/` và `public/`: tài nguyên ảnh/SVG.
- `QUIZHUB_PROJECT_PLAN.md`: yêu cầu chính; `docs/IMPLEMENTATION_STATUS.md`: tình trạng thực tế.

Các thư mục `src/features/`, `supabase/`, `tests/` trong plan chỉ được tạo khi triển khai. Frontend dùng JavaScript/JSX; Supabase SQL/RPC sẽ xử lý phân quyền, thời gian và chấm điểm. Không có backend Node riêng theo thiết kế.

## Tài liệu cho người đóng góp

- [Quy tắc dự án](docs/PROJECT_RULES.md) và [hướng dẫn contributor/agent](AGENTS.md).
- [Schema dự kiến](docs/SCHEMA.md), [hợp đồng API dự kiến](docs/API.md), [bảo mật](docs/SECURITY.md).
- [Thiết lập Supabase](docs/SETUP_SUPABASE.md), [triển khai](docs/DEPLOYMENT.md), [kế hoạch kiểm thử](docs/TEST_PLAN.md).

Các tài liệu thiết kế trên là định hướng từ plan, chưa xác nhận bằng migration hoặc mã nguồn. Khi triển khai, cập nhật tài liệu cùng code và ghi lệnh kiểm tra cùng kết quả thật vào `docs/IMPLEMENTATION_STATUS.md`.

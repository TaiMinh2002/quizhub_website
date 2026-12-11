# Trạng thái triển khai

Cập nhật: 11/12/2026. Đối chiếu với [QUIZHUB_PROJECT_PLAN.md](../QUIZHUB_PROJECT_PLAN.md). Tài liệu này ghi trạng thái repository, không suy diễn từ checklist thiết kế.

## Tổng quan

| Phase | Trạng thái | Bằng chứng hiện có |
| --- | --- | --- |
| 0 — Repository và UI nền tảng | Đang thực hiện | React/Vite starter, npm scripts cơ bản, tài liệu khởi tạo |
| 1 — Auth, taxonomy, admin | Chưa bắt đầu | Chưa có Supabase SDK/migration/OAuth |
| 2 — Question bank và authoring | Chưa bắt đầu | Chưa có feature hoặc schema |
| 3 — Quiz runner và grading | Chưa bắt đầu | Chưa có attempt/RPC |
| 4 — Tools, history, community | Chưa bắt đầu | Chưa có feature |
| 5 — Classroom | Chưa bắt đầu | Chưa có feature |
| 6 — Moderation, quality, deploy | Chưa bắt đầu | Chưa có feature/deployment |

## Công việc tài liệu hiện tại

- Đã thay README mẫu bằng hướng dẫn trạng thái thật, lệnh hiện có và chỉ mục tài liệu.
- Đã cập nhật `AGENTS.md`; tạo `PROJECT_RULES.md`, `SCHEMA.md`, `API.md`, `SECURITY.md`, `SETUP_SUPABASE.md`, `DEPLOYMENT.md`, `TEST_PLAN.md` trong `docs/`.
- Không thay code ứng dụng, dependency hoặc migration. Các tài liệu schema/API/setup là thiết kế dự kiến, chưa có implementation.

## Kiểm tra

| Lệnh | Kết quả |
| --- | --- |
| `npm run lint` | Pass — ESLint exit 0 (11/12/2026) |
| `npm run build` | Pass — Vite 8.4.2 tạo `dist/` (11/12/2026) |
| `npm test` | Không có script trong `package.json` |
| Kiểm tra liên kết Markdown nội bộ | Pass — 10 file, 0 link thiếu (11/12/2026) |

## Blocker và việc tiếp theo

Phase 0 còn thiếu UI nền tảng, routing/state/data SDK, `.env.example`, test framework và quy trình migration Supabase local. Chưa có Supabase project/OAuth nào được xác minh; kiểm thử backend và đăng nhập thật chưa thể đánh dấu pass. Bước triển khai tiếp theo là hoàn thành Phase 0 theo plan, thêm code/test/migration và cập nhật bảng trên theo kết quả chạy thực tế.

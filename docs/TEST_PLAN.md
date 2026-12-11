# Kế hoạch kiểm thử

**Trạng thái:** chưa có framework, file test hoặc script `npm test`. Đây là kế hoạch dựa trên [mục 14 của plan](../QUIZHUB_PROJECT_PLAN.md), không phải kết quả test đã chạy.

## Tầng kiểm thử dự kiến

| Tầng | Công cụ dự kiến | Trọng tâm |
| --- | --- | --- |
| Unit/component | Vitest, React Testing Library | Validation 4 loại câu, timer/sync, form, keyboard, trạng thái loading/error |
| SQL/integration | Supabase local, SQL/pgTAP hoặc test qua Data API | Migration từ DB trống, RLS/grants, RPC, grading, locks, review release |
| E2E | Playwright | Luồng tác giả/người học/giáo viên, desktop/mobile, reload/offline |
| Manual | Browser + Google OAuth được cấu hình | Callback thật, accessibility và smoke test môi trường được phép |

Khi thêm công cụ, tạo script chạy một lần (`npm test`) và tài liệu hóa lệnh DB/E2E thực tế; không liệt kê lệnh chưa tồn tại như lệnh đang dùng.

## Ca nghiệm thu ưu tiên

- **Phase 1:** guest/member/admin không vượt quyền; member không sửa role/status; taxonomy mới xuất hiện không cần sửa source (T01–T09).
- **Phase 2:** tác giả tạo/publish đề 4 dạng; version cũ bất biến; key và bank riêng không lộ; mã hết hạn/rotate đúng (T10–T15).
- **Phase 3:** start đồng thời không vượt lượt; save conflict, reload, deadline server, submit idempotent, chấm điểm và release policy đúng (T16–T31).
- **Phase 4–6:** import/generator, gradebook đúng quyền, opt-in leaderboard, XSS, logout đổi user, moderation và responsive (T32–T45).

Mỗi case bảo mật phải chạy qua Data API với JWT của nhiều user khác nhau; kết nối bằng `postgres` hoặc `service_role` không chứng minh RLS. Kiểm thử remote/load chỉ trên môi trường được phép. Ghi lệnh, môi trường, kết quả pass/fail và blocker thật trong [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md); không đánh dấu case chưa chạy là pass.

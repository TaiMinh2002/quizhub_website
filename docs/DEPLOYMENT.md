# Triển khai static site

**Trạng thái:** chưa deploy. Bản build hiện tại chỉ là React/Vite starter; không phải QuizHub đã hoạt động. Hướng dẫn dưới đây dành cho Phase 6 sau khi các cổng nghiệm thu và bảo mật đã đạt. Chi tiết ở [mục 16.3 của plan](../QUIZHUB_PROJECT_PLAN.md).

## Điều kiện trước khi triển khai

- `npm run lint`, lệnh test khi đã có, `npm run build` và security tests đều pass; ghi kết quả vào [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).
- Supabase migration/RLS/RPC đã được kiểm chứng ở local hoặc test project; Google OAuth, callback và admin bootstrap được chuẩn bị có kiểm soát.
- Không có secret, key riêng tư, answer key hoặc dữ liệu test nhạy cảm trong bundle `dist/`.

## Cloudflare Pages Free (dự kiến)

1. Dùng build command `npm run build`, output directory `dist`, runtime Node tương thích Vite hiện tại.
2. Cấu hình `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` như public build config; không đặt secret ở biến `VITE_`.
3. Sau khi có URL site, thêm `/auth/callback` chính xác vào Supabase redirect allowlist. Kiểm tra OAuth trên URL thực.
4. Test refresh/deep link của SPA: `/quiz/:id`, `/attempt/:id`, `/auth/callback`; kiểm tra CSP, Referrer-Policy và HTTPS không phá API/Auth.
5. Smoke test tạo đề → publish → start/save/submit → result và quyền của user khác; ghi URL, ngày, môi trường và kết quả thật.

Không tự push, tạo tài nguyên tính phí, apply remote migration hoặc deploy production khi chưa được chủ dự án cho phép. Một `npm run build` thành công chỉ chứng minh bundle tạo được, không chứng minh backend hoặc OAuth hoạt động.

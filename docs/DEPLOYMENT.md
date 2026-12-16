# Triển khai static site

## Website QuizHub — 15/12/2026

Website đang chạy trên [Cloudflare Pages](https://quizhub-taiminh.pages.dev). Dự án Pages tên `quizhub-taiminh`, nhánh production `main`. Bản đầu được tải trực tiếp từ `dist` bằng Wrangler. Site URL và callback HTTPS cùng tên miền đã được cập nhật trong Supabase Auth. Kết quả kiểm thử trên URL công khai nằm trong [trạng thái triển khai](IMPLEMENTATION_STATUS.md#giao-diện-trên-cloudflare-pages--15122026).

## Cập nhật hosted/email-password — 13/12/2026

Dùng Supabase hosted và hai biến public trong `.env.example`, không Docker/CLI local. Cài schema trước user theo [SETUP_SUPABASE.md](SETUP_SUPABASE.md). Password login không cần Google client hoặc OAuth callback; tạo tài khoản email đã xác nhận, kiểm thử password login/profile/RLS và hai user riêng trước khi phát hành. Cần build lại sau đổi URL/key để CSP khớp project. Các gate Google/local bên dưới là lịch sử; hosted login, headers/HTTPS và nghiệp vụ trên project/site đích vẫn pending cho đến khi chạy thật.


**Trạng thái tại thời điểm 13/12/2026:** bản build Phase 0–6 đã có. Các bài kiểm thử JWT, race, load, live UI và khôi phục fixture trên Supabase local đã đạt. Ghi nhận Google OAuth ở môi trường local được lưu để tham chiếu. Chi tiết ở [mục 16.3 của plan](../QUIZHUB_PROJECT_PLAN.md).

## Điều kiện trước khi triển khai

- `npm run lint`, lệnh test khi đã có, `npm run build` và security tests đều pass; ghi kết quả vào [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).
- Supabase migration/RLS/RPC đã được kiểm chứng ở local hoặc test project; Google OAuth, callback và admin bootstrap được chuẩn bị có kiểm soát.
- Không có secret, key riêng tư, answer key hoặc dữ liệu test nhạy cảm trong bundle `dist/`.

## Cloudflare Pages Free

1. Dùng build command `npm run build`, output directory `dist`, runtime Node tương thích Vite hiện tại.
2. Cấu hình `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` như public build config; không đặt secret ở biến `VITE_`.
3. Sau khi có URL site, thêm `/auth/callback` chính xác vào Supabase redirect allowlist. Kiểm tra OAuth trên URL thực.
4. Test refresh/deep link của SPA: `/quiz/:id`, `/attempt/:id`, `/auth/callback`; kiểm tra CSP, Referrer-Policy và HTTPS không phá API/Auth.
5. Smoke test tạo đề → publish → start/save/submit → result và quyền của user khác; ghi URL, ngày, môi trường và kết quả thật.

Không tự push, tạo tài nguyên tính phí, apply remote migration hoặc deploy production khi chưa được chủ dự án cho phép. Một `npm run build` thành công chỉ chứng minh bundle tạo được, không chứng minh backend hoặc OAuth hoạt động.

## Artifact Phase 6 và CSP

`npm run build` tạo `dist/` và manifest; plugin ghi `dist/_headers` với CSP chỉ cho script/worker cùng origin và connect tới đúng origin `VITE_SUPABASE_URL` tại build. Không sửa public key/origin sau build rồi dùng lại headers cũ. Build từ chối `sb_secret_` hoặc JWT service_role; `npm run check:build` quét mẫu credential, header và đồ thị initial chunks. Đây là guard theo mẫu, không thay thế review secrets toàn diện.

CSP không dùng unsafe-eval; Zod chạy jitless. Style inline được cho phép vì KaTeX/Recharts dùng style attributes; math trust=false và text/code vẫn escaped. Không dùng Realtime trong V1 nên không mở wss tùy ý. Nếu thêm CDN, custom gateway hoặc asset mới, cập nhật allowlist có review và chạy production CSP smoke.

`npm run test:production` build riêng `.preview-dist/`, chạy static preview với cùng headers ở 360/768/1440px: boot/deep link/OAuth-error recovery, lazy math/code và Excel Worker, route chunk lỗi có retry. Backend/Auth trong test là fixture/blocked network; **không chứng minh OAuth thật hoặc hosting headers thật**. Artifact trong `dist/` vẫn build từ cấu hình bình thường, không dùng key fixture của preview.

Cloudflare Pages có SPA fallback khi không có asset/custom 404 tương ứng; không thêm `404.html` ở top-level cho SPA này. Không thêm rewrite toàn bộ asset path. Kiểm tra lại bằng [hướng dẫn serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/) và [headers](https://developers.cloudflare.com/pages/configuration/headers/) của Cloudflare; preview local không kiểm chứng cấu hình CDN thực tế.

Ghi kết quả nghiệm thu thực tế theo từng đợt trong [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). Quy trình diễn tập sao lưu và khôi phục nằm trong [OPERATIONS.md](OPERATIONS.md).

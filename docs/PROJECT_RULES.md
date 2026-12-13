# Quy tắc dự án

Tài liệu này tóm tắt các quyết định bắt buộc trong [QUIZHUB_PROJECT_PLAN.md](../QUIZHUB_PROJECT_PLAN.md). Nếu có khác biệt, đối chiếu plan và cập nhật cả tài liệu lẫn implementation status. Đây là quy tắc triển khai, không phải bằng chứng tính năng đã có.

## Phạm vi và tiến độ

1. Xây dựng theo Phase 0–6; Phase 7 chỉ khi được yêu cầu riêng. Mỗi phase cần code, test, hướng dẫn và cổng nghiệm thu ghi trong plan.
2. Sau mỗi lượt triển khai, cập nhật [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md): việc xong, file đổi, migration, lệnh đã chạy, kết quả và blocker. Không đánh dấu pass cho test chưa chạy.
3. Không thay luồng P0/P1 bằng mock, nút giả hoặc số liệu tự tạo. Demo tĩnh phải tách khỏi luồng thi thật.

## Đăng nhập hiện tại

Theo yêu cầu 13/12/2026, dùng Supabase Auth email/password thay Google OAuth. Người dùng tự đăng ký/email-confirm tại `/register` và đăng nhập tại `/login`; profile mới mặc định member/active, không tin role từ metadata. Không tự gán password cho Google user cũ. Không ghi password vào log/source hoặc bảng nghiệp vụ.

## Môi trường hiện tại

Supabase hosted, không cấu hình Docker/local stack hoặc CLI dependency. Giữ migration SQL/seed và SDK; schema không tự xuất hiện chỉ bằng URL/key. Không chạy harness tạo/xóa fixture local lên hosted, không đổi guard localhost để tiện kiểm thử.

## Kiến trúc

- Frontend: React + Vite + JavaScript/JSX. Không chuyển sang TypeScript frontend hoặc tạo Node/Express backend riêng.
- Dữ liệu và nghiệp vụ: Supabase PostgreSQL, migration SQL, RLS và RPC. Danh mục môn học động; một quiz engine dùng chung.
- Quyền, thời hạn thi, lượt thi và điểm phải do database quyết định. Browser không là nguồn tin cậy cho những giá trị này.
- Version đề đã publish bất biến; lượt thi gắn với version đã bắt đầu. Không gửi đáp án hoặc lời giải cho learner trước thời điểm release được phép.

## Bảo mật và vận hành

- Chỉ config public của Supabase được phép trong biến `VITE_`; không lưu token, DB password, Google client secret hoặc service-role key trong source, log hay bundle.
- Mọi RPC cần kiểm tra user, status, ownership, context và input; bảng private không expose qua Data API. Kiểm thử quyền bằng nhiều user thực.
- Không mua/nâng gói, tạo tài nguyên tính phí, push, deploy production hoặc chạy migration trên database remote khi chưa được chủ dự án cho phép.
- Nếu thiếu Supabase/OAuth, tiếp tục việc local có thể làm, ghi rõ kiểm thử bị chặn; không tuyên bố đã kết nối hay xác minh production.

## Kiểm duyệt và release

Staff không mặc nhiên có editor/key/roster quyền rộng. Hide/revoke phải giữ cutoff events qua unhide/reactivation; không prune các event còn áp dụng cho ongoing. Không chốt attempt trong cùng transaction đang giữ quiz lock của hide. CSP production không unsafe-eval; thư viện cần code generation phải có chế độ tương thích hoặc thay implementation. Xem MODERATION.md, OPERATIONS.md và SEED_PROVENANCE.md. Local build/fixture pass không đủ gọi production verified; JWT/load/restore/OAuth/hosting gate phải có bằng chứng thật.

# Thiết lập Supabase hosted — email/mật khẩu

QuizHub chạy frontend React/Vite với Supabase hosted. Không cần Docker hoặc Supabase CLI. Repository giữ `supabase/migrations/` và `supabase/seed.sql` làm nguồn schema/RPC/RLS; cấu hình stack local đã được loại bỏ. Lịch sử kiểm thử local nằm trong IMPLEMENTATION_STATUS.md.

## 1. Lấy Project URL và publishable key

1. Mở [Supabase Dashboard](https://supabase.com/dashboard), chọn đúng project vừa tạo, đợi trạng thái hoạt động.
2. Bấm **Connect** trong project để xem Project URL và key; Project URL thường có dạng `https://<project-ref>.supabase.co`. Có thể tìm URL trong **Settings → Data API** tùy giao diện Dashboard.
3. Mở **Settings → API Keys**, sao chép **Publishable key**, bắt đầu bằng `sb_publishable_`. Không lấy `sb_secret_`, `service_role`, access token hoặc connection string database.
4. Điền hai giá trị public vào `.env.local` ở gốc repository:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

`.env.local` đã được tạo trống, gitignored; `.env.example` là mẫu. Không cần sửa code client. Nếu có biến VITE cũ trong shell hoặc `.env.production.local`, hãy cập nhật tương ứng; biến shell có thể ghi đè file. Khởi động lại Vite sau khi đổi env; build lại trước khi deploy để CSP trỏ đúng hosted origin.

## 2. Cài schema trước khi tạo user

**Project trống chỉ có URL/key chưa đủ:** QuizHub cần 7 migration, trigger tạo profile, RPC và taxonomy seed.

```bash
npm ci
npm run db:bundle
```

Lệnh chỉ tạo `artifacts/hosted-bootstrap.sql`, không kết nối hoặc sửa database. Trong **SQL Editor** của đúng project hosted được cho phép, mở query mới, dán nội dung file, review rồi Run **một lần**. File có 7 migration theo thứ tự + seed trong một transaction, từ chối khi đã có `public.profiles` hoặc Auth users. Nếu project đã có dữ liệu/user hoặc schema chạy dở, dừng để rà soát, không reset/xóa dữ liệu hoặc chạy bundle lặp lại. Nếu báo lỗi, lưu thông báo lỗi và kiểm tra transaction rollback trước khi thử lại.

Đây là cài mới schema, không chuyển user, bank, đề mẫu hoặc kết quả từ stack local cũ. Không expose schema `private` qua Data API. File bundle không chứa tài khoản, mật khẩu hoặc answer key của đề mẫu. Thay đổi schema về sau dùng migration mới, không dùng lại bundle khởi tạo.

## 3. Bật tự đăng ký và đăng nhập email

1. Trong **Authentication → Sign In / Providers** (có thể hiển thị **Providers**), bật **Email** và **Allow new users to sign up**. Người dùng tự tạo tài khoản ngay trên QuizHub tại `/register`; không cần quản trị viên tạo user thủ công.
2. **Authentication → URL Configuration**: đặt Site URL đúng frontend đang dùng (ví dụ `http://localhost:5173`) và thêm redirect `http://localhost:5173/auth/callback`. Nếu mở frontend bằng `127.0.0.1`, thêm đúng callback cùng origin; thêm HTTPS callback chính xác khi deploy, không dùng wildcard rộng.
3. Nếu bật **Confirm email**, người dùng điền tên/email/password, nhận thông báo kiểm tra email, mở liên kết trong cùng trình duyệt đã đăng ký để giữ PKCE verifier, rồi quay về trang đích. Cần kiểm tra cấu hình gửi email: dịch vụ mail mặc định có giới hạn/ràng buộc người nhận; cấu hình SMTP phù hợp nếu mở đăng ký công khai. Không giả định email được gửi chỉ vì API không báo lỗi.
4. Nếu policy hosted không yêu cầu confirmation, API có thể trả session ngay; QuizHub tải profile và đưa người dùng về trang đích. Ứng dụng không tự tắt confirmation hoặc thay đổi policy Dashboard.
5. Trigger schema tạo profile `member/active` khi có Auth user mới. Form chỉ gửi `full_name`, không gửi role/status; người đăng ký không có quyền admin. Cài schema **trước** khi mở cho user đăng ký.

Form có tên hiển thị2–50 ký tự, email, password tối thiểu8 ký tự và xác nhận password; chính sách mật khẩu mạnh hơn do Supabase quyết định. Password không trim/log/lưu vào bảng nghiệp vụ. Email lỗi/trùng/đang chờ confirm không được dùng để khẳng định danh tính tài khoản. Chưa có UI quên/đổi mật khẩu.

User Google ở database cũ không tự chuyển hoặc có password trên project mới. Không cần Google Cloud/client/callback provider để đăng ký bằng email. Bước cấp admin đầu tiên là thao tác quản trị riêng sau khi chủ dự án tự đăng ký, không áp cho người dùng thông thường.

## 4. Kiểm tra và chạy

```bash
npm run check:hosted
npm run dev
```

`check:hosted` chỉ đọc Auth settings và taxonomy bằng publishable key, kiểm tra Email provider/public signup; không tạo user, không login, không apply SQL. Pass chưa chứng minh profile/RLS/RPC hoặc password đúng.

Mở `/register`, tự đăng ký và xác nhận email nếu policy yêu cầu, rồi dùng `/login`. Kiểm tra: sai password có thông báo chung → đúng password về `/dashboard`/returnTo → profile → reload giữ phiên → logout chặn route riêng. Với hai user riêng, thử tạo/publish đề, làm bài và kết quả riêng; user B không được sửa bank/editor của A hoặc xem attempt riêng của A. Không chạy fixture/load cũ lên hosted vì chúng tạo/xóa dữ liệu kiểm thử.

## 5. Bootstrap admin đầu tiên

Chủ dự án chạy SQL sau trong SQL Editor trên project đã xác minh. Thay UUID bằng user đã tạo, kiểm tra profile trước. Chỉ dùng khi chưa có admin active; không đưa SQL đặc quyền vào frontend.

```sql
begin;
do $$
declare v_user uuid := '<USER_UUID>'::uuid;
begin
  perform pg_advisory_xact_lock(12012026, 1);
  if exists (select 1 from public.profiles where role = 'admin' and status = 'active') then
    raise exception 'An active admin already exists';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('actor-access:' || v_user::text, 0));
  update public.profiles set role = 'admin' where id = v_user and status = 'active';
  if not found then raise exception 'Active profile not found'; end if;
  insert into private.audit_logs(actor_id, action, target_type, target_id, metadata)
  values (v_user, 'bootstrap_admin', 'profile', v_user,
          '{"source":"owner_privileged_setup"}'::jsonb);
end $$;
commit;
```

Reload ứng dụng sau khi cấp quyền. Các thay đổi role/status tiếp theo dùng UI/RPC quản trị có audit.

## Chẩn đoán

| Triệu chứng | Kiểm tra |
| --- | --- |
| Đăng nhập chưa sẵn sàng | Điền đủ URL/key rồi khởi động lại Vite |
| Email hoặc mật khẩu không đúng | User thuộc đúng project, đã có password; không dùng password tài khoản Supabase Dashboard |
| Email chưa xác nhận | Trạng thái xác nhận trong Authentication → Users |
| `PROFILE_MISSING` / RPC không tồn tại | Schema đã áp trước khi tạo user chưa; không tắt profile guard |
| `check:hosted` HTTP401/403 | Publishable key có thuộc đúng project và project đang hoạt động không |
| Taxonomy lỗi/rỗng | 7 migration/seed, public grants/RLS và schema cache |

Nguồn: [React quickstart / Connect](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [password authentication](https://supabase.com/docs/guides/auth/passwords).

# Thiết lập Supabase hosted — email/mật khẩu

QuizHub chạy frontend React/Vite với Supabase hosted. Không cần Docker hoặc Supabase CLI. Repository giữ `supabase/migrations/`, `supabase/seed.sql` và `supabase/study_paths.sql` làm nguồn schema/RPC/RLS; cấu hình stack local đã được loại bỏ. Lịch sử kiểm thử local nằm trong IMPLEMENTATION_STATUS.md.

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

**Project trống chỉ có URL/key chưa đủ:** QuizHub cần 35 migration, trigger tạo profile, RPC và taxonomy seed.

```bash
npm ci
npm run db:bundle
```

Lệnh tạo hai tệp SQL trên máy, không kết nối cơ sở dữ liệu. Dùng `artifacts/hosted-bootstrap.sql` cho dự án trống. Trong **SQL Editor** của đúng project hosted được cho phép, mở query mới, dán nội dung file, review rồi Run **một lần**. File có 35 migration theo thứ tự + seed trong một transaction, từ chối khi đã có `public.profiles` hoặc Auth users. Nếu project đã có dữ liệu/user hoặc schema chạy dở, dừng để rà soát, không reset/xóa dữ liệu hoặc chạy bundle lặp lại. Nếu báo lỗi, lưu thông báo lỗi và kiểm tra transaction rollback trước khi thử lại.

Đây là cài mới schema, không chuyển user, bank, đề mẫu hoặc kết quả từ stack local cũ. Không expose schema `private` qua Data API. File bundle không chứa tài khoản, mật khẩu hoặc answer key của đề mẫu. Thay đổi schema về sau dùng migration mới, không dùng lại bundle khởi tạo.

### Bổ sung danh mục trên project đã cài QuizHub

Khi được chủ dự án cho phép, mở SQL Editor của đúng project và chạy riêng [supabase/seed.sql](../supabase/seed.sql) trong một giao dịch (`begin;` trước nội dung tệp, `commit;` sau cùng). Không chạy lại `hosted-bootstrap.sql`. Tệp chỉ thêm lĩnh vực, môn và chủ đề còn thiếu theo slug. Mục đã có giữ nguyên ID, tên, mô tả và trạng thái ẩn. Nếu từng đổi slug, kiểm tra trước để tránh tạo thêm mục trùng tên.

Riêng seed cơ sở có 3 lĩnh vực, 12 môn và 36 chủ đề. Tải lại `/explore` để tìm theo tên môn, chẳng hạn nhập `triet hoc`. Số mục công khai có thể khác nếu quản trị viên đã thêm hoặc ẩn nội dung. Việc thêm môn không tạo đề hoặc câu hỏi.

Để thu gọn bản cũ có 50 môn, sau khi được chủ dự án cho phép, chạy [retire-expanded-catalog.sql](../supabase/retire-expanded-catalog.sql) ngay sau seed trong cùng giao dịch, trước `commit;`. Tệp này chỉ dành cho lần chuyển đổi. Kiểm tra trước các slug nếu đã tùy chỉnh danh mục. Tệp ngừng hiển thị 39 môn và 5 lĩnh vực cũ, ghi nhật ký và giữ các tham chiếu trong dữ liệu đã tạo. Chủ đề ẩn theo môn. Quản trị viên có thể kích hoạt lại lĩnh vực và môn nếu cần.

### Nâng cấp lộ trình cho dự án đã cài 7 migration

Sau khi xác nhận đúng dự án có 12 môn cơ sở và được chủ dự án cho phép, chạy một lần tệp `artifacts/quizhub-study-paths.sql` do `npm run db:bundle` tạo ra. Tệp gồm migration thứ 8 và [dữ liệu lộ trình](../supabase/study_paths.sql) trong một giao dịch. Bản nâng cấp kiểm tra đủ 125 lộ trình và 1.222 liên kết trước khi commit. Không chạy lại nếu đã có bảng `private.study_paths` hoặc đã cài mới bằng gói bootstrap.

Xem [lộ trình ôn tập](STUDY_PATHS.md) và kiểm tra `/subjects/toan-hoc?path=lop-9` cùng `/subjects/tieng-nhat?path=n5`. Khi đủ 12 môn mặc định, có 1.066 chủ đề công khai, trong đó 1.031 chủ đề thuộc lộ trình. Không tạo đề hoặc câu hỏi.

### Nâng cấp tìm kiếm đề không dấu

Với project đã cài 22 migration, áp dụng riêng [migration tìm kiếm](../supabase/migrations/20261216080000_accent_insensitive_quiz_search.sql) trong một giao dịch sau khi được chủ dự án cho phép. Sau đó kiểm tra cùng một đề bằng từ khóa có dấu và không dấu trong **Khám phá** và trong một lộ trình học.

### Nâng cấp Phase 7

Với project đã cài 23 migration, áp dụng lần lượt năm migration từ `20261216090000_live_quiz.sql` đến `20261216130000_author_media.sql` sau khi được chủ dự án cho phép. Migration Live Quiz thêm `public.live_room_signals` vào publication `supabase_realtime` khi publication đã tồn tại. Kiểm tra bảng có trong publication và bản build cho phép kết nối WebSocket tới đúng project Supabase trước khi thử phòng với nhiều tài khoản. [Tài liệu Supabase Realtime](https://supabase.com/docs/guides/realtime/postgres-changes)

Áp dụng tiếp `20261216140000_live_quiz_latency.sql` trước khi mở bản frontend dùng kênh Broadcast riêng tư. Kênh gửi số phiên bản trạng thái, còn RPC kiểm tra lại quyền khi tải phòng. Migration yêu cầu hàm `realtime.send` trên dự án Supabase và giữ publication cũ cho phiên frontend đang mở. [Tài liệu Supabase Broadcast](https://supabase.com/docs/guides/realtime/broadcast)

Migration `20261216150000_live_quiz_opening.sql` thêm RPC mở câu đầu cho frontend mới. RPC gửi nội dung câu đã mở qua kênh riêng của từng người chơi còn quyền. Nội dung vượt 16 KiB hoặc thông báo không tới sẽ dùng luồng đọc phòng bằng RPC. Frontend cũ tiếp tục dùng RPC và kênh đổi trạng thái hiện tại.

Migration `20261216160000_live_answer_receipt.sql` thêm RPC xác minh biên nhận thời điểm gửi. Để bật theo môi trường, cấp khóa ký ngẫu nhiên trong Supabase Vault với tên `quizhub_live_answer_receipt`. Đặt binding mã hóa `QUIZHUB_LIVE_ANSWER_RELAY` của môi trường Cloudflare Pages tương ứng với JSON chứa `url`, publishable `key` và cùng khóa ký `secret`. Build với `VITE_LIVE_RECEIPT_RELAY=true` và deploy qua Wrangler để có Pages Function `/api/live-answer`. Giữ khóa ký ngoài các biến `VITE_` và bundle frontend. Khi cờ build tắt, trình duyệt vẫn gọi RPC trực tiếp. [Cloudflare Pages Functions](https://developers.cloudflare.com/pages/functions/bindings/) · [Supabase Vault](https://supabase.com/docs/guides/database/vault)

Áp tiếp `20261216170000_live_receipt_transport_window.sql` để PostgreSQL giữ biên nhận tối đa 10 giây trong lúc chuyển tiếp. Dấu thời gian hợp lệ vẫn phải nằm trong khoảng từ lúc mở đến hạn gốc của câu.

Migration `20261216180000_live_quiz_ranking_delivery.sql` thêm RPC công bố bảng xếp hạng từ điểm đã lưu. Frontend mới nhận bảng qua kênh riêng sẵn có của từng người chơi. Nếu thông báo riêng không tới, giao diện đọc lại phòng bằng RPC. Frontend cũ vẫn dùng đường đọc hiện tại.

Áp dụng `20261216190000_live_quiz_round_settlement.sql` trước khi đưa giao diện chốt điểm lên. Khi chủ phòng đóng câu hoặc kết thúc phòng, thời điểm ngừng nhận là mốc sớm hơn giữa hạn của câu và thời điểm đóng trên máy chủ. Đáp án có biên nhận trước mốc đó vẫn được tính trong cửa sổ chuyển tiếp hiện có. Nếu còn người chưa có đáp án, phòng hiện trạng thái chốt điểm tới khi cửa sổ 10 giây kết thúc. Lần đọc phòng sau mốc này chốt và phát bảng xếp hạng. Nếu mọi người chơi đủ quyền đã gửi bài khi chủ phòng đóng câu, bảng xếp hạng hiện ngay.

Áp dụng `20261216200000_live_quiz_submit_latency.sql` khi không có phòng đang chơi hoặc chờ chốt điểm. Migration dùng khóa giao dịch theo phòng để đồng bộ ghi đáp án và chuyển câu, đồng thời phát mốc chốt điểm qua kênh của người trong phòng. Giao diện chỉ đọc lại khi cần đồng bộ. Khi đã bật ghi thời gian và yêu cầu có mã đối chiếu hợp lệ, phản hồi thành công có thêm thời điểm bắt đầu và kết thúc xử lý trong PostgreSQL.

Để đo thời gian nhận đáp án ở preview, đặt `QUIZHUB_LIVE_ANSWER_TIMING=1` cho môi trường Preview của Cloudflare Pages. Log `live_answer_timing` ghi mốc Worker bắt đầu, nhận hết nội dung, ký xong và gọi Supabase theo cùng mã đối chiếu. Yêu cầu kèm UUID hợp lệ trong `X-QuizHub-Trace` nhận lại các mốc của chính yêu cầu trong response headers để đối chiếu khi log được lấy mẫu. Log không chứa nội dung đáp án, token hoặc chữ ký. Các mốc quan sát qua đồng hồ Workers có thể trùng nhau khi không có sự kiện I/O. [Đồng hồ Cloudflare Workers](https://developers.cloudflare.com/workers/runtime-apis/performance/)

Migration media tạo bucket riêng tư `quiz-author-media` và dùng `storage.allow_only_operation(text)` để chỉ cho tải file sau khi kiểm tra quyền. Trình duyệt phát media từ URL nội bộ tạo từ dữ liệu đã tải bằng phiên đăng nhập. Kiểm tra tác giả, người làm đề và tài khoản ngoài đề bằng các phiên riêng. Trang **Tệp câu hỏi** cho tác giả xóa tệp chưa được tham chiếu. [Tài liệu chính sách Storage](https://supabase.com/docs/guides/storage/schema/helper-functions)

## 3. Bật tự đăng ký và đăng nhập email

1. Trong **Authentication → Sign In / Providers** (có thể hiển thị **Providers**), bật **Email** và **Allow new users to sign up**. Người dùng tự tạo tài khoản ngay trên QuizHub tại `/register`; không cần quản trị viên tạo user thủ công.
2. **Authentication → URL Configuration**: đặt Site URL đúng frontend đang dùng (ví dụ `http://localhost:5173`) và thêm redirect `http://localhost:5173/auth/callback`. Nếu mở frontend bằng `127.0.0.1`, thêm đúng callback cùng origin; thêm HTTPS callback chính xác khi deploy, không dùng wildcard rộng.
3. Nếu bật **Confirm email**, người dùng điền tên/email/password, nhận thông báo kiểm tra email, mở liên kết trong cùng trình duyệt đã đăng ký để giữ PKCE verifier, rồi quay về trang đích. Cần kiểm tra cấu hình gửi email: dịch vụ mail mặc định có giới hạn/ràng buộc người nhận; cấu hình SMTP phù hợp nếu mở đăng ký công khai. Không giả định email được gửi chỉ vì API không báo lỗi.
4. Nếu policy hosted không yêu cầu confirmation, API có thể trả session ngay; QuizHub tải profile và đưa người dùng về trang đích. Ứng dụng không tự tắt confirmation hoặc thay đổi policy Dashboard.
5. Trigger schema tạo profile `member/active` khi có Auth user mới. Form chỉ gửi `full_name`, không gửi role/status; người đăng ký không có quyền admin. Cài schema **trước** khi mở cho user đăng ký.

Form có tên hiển thị2–50 ký tự, email, password tối thiểu8 ký tự và xác nhận password; chính sách mật khẩu mạnh hơn do Supabase quyết định. Password không trim/log/lưu vào bảng nghiệp vụ. Email lỗi/trùng/đang chờ confirm không được dùng để khẳng định danh tính tài khoản.

Luồng quên mật khẩu cũng dùng redirect `/auth/callback`. Giữ liên kết xác nhận của Supabase trong mẫu email **Reset password** để liên kết đi qua PKCE. Kiểm tra gửi nhận thư qua SMTP và mở liên kết trong cùng trình duyệt dùng để yêu cầu. **Hồ sơ → Đổi mật khẩu** gửi mật khẩu hiện tại để Supabase kiểm tra. Khi chính sách Auth yêu cầu xác thực lại, giao diện cho phép gửi và nhập mã xác minh. Xem [hướng dẫn Supabase Auth](https://supabase.com/docs/guides/auth/passwords).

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
| Taxonomy lỗi/rỗng | 35 migration/seed, public grants/RLS và schema cache |

Nguồn: [React quickstart / Connect](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [password authentication](https://supabase.com/docs/guides/auth/passwords).

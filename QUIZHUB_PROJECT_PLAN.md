# QUIZHUB — PROJECT PLAN & TECHNICAL SPECIFICATION

> Tài liệu triển khai dành cho Codex / coding agent. Phiên bản 1.0 — 11/12/2026.
> Ngôn ngữ giao diện: tiếng Việt. Tên sản phẩm tạm thời: QuizHub.
> Trạng thái: đặc tả trước triển khai, chưa có source code hoặc Supabase project được xác minh.

## Điều chỉnh yêu cầu — 13/12/2026

Theo yêu cầu chủ dự án, phương thức đăng nhập hiện tại là **Supabase Auth email/password**, thay thế mặc định Google OAuth-only trong các phần bên dưới. Frontend dùng `signInWithPassword`, không yêu cầu Google client/consent. Người dùng tự đăng ký tại `/register` và đăng nhập tại `/login`. Đăng ký dùng `signUp`, metadata chỉ có tên hiển thị, hỗ trợ xác nhận email qua callback PKCE theo chính sách Auth. Trang `/forgot-password` gửi liên kết đặt lại mật khẩu qua Supabase Auth. Callback PKCE xác nhận luồng khôi phục trước khi mở form đặt mật khẩu mới. Người đã đăng nhập có thể đổi mật khẩu từ hồ sơ bằng mật khẩu hiện tại. RLS/RPC, profile trigger và role/status giữ nguyên; không lưu mật khẩu trong bảng ứng dụng. Cấu hình dự án hiện dùng Supabase hosted, đã bỏ Docker/local runtime và Supabase CLI dependency; migration SQL vẫn cần áp trên project mới trước khi sử dụng. Không chạy remote migration nếu chưa có project đích được chủ dự án cho phép.

## 0. Chỉ thị dành cho Codex

Đọc toàn bộ tài liệu trước khi sửa repository. Đây là nguồn yêu cầu chính của dự án. Mục tiêu là xây dựng **website hoạt động thật, kết nối Supabase thật**, không chỉ tạo UI demo.

- Kiểm tra repository, `package.json`, cấu trúc thư mục, README, AGENTS.md và git status trước khi thay đổi. Nếu repo trống, khởi tạo theo kiến trúc bên dưới. Nếu đã có code, giữ lại phần phù hợp; không xóa hoặc ghi đè thay đổi của người dùng.
- Dùng JavaScript/JSX cho frontend, không chuyển sang TypeScript. SQL/PLpgSQL được phép cho Supabase. Không tự dựng Node.js/Express/NestJS, REST server, VPS hoặc backend framework riêng. Không tự thêm Edge Functions, Workers backend hoặc dịch vụ trả phí.
- Không mua dịch vụ, nâng cấp gói, tạo tài nguyên tính phí, deploy production, push code hoặc chạy migration trên database từ xa khi chưa được người dùng cho phép. Không yêu cầu hoặc in secret ra chat/log.
- Nếu thiếu thông tin Supabase hoặc Google OAuth, vẫn phát triển code, migration, tests và tài liệu setup; sử dụng môi trường local khi có thể. Ghi rõ kiểm thử nào bị chặn. Không giả vờ đã kết nối hoặc triển khai thành công.
- Chọn phiên bản ổn định tương thích của các thư viện, lock dependency bằng `package-lock.json`. Kiểm tra tài liệu chính thức khi sử dụng API thay đổi theo phiên bản. Không thêm thư viện không cần thiết.
- Triển khai lần lượt Phase 0 → Phase 6. Mỗi phase phải có code, test, hướng dẫn và checklist nghiệm thu; chỉ bắt đầu phase tiếp theo khi phase hiện tại đã đạt hoặc có blocker được ghi rõ. Phase 7 là tùy chọn, không tự mở rộng phạm vi.
- Duy trì `docs/IMPLEMENTATION_STATUS.md`: phase, tasks đã xong, file thay đổi, migration, lệnh test và kết quả thật, blocker, việc tiếp theo. Không đánh dấu hoàn thành chỉ vì đã tạo giao diện.
- Trước khi kết thúc một lượt làm việc, chạy lint/test/build khả dụng và báo lỗi còn lại. Không hứa bảo mật tuyệt đối; không bỏ qua phân quyền để tiện demo.

## 1. Tổng quan sản phẩm

### 1.1. Tên đề tài

**Xây dựng nền tảng thi trắc nghiệm, luyện tập và chia sẻ đề thi trực tuyến đa lĩnh vực sử dụng ReactJS và Supabase.**

QuizHub cho phép học sinh, sinh viên và người học nói chung khám phá đề thi, tự tạo đề, luyện tập, thi có thời gian, xem kết quả và ôn lại câu sai. Giáo viên có thể tổ chức lớp học, giao bài và theo dõi kết quả. Quản trị viên quản lý danh mục, tài khoản và nội dung vi phạm.

### 1.2. Mục tiêu

- Hỗ trợ mọi lĩnh vực bằng một Quiz Engine dùng chung: tiếng Anh, Toán, Vật lý, Hóa học, Sinh học, Lịch sử, Địa lý, Java, JavaScript, Tin học, IQ, kiến thức tổng hợp và các môn mới.
- Danh mục động, không hardcode danh sách môn học hoặc tạo bảng database riêng cho từng môn.
- Người dùng vừa có thể là người làm bài vừa là người tạo đề; không bắt buộc là giáo viên mới được tạo quiz.
- Thi chính thức được kiểm soát bằng thời gian, quyền truy cập, lượt thi và chấm điểm phía database.
- Website chạy tốt trên desktop/mobile, có light/dark mode, hỗ trợ tiếng Việt và nội dung đa ngôn ngữ.
- Không cần trả tiền cho hosting, database, thư viện, API AI hoặc tên miền ở quy mô nhỏ và trong hạn mức miễn phí.

### 1.3. Không thuộc phạm vi

Không thanh toán, subscription, AI tạo đề/chấm bài, chat trực tiếp, webcam proctoring, nhận diện khuôn mặt, khóa máy, SMS OTP, app native, chạy code Java/JS của người dùng, chứng chỉ có giá trị pháp lý. Không coi đây là hệ thống phù hợp với kỳ thi có tính quyết định cao nếu chưa có đánh giá độc lập về bảo mật, tải và vận hành.

## 2. Phạm vi và độ ưu tiên

| ID | Chức năng | Mức | Phase |
|---|---|---|---|
| F01 | Google OAuth, hồ sơ, trạng thái tài khoản và phân quyền | P0 | 1 |
| F02 | Danh mục lĩnh vực / môn / chủ đề động, khám phá và tìm kiếm | P0 | 1–2 |
| F03 | Ngân hàng câu hỏi, CRUD câu hỏi và đề thi của tác giả | P0 | 2 |
| F04 | Trắc nghiệm một/nhiều đáp án, đúng/sai, điền từ; nhóm đọc hiểu | P0 | 2–3 |
| F05 | Trình tạo đề trực quan, sắp xếp, xem trước, xuất bản version | P0 | 2 |
| F06 | Đề công khai / riêng tư / chia sẻ bằng mã hoặc link | P0 | 2–3 |
| F07 | Thi thử, luyện tập, đồng hồ, xáo trộn, giới hạn lượt | P0 | 3 |
| F08 | Autosave, khôi phục sau reload, mất mạng, nộp bài | P0 | 3 |
| F09 | Chấm điểm server-side, kết quả, lời giải, lịch sử | P0 | 3–4 |
| F10 | Công thức LaTeX, code block an toàn, nội dung đa môn | P0 | 2–3 |
| F11 | Ôn câu sai, thống kê cá nhân và phân tích theo chủ đề | P1 | 4 |
| F12 | Nhập câu hỏi từ Excel, tạo đề ngẫu nhiên từ ngân hàng | P1 | 4 |
| F13 | Yêu thích, đánh giá, bảng xếp hạng có opt-in | P1 | 4 |
| F14 | Lớp học, mã lớp, giao bài, bảng điểm, xuất Excel | P1 | 5 |
| F15 | Admin dashboard, quản lý người dùng, danh mục, kiểm duyệt | P0/P1 | 1, 6 |
| F16 | Responsive, dark mode, accessibility, test, deploy | P0 | 0–6 |
| F17 | Câu hỏi hình ảnh, nghe audio tiếng Anh | P2 | 7 |
| F18 | Matching, ordering, flashcard, huy hiệu, Live Quiz | P2 | 7 |

P0 = bắt buộc cho MVP chức năng lõi (Phase 0–3, gồm admin cơ bản ở Phase 1). P1 = bắt buộc cho bản V1 đầy đủ sau Phase 6. P2 = mở rộng sau khi V1 ổn định. Không thay P0/P1 bằng mock hoặc placeholder. Cho phép ẩn menu P2 khi chưa triển khai.

## 3. Vai trò và phân quyền

| Nghiệp vụ | Guest | Member | Teacher | Moderator | Admin |
|---|---|---|---|---|---|
| Xem metadata đề công khai, danh mục | Có | Có | Có | Có | Có |
| Chơi demo tĩnh, không lưu điểm | Có | Có | Có | Có | Có |
| Làm đề thật được cấp quyền, xem kết quả của mình | Không | Có | Có | Có | Có |
| Tạo/sửa ngân hàng và đề của mình | Không | Có | Có | Có | Có |
| Yêu thích, đánh giá, báo cáo | Không | Có | Có | Có | Có |
| Tạo lớp, giao bài, xem điểm lớp do mình quản lý | Không | Không | Có | Không* | Không* |
| Kiểm duyệt nội dung bị báo cáo | Không | Không | Không | Có | Có |
| Quản lý danh mục toàn hệ thống | Không | Không | Không | Không | Có |
| Khóa/mở khóa, phân quyền người dùng | Không | Không | Không | Không | Có |

(*) Moderator/admin không mặc nhiên có quyền của giáo viên đối với lớp hoặc đáp án bí mật của người khác; chỉ truy cập phạm vi nghiệp vụ được cấp rõ ràng. V1 dùng một role hệ thống `member | teacher | moderator | admin`; nếu cần nhiều role đồng thời, nâng cấp bằng bảng user_roles ở phiên bản sau.

- Tài khoản mới mặc định `member`, status `active`. Không cho tự gán role qua client, OAuth metadata hay form đăng ký.
- Admin cấp teacher/moderator bằng RPC có kiểm tra quyền; bootstrap admin đầu tiên bằng SQL Editor/CLI đặc quyền do chủ dự án thực hiện, không hardcode email/password và không cung cấp chức năng bootstrap công khai.
- Admin không thể tự hạ quyền hoặc khóa chính mình qua UI/RPC; không thể loại bỏ admin hoạt động cuối cùng. Ghi audit mọi thay đổi role/status.
- Tài khoản `suspended` không được bắt đầu hoặc sửa bài thi, tạo đề, chia sẻ, bình luận, tham gia lớp hoặc sử dụng nghiệp vụ xác thực. RPC phải kiểm tra status trực tiếp từ DB; token cũ chưa hết hạn không được vượt qua. Nội dung công khai vẫn có thể xem như khách.
- Guest chỉ xem thông tin đề công khai và chơi bộ demo cố định, không gửi điểm vào DB. Đăng nhập mới bắt đầu bài thi thật. Demo không tái sử dụng câu hỏi có đáp án cần bảo mật.

## 4. Kiến trúc kỹ thuật và nguyên tắc 0 đồng

### 4.1. Stack

| Thành phần | Quyết định |
|---|---|
| Frontend | React + Vite + JavaScript/JSX |
| UI | Tailwind CSS, shadcn/ui ở chế độ JavaScript, Lucide React |
| Routing | React Router |
| Server state | TanStack Query |
| Client state | Zustand cho trạng thái UI/phiên thi; không dùng làm nguồn xác thực quyền/điểm |
| Forms | React Hook Form + Zod; validate lại phía SQL |
| Backend-as-a-Service | Supabase Free, @supabase/supabase-js |
| Database | PostgreSQL, migrations SQL, RLS, SQL functions/RPC |
| Authentication | Supabase Auth + Google OAuth |
| Local persistence | IndexedDB (Dexie hoặc native API), localStorage chỉ cho theme/preferences nhỏ |
| Charts | Recharts |
| Math/code | KaTeX, highlight.js; render nội dung an toàn |
| Editor | Form builder trước; Tiptap core nếu cần rich text, không dùng extension trả phí |
| Import/export | ExcelJS, lazy-load theo trang; CSV tùy chọn |
| QR | Thư viện QR miễn phí chạy client-side |
| Testing | Vitest, React Testing Library, Playwright, SQL/pgTAP hoặc integration test qua Supabase local |
| Hosting | Cloudflare Pages Free, `.pages.dev`, HTTPS |
| Source control | Git, GitHub nếu người dùng chọn |

Không bắt buộc dùng tất cả thư viện ngay. Ưu tiên ít dependency và lazy-load editor/charts/Excel. Node.js chỉ là công cụ chạy Vite, test, build, không phải backend runtime.

### 4.2. Luồng kiến trúc

```mermaid
flowchart LR
  U[Browser / mobile] --> FE[React SPA on Cloudflare Pages]
  FE --> AUTH[Supabase Auth / Google OAuth]
  FE --> API[Supabase Data API / RPC]
  FE <--> LOCAL[IndexedDB: pending answers]
  API --> DB[(PostgreSQL: RLS + SQL functions)]
  DB --> SAFE[Public metadata and user data]
  DB --> PRIVATE[Private question bank / answer keys]
  FE -. Phase 7 .-> STORAGE[Supabase private Storage]
```

### 4.3. Giới hạn chi phí

Theo bảng giá Supabase và Cloudflare kiểm tra ngày 11/12/2026: Supabase Free 500 MB database, 1 GB storage, 5 GB egress và 5 GB cached egress (hạn mức riêng), 50.000 MAU, tối đa 2 project hoạt động, có thể pause sau 1 tuần không hoạt động; Cloudflare Pages Free 500 builds/tháng. Không coi 50.000 MAU là số người thi đồng thời. Hạn mức có thể thay đổi, kiểm tra trước khi deploy. Xem nguồn chính thức ở cuối tài liệu.

- Chỉ dùng Google OAuth ở V1 public; không giả định SMTP mặc định của Supabase gửi được email cho người dùng bất kỳ. Email/password và custom SMTP là tùy chọn ngoài scope.
- Không cần thẻ thanh toán hay nâng cấp trong thiết kế. Nếu dashboard của nhà cung cấp yêu cầu gói trả phí, dừng và báo người dùng; không tự đồng ý.
- Không lưu video, webcam, audio hoặc hình ảnh người dùng ở V1. Dữ liệu chữ là mặc định; Phase 7 mới bật media có giới hạn.
- Không Realtime cho đồng hồ thi, dashboard hoặc autosave. Dùng batch, query có phân trang, cache metadata, refresh theo thao tác. Live Quiz là module tùy chọn.
- Đề xuất theo dõi usage trên dashboard mỗi tuần khi đã public, ngưỡng cảnh báo nội bộ 70% và 85% quota; không cần dịch vụ monitor trả phí.
- 0 đồng không bao gồm thời gian lập trình, kiểm thử, soạn nội dung và thiết bị/mạng. Không cam kết miễn phí vĩnh viễn hoặc SLA.

## 5. Trải nghiệm người dùng, UI/UX và routes

### 5.1. Design system

Phong cách EdTech SaaS hiện đại, thân thiện, không quá nhiều hiệu ứng. Giao diện tiếng Việt, nội dung câu hỏi có thể dùng nhiều ngôn ngữ. Màu primary indigo (gợi ý #4F46E5), success green, warning amber, danger red. Dùng CSS variables/token, font system hoặc Be Vietnam Pro tự host có license phù hợp. Bo góc 8–12px; spacing theo thang 4/8px. Dark/light/system mode, không hardcode màu từng trang. Tối ưu touch, focus rõ, keyboard navigation, label form, contrast WCAG AA là mục tiêu; không chỉ dùng màu để biểu đạt đúng/sai/trạng thái.

Desktop: top navbar public, sidebar cho dashboard/creator/admin. Mobile: menu thu gọn, quiz card một cột, panel danh sách câu hỏi dạng drawer, thanh nộp bài dễ chạm. Trang thi hạn chế distraction. Các trang phải có loading skeleton, empty state, lỗi có nút thử lại, success feedback, confirm trước hành động phá hủy. Không dựng mock KPI trên trang sản phẩm thật.

### 5.2. Sitemap

| Route | Nội dung và quyền |
|---|---|
| `/` | Landing, search, lĩnh vực, đề nổi bật lấy từ DB, CTA tạo đề / nhập mã |
| `/explore` | Danh sách đề công khai, lọc môn/chủ đề/độ khó, phân trang, tìm theo tên hoặc mô tả có dấu hoặc không dấu |
| `/categories/:slug` | Danh mục và các môn thuộc lĩnh vực |
| `/subjects/:slug` | Chủ đề, đề thi của môn (slug môn unique toàn hệ thống) |
| `/quiz/:id` | Metadata đề public hoặc người đã được cấp quyền; không có answer key |
| `/join` | Nhập mã đề hoặc mã lớp, lựa chọn loại mã; yêu cầu đăng nhập khi redeem |
| `/join/quiz/:code` | Link chia sẻ mã, redeem khi đã đăng nhập; không tự bắt đầu lượt thi |
| `/demo` | Quiz tĩnh đa môn, không lưu điểm DB |
| `/login` | Đăng nhập bằng email và mật khẩu |
| `/forgot-password` | Yêu cầu liên kết đặt lại mật khẩu qua email |
| `/auth/callback` | Hoàn tất xác thực PKCE, mở form đặt lại mật khẩu khi có phiên khôi phục hợp lệ |
| `/dashboard` | Tiến độ, lịch sử gần nhất, đề gợi ý, bài được giao |
| `/attempt/:id` | Làm bài đang diễn ra, chỉ chủ lượt thi |
| `/attempt/:id/result` | Kết quả theo chính sách release |
| `/history` | Lịch sử lượt thi của mình |
| `/review` | Ôn câu sai đã được phép công bố |
| `/favorites` | Đề yêu thích |
| `/quiz/:id/leaderboard` | Xếp hạng nếu đề bật và người xem có quyền |
| `/profile` | Hồ sơ, preferences, opt-in hiển thị bảng xếp hạng |
| `/creator` | Dashboard người tạo đề |
| `/creator/banks` | Ngân hàng câu hỏi của mình |
| `/creator/banks/:id` | Danh sách, bộ lọc, CRUD, import Excel |
| `/creator/quizzes` | Danh sách draft/published/archived |
| `/creator/quizzes/new` | Wizard tạo đề |
| `/creator/quizzes/:id/edit` | Editor draft, cấu hình, preview, publish |
| `/creator/quizzes/:id/results` | Thống kê đề do mình sở hữu; không hiển thị dữ liệu cá nhân không cần thiết |
| `/classes` | Lớp đã tham gia; teacher có thêm tab lớp mình quản lý |
| `/classes/:id` | Thành viên phù hợp quyền và danh sách bài được giao |
| `/classes/:id/manage` | Teacher sở hữu: mã lớp, thành viên, assignment |
| `/classes/:id/assignments/:assignmentId` | Chi tiết giao bài, bắt đầu theo context assignment |
| `/classes/:id/assignments/:assignmentId/results` | Teacher sở hữu, bảng điểm và export |
| `/admin` | Thống kê và điều hướng theo quyền |
| `/admin/users` | Admin quản lý tài khoản |
| `/admin/categories` | Admin quản lý danh mục, môn, chủ đề |
| `/admin/quizzes` | Moderator/admin kiểm duyệt metadata và nội dung báo cáo trong phạm vi cho phép |
| `/admin/reports` | Moderator/admin xử lý báo cáo |
| `/403`, `*` | Không có quyền / không tìm thấy |

Route guards chỉ phục vụ UX; không thay thế RLS/RPC. Trang riêng tư có thể trả 404 thay vì tiết lộ tài nguyên tồn tại. OAuth returnTo chỉ chấp nhận đường dẫn tương đối cùng origin, không chấp nhận `//`, URL bên ngoài hoặc javascript URI. Sau khi redeem, xóa mã khỏi URL nếu phù hợp.

### 5.3. Các màn hình trọng tâm

**Landing/Explore:** thanh search, danh mục động, thẻ đề (tên, môn, độ khó, số câu, thời lượng, lượt làm được công bố, tác giả/tên hiển thị), bộ lọc, sort newest/popular. Không hiển thị số liệu giả khi DB trống. Tìm kiếm hỗ trợ Unicode tiếng Việt; không dấu là enhancement có test.

**Quiz detail:** mô tả, điều kiện làm bài, chế độ, số câu, thời gian, số lượt còn lại, trạng thái mở/đóng, policy công bố đáp án, nút bắt đầu/tiếp tục. Không gửi câu hỏi hoặc đáp án trước khi bắt đầu lượt thi được cấp quyền.

**Quiz runner:** header tên đề, đồng hồ, trạng thái lưu (đã lưu/đang lưu/offline/lỗi), progress; câu hỏi, lựa chọn, đánh dấu, trước/sau, danh sách câu (chưa làm/đã làm/đánh dấu), nộp bài và xác nhận. Hỗ trợ điều hướng mà không mất đáp án. Không cho sửa sau khi đã chốt bài. Khi mất mạng, hiển thị rõ đáp án chưa đồng bộ có thể không được tính nếu hết hạn.

**Result:** điểm /10, thời gian; số đúng/sai/bỏ trống, breakdown theo chủ đề và review câu/đáp án/lời giải chỉ khi policy server cho phép. CTA luyện tập lại nếu đủ quyền, hoặc quay về lớp. Không render dữ liệu bị ẩn chỉ bằng CSS.

**Creator wizard:** 4 bước: thông tin đề → chọn/tạo câu hỏi → cấu hình thời gian/quyền/công bố → xem trước và xuất bản. Cho lưu draft và kéo thả (có nút lên/xuống keyboard fallback). Hiển thị lỗi từng câu; preview của tác giả không tạo attempt.

Trang Tạo đề mới cho phép nhập trực tiếp câu hỏi và đáp án, xem trước và xuất bản trên cùng trang. Tác giả cũng có thể lưu bản nháp và mở trình chỉnh sửa để lấy câu từ ngân hàng, sắp xếp hoặc cấu hình nâng cao.

**Teacher dashboard:** danh sách lớp, bài được giao, số đã nộp/tổng người được giao, điểm trung bình và phân bố điểm, lọc trạng thái, xuất Excel. Phân biệt chưa làm với điểm 0. Không trộn lượt luyện tự do vào bảng điểm assignment.

**Admin dashboard:** số tài khoản, đề, lượt thi và báo cáo theo dữ liệu thật; filter/search/pagination; modal xác nhận khóa hoặc gỡ nội dung; nhật ký thao tác.

## 6. Taxonomy và Quiz Engine đa lĩnh vực

### 6.1. Danh mục động

`categories (lĩnh vực) → subjects (môn học) → topics (chủ đề)`; có thể có topic con qua `parent_id` cùng subject. Quiz có đúng một subject chính và nhiều topic qua câu hỏi, thêm tags tùy chọn. Câu hỏi trong một đề thông thường phải thuộc subject tương ứng; đề kiến thức tổng hợp dùng subject riêng với topic đa lĩnh vực do admin cấu hình. Không bắt buộc tạo module mới khi thêm môn.

Ví dụ dữ liệu seed: Ngoại ngữ > Tiếng Anh > Grammar/Vocabulary/Reading; CNTT > Java > Core/OOP; CNTT > JavaScript > ES6/DOM; Khoa học > Toán > Đại số/Hình học; Khoa học > Vật lý/Hóa học/Sinh học; Xã hội > Lịch sử/Địa lý; Tổng hợp > Kiến thức tổng hợp.

### 6.2. Loại câu hỏi V1

| type | UI trả lời | Quy tắc chấm |
|---|---|---|
| `single_choice` | Radio 2–6 phương án | Một option ID khớp đúng |
| `multiple_choice` | Checkbox 2–8 phương án | Tập option ID phải khớp chính xác, không phụ thuộc thứ tự; không partial credit |
| `true_false` | Hai lựa chọn Đúng/Sai | Boolean khớp đúng |
| `fill_blank` | Input một chỗ trống | So khớp với một trong các đáp án chấp nhận sau chuẩn hóa đã cấu hình |

- Mỗi câu có content, difficulty (`easy`, `medium`, `hard`), points nguyên 1–100 (default 1), subject, topic tùy chọn, tags tùy chọn, explanation. Không có điểm âm.
- Single có đúng một đáp án; multiple có ít nhất hai đáp án đúng và ít nhất một phương án sai; true/false có khóa boolean; fill có 1–10 đáp án chấp nhận, tối đa 200 ký tự/đáp án. Không tạo câu hỏi không có đáp án hoặc phương án trùng sau trim.
- Fill mặc định: Unicode NFC, trim, gộp chuỗi whitespace liên tiếp, so sánh không phân biệt hoa/thường theo quy tắc được kiểm thử trên PostgreSQL. Tùy chọn case_sensitive. Không tự bỏ dấu tiếng Việt, không fuzzy matching, không thực thi biểu thức. Câu số có thể lưu các biến thể chính xác như `0.5`, `0,5`, `1/2` nếu tác giả muốn. V1 không có symbolic math grading.
- Nội dung đọc hiểu dùng group/shared passage; group là block khi xáo trộn, câu con có thể đảo nội bộ nếu cấu hình cho phép. Không lặp passage trong payload của mỗi câu.
- Math/code là dạng nội dung, không phải grading type. Render LaTeX bằng KaTeX trust=false, code block chỉ highlight, không eval/execute. Rich text dùng schema JSON/Markdown allowlist, sanitize nếu sinh HTML, chặn raw HTML/script/iframe/unsafe links.
- Nghe hiểu audio/hình ảnh dùng content asset ở Phase 7, không thay đổi engine chấm điểm.

### 6.3. Contract dữ liệu câu hỏi (minh họa, không phải secret gửi client khi thi)

```json
{
  "type": "single_choice",
  "content": {
    "blocks": [
      {"kind": "text", "text": "She _____ to school every day."}
    ]
  },
  "options": [
    {"id": "a", "text": "go"},
    {"id": "b", "text": "goes"},
    {"id": "c", "text": "going"},
    {"id": "d", "text": "gone"}
  ],
  "difficulty": "easy",
  "points": 1,
  "topic_id": "uuid-example",
  "answer_key": {"option_ids": ["b"]},
  "explanation": "She là ngôi thứ ba số ít."
}
```

ID minh họa ở trên chỉ để đọc; triển khai dùng UUID opaque sinh phía hệ thống. `answer_key`/`explanation` chỉ xuất hiện trong RPC editor của chủ sở hữu hoặc RPC review đã được phép. Payload làm bài không có hai trường này, kể cả trường `is_correct`, solution, correct_index hay điểm từng phương án. Validate options/answer_key theo type ở SQL trước khi lưu/publish. Không dùng object spread từ private record để trả dữ liệu thi.

### 6.4. Chế độ và cấu hình đề

- `practice`: không giới hạn thời gian mặc định, có thể luyện lại (giới hạn tùy tác giả). Lời giải sau nộp; không mặc định cho xem đáp án từng câu khi bài vẫn đang mở. Review drill ở Phase 4 dùng nội dung đã được phép công bố.
- `exam`: bắt buộc `duration_seconds` (60–10.800), tính theo đồng hồ server. Max attempts mặc định 1, có thể cấu hình 1–20 hoặc null (không giới hạn nếu tác giả chọn).
- `assignment`: không phải type mới; là context giáo viên giao một version đề cho lớp, có lịch mở/đóng riêng. Dùng engine practice/exam chung. Context assignment tính lượt riêng với làm tự do.
- Visibility `private | unlisted | public`. Private: chủ đề và thành viên được giao trực tiếp qua lớp; unlisted: thêm quyền qua mã; public: người đăng nhập đủ điều kiện có thể bắt đầu. Owner luôn có quyền preview draft; preview không tạo điểm.
- `review_policy`: `immediate` (đề luyện tập mặc định), `after_close`, `score_only`. Score tổng hiển thị khi finalization hoàn tất; chi tiết câu/đúng sai/lời giải chỉ theo policy. after_close yêu cầu closes_at hữu hạn của version; không cho publish/giao bài nếu thiếu mốc đóng phù hợp. Với after_close, version phải có closes_at hữu hạn làm mốc release chung; mọi assignment dùng version này phải đóng không muộn hơn mốc đó. Xem mục 9.5 để tránh công bố sớm giữa các lớp.
- Cấu hình thêm: shuffle_questions, shuffle_options, passing_score (0–10), leaderboard_enabled (mặc định off cho exam), allow_report. Không có công bố điểm tự sửa từ client.
- Với đề thi kín, không tái sử dụng các câu/đáp án đã công bố trong đề luyện tập công khai; phiên bản mới không thể làm người dùng quên đáp án đã thấy. Chống gian lận chỉ ở mức cơ bản.

## 7. Database design (logical schema)

### 7.1. Quy ước

- PostgreSQL UUID primary keys (`gen_random_uuid()`), `timestamptz` cho mọi mốc thời gian, UTC tại database; hiển thị theo timezone người dùng. Không lưu ngày giờ thi dưới dạng chuỗi local.
- `public` là schema được Data API expose; `private` không expose. Chỉ grant quyền tối thiểu. Có thể đặt toàn bộ bảng nghiệp vụ nhạy cảm trong `private`; RPC công khai ở `public` với allowlist output. Không thêm `private` vào exposed schemas.
- Tất cả bảng có FK phù hợp, CHECK/UNIQUE và index cho FK thường xuyên query. Mặc định `created_at`, `updated_at` khi cần, DB chịu trách nhiệm timestamps. Không cho client tự sửa owner, role, điểm, thời gian, version đã publish hoặc khóa đáp án.
- Các bảng dưới đây là hợp đồng logic; Codex có thể tối ưu kiểu dữ liệu nhưng phải giữ nghiệp vụ và cập nhật docs/SCHEMA.md. Tạo migrations theo thứ tự phụ thuộc, không chỉ chạy SQL thủ công trên Dashboard.

### 7.2. Public schema — hồ sơ, danh mục và metadata an toàn

| Table | Fields chính | Ràng buộc và chú ý |
|---|---|---|
| `profiles` | id FK auth.users, display_name, role, status, leaderboard_opt_in, created_at, updated_at | id PK; role/status do DB/admin kiểm soát; không lưu email OAuth công khai; tên hiển thị 2–50 ký tự |
| `categories` | id, name, slug, description, icon_key, sort_order, is_active | slug unique; icon lấy từ allowlist |
| `subjects` | id, category_id, name, slug, description, is_active, sort_order | slug unique toàn hệ thống |
| `topics` | id, subject_id, parent_id nullable, name, slug, is_active | unique theo subject; parent cùng subject; chặn cycle |
| `quizzes` | id, owner_id, lifecycle, current_version_id nullable, moderation_status, created_at, archived_at | lifecycle `draft/published/archived`; current_version FK thuộc đúng quiz; không chứa secret/code |
| `quiz_versions` | id, quiz_id, version_no, title, description, subject_id, difficulty, mode, visibility, duration_seconds, max_attempts, opens_at, closes_at, review_policy, shuffle_questions, shuffle_options, passing_score, leaderboard_enabled, question_count, total_points, published_at | unique(quiz_id, version_no); version immutable sau publish; check opens_at < closes_at nếu có; không có draft nội dung ở bảng này |
| `tags` | id, name, slug | normalized unique; admin hoặc RPC có kiểm soát tạo |
| `quiz_version_tags` | version_id, tag_id | composite PK |

Để tránh lộ đề riêng tư do join từ Data API, `quizzes`, `quiz_versions`, tags mapping không grant SELECT rộng cho anon/authenticated; đọc catalog qua `list_public_quizzes` và `get_quiz_detail` trả allowlist các trường an toàn. `categories/subjects/topics` có thể đọc trực tiếp bằng RLS chỉ khi cả tổ tiên liên quan active. `profiles` chỉ cho SELECT hồ sơ chính mình; dữ liệu public tác giả chỉ trả display_name qua RPC, không trả role/status/email tùy tiện. Các bảng còn lại chỉ truy cập qua RPC theo nghiệp vụ.

### 7.3. Private schema — nguồn câu hỏi và version đề

| Table | Fields chính | Ràng buộc và chú ý |
|---|---|---|
| `question_banks` | id, owner_id, subject_id, title, description, archived_at | owner duy nhất |
| `question_groups` | id, bank_id, title, passage_blocks JSONB, archived_at | passage dùng chung, giới hạn payload |
| `questions` | id, bank_id, topic_id nullable, group_id nullable, type, content JSONB, options JSONB, difficulty, points, revision, archived_at | bank/topic/group phải cùng subject/bank tương ứng; option IDs immutable trong revision; lưu nguồn chưa publish |
| `answer_keys` | question_id PK, key JSONB, explanation JSONB | không expose; editor đọc riêng có kiểm tra owner |
| `quiz_drafts` | quiz_id PK, revision, config JSONB, updated_at | config chứa metadata đang chỉnh; không public |
| `quiz_draft_items` | quiz_id, question_id, position, points_override nullable | PK(quiz_id,question_id); unique(quiz_id,position); owner của quiz và question trùng nhau |
| `quiz_version_groups` | id, version_id, source_group_id nullable, passage_snapshot JSONB, title | copy tại publish; immutable |
| `quiz_version_items` | id, version_id, source_question_id nullable, group_version_id nullable, topic_id nullable, topic_label, type, content_snapshot JSONB, options_snapshot JSONB, position, difficulty, points | unique(version_id,position); version/group phải khớp; immutable |
| `quiz_version_keys` | version_item_id PK, key_snapshot JSONB, explanation_snapshot JSONB | private; đáp án bất biến của version |
| `quiz_access_codes` | quiz_id PK, code_hash unique, expires_at nullable, created_at | mã random mật mã tối thiểu 10 ký tự base32; lưu hash, chỉ trả plaintext lúc sinh mã; normalize case khi redeem |
| `quiz_access_grants` | quiz_id, user_id, granted_at, expires_at nullable, revoked_at nullable | composite PK; dùng cho unlisted; không thay quyền assignment |

Mọi thay đổi quiz published đều chỉnh draft, rồi publish version mới trong transaction. Copy câu hỏi, options, answer key, lời giải, điểm, nhóm đọc hiểu và nhãn topic cần cho lịch sử. Một lượt thi luôn gắn với đúng version đã bắt đầu, không dùng dữ liệu nguồn bị sửa sau đó. Draft mới có thể dùng câu hỏi từ ngân hàng do chính owner sở hữu. Archive thay cho xóa các nguồn đã được tham chiếu; không cascade làm mất lịch sử thi. Hạn chế nhân bản version không cần thiết (publish chỉ khi có thay đổi; giới hạn size và kiểm tra usage).

### 7.4. Private schema — lớp, giao bài, lượt thi

| Table | Fields chính | Ràng buộc và chú ý |
|---|---|---|
| `classes` | id, teacher_id, name, description, status, created_at | teacher owner; archive giữ lịch sử |
| `class_join_codes` | class_id PK, code_hash unique, expires_at nullable | regenerate chỉ thu hồi mã cũ, không xóa học sinh đã tham gia |
| `class_members` | class_id, user_id, joined_at, status | composite PK; active/removed; không hiển thị danh sách lớp công khai |
| `assignments` | id, class_id, quiz_version_id, title, opens_at, closes_at, created_at, status | version thuộc teacher; publish assignment pin version; không cho đổi version/cửa sổ sau khi có attempt (thay bằng assignment mới) |
| `assignment_members` | assignment_id, user_id, assigned_at, removed_at nullable | snapshot thành viên được giao; thêm thành viên mới bằng thao tác teacher; mẫu số thống kê dựa bảng này |
| `attempt_scopes` | user_id, scope_key, created_at | PK(user_id,scope_key); dùng row lock để kiểm soát attempt count và start đồng thời |
| `quiz_attempts` | id, user_id, quiz_id, version_id, assignment_id nullable, scope_key, start_request_id, status, started_at, deadline_at nullable, revoked_at nullable, review_release_at nullable, submitted_at nullable, finalized_at nullable, revision, raw_score nullable, max_score, score_10 nullable, passed nullable, correct_count nullable, wrong_count nullable, unanswered_count nullable, duration_seconds nullable, created_at | status `in_progress/submitted/expired`; unique(user_id,start_request_id); partial unique(user_id,scope_key) WHERE in_progress; score fields server-only |
| `attempt_items` | id, attempt_id, version_item_id, display_order, option_order JSONB nullable | unique(attempt_id,version_item_id), unique(attempt_id,display_order); không sao chép lại nguyên văn câu hỏi mỗi attempt |
| `attempt_answers` | attempt_id, attempt_item_id, response JSONB, saved_at, earned_points nullable, is_correct nullable | composite PK; composite FK đảm bảo item thuộc attempt; null/không có row là chưa trả lời; scoring fields server-only |
| `attempt_flags` | attempt_id, attempt_item_id, is_flagged | tùy chọn nếu cần đồng bộ flag; có thể gộp vào RPC batch; không ảnh hưởng điểm |
| `attempt_events` | id, attempt_id, event_type, received_at, count, metadata nhỏ | tùy chọn Phase 3; chỉ ghi sự kiện chuyển tab/thoát full-screen có giới hạn, không ghi nội dung clipboard/webcam |

`scope_key` chỉ DB sinh: `quiz:<quiz_uuid>` cho làm tự do (tính cả phiên bản cũ), `assignment:<assignment_uuid>` cho bài được giao. Một người không có hai attempt in_progress trong cùng scope. Count gồm tất cả attempt đã bắt đầu, kể cả hết hạn, không reset khi refresh hay publish version mới. Assignment membership xác định theo assignment_members còn hiệu lực và class_members active. Khi thành viên bị loại khỏi lớp, không bắt đầu/lưu/nộp mới; finalize lượt đã mở từ dữ liệu đã lưu và giữ kết quả lịch sử của chính họ theo review policy. Giáo viên xem dữ liệu của lớp mình. Tác giả xem bài đã nộp qua mã của đề mình sở hữu, gồm tên hiển thị, câu trả lời và điểm. Lượt tự luyện trên phiên bản công khai chỉ xuất hiện trong thống kê tổng hợp.

### 7.5. Private schema — cộng đồng và quản trị

| Table | Fields chính | Ràng buộc và chú ý |
|---|---|---|
| `favorites` | user_id, quiz_id, created_at | composite PK; không cho favorite đề không có quyền xem |
| `reviews` | id, quiz_id, user_id, rating, comment, status, created_at, updated_at | unique(quiz_id,user_id); rating 1–5; cần ít nhất một attempt đã finalize và quyền hiện tại; owner không tự đánh giá |
| `reports` | id, reporter_id, target_type, quiz_id nullable, version_item_id nullable, review_id nullable, reason, details, status, handled_by nullable, resolution nullable, created_at, handled_at nullable | FK và CHECK theo loại target; reporter có quyền thấy target; hạn chế gửi trùng/spam |
| `audit_logs` | id, actor_id, action, target_type, target_id, metadata JSONB tối thiểu, created_at | append-only từ RPC; không lưu token, answer payload hoặc email; admin đọc theo quyền |
| `rate_limits` | actor_key, action, window_start, counter | composite key; RPC có lock/upsert; dọn dữ liệu cũ có giới hạn; không coi là WAF |
| `import_batches` | owner_id, bank_id, client_batch_id, payload_hash, inserted_count, created_at | unique(owner_id,bank_id,client_batch_id); retry cùng payload trả receipt cũ, khác payload reject |

Không cần bảng leaderboard riêng; query aggregate từ attempts đã final và profiles opt-in. Không cần lưu mọi lượt xem trang. Thống kê quiz count có thể tính query hoặc cache theo nhu cầu sau benchmark; không increment từ client.

### 7.6. ERD rút gọn

```mermaid
erDiagram
  PROFILES ||--o{ QUIZZES : owns
  CATEGORIES ||--o{ SUBJECTS : contains
  SUBJECTS ||--o{ TOPICS : contains
  SUBJECTS ||--o{ QUESTION_BANKS : classifies
  PROFILES ||--o{ QUESTION_BANKS : owns
  QUESTION_BANKS ||--o{ QUESTIONS : contains
  QUESTIONS ||--|| ANSWER_KEYS : has
  QUIZZES ||--o{ QUIZ_VERSIONS : publishes
  QUIZZES ||--o| QUIZ_DRAFTS : edits
  QUIZ_DRAFTS ||--o{ QUIZ_DRAFT_ITEMS : includes
  QUESTIONS ||--o{ QUIZ_DRAFT_ITEMS : references
  QUIZ_VERSIONS ||--o{ QUIZ_VERSION_ITEMS : snapshots
  QUIZ_VERSION_ITEMS ||--|| QUIZ_VERSION_KEYS : has
  PROFILES ||--o{ CLASSES : teaches
  CLASSES ||--o{ CLASS_MEMBERS : includes
  PROFILES ||--o{ CLASS_MEMBERS : joins
  CLASSES ||--o{ ASSIGNMENTS : assigns
  QUIZ_VERSIONS ||--o{ ASSIGNMENTS : pins
  ASSIGNMENTS ||--o{ ASSIGNMENT_MEMBERS : targets
  PROFILES ||--o{ QUIZ_ATTEMPTS : takes
  QUIZ_VERSIONS ||--o{ QUIZ_ATTEMPTS : uses
  ASSIGNMENTS o|--o{ QUIZ_ATTEMPTS : contextualizes
  QUIZ_ATTEMPTS ||--o{ ATTEMPT_ITEMS : contains
  QUIZ_VERSION_ITEMS ||--o{ ATTEMPT_ITEMS : references
  ATTEMPT_ITEMS ||--o| ATTEMPT_ANSWERS : receives
  PROFILES ||--o{ FAVORITES : saves
  QUIZZES ||--o{ FAVORITES : bookmarked
  PROFILES ||--o{ REVIEWS : writes
  QUIZZES ||--o{ REVIEWS : rated
```

### 7.7. Index và performance

- FK indexes trên owner_id, subject_id, quiz_id, version_id, assignment_id, user_id, attempt_id, class_id; composite phù hợp query thực tế: attempts(user_id,started_at DESC), attempts(assignment_id,status), attempts(version_id,status), version_items(version_id,position), reports(status,created_at DESC), active class membership lookup.
- Index unique slug/code_hash và partial unique active attempt; không tạo index tràn lan. Catalog search có thể dùng `ILIKE` với escape wildcard, pagination 12–24, max 50. Nếu dữ liệu lớn, cân nhắc pg_trgm với EXPLAIN trước khi thêm.
- Không `select *` trong payload public. Lấy cột cần thiết, sort ổn định (timestamp + id). Tránh N+1; analytics aggregate trong SQL.
- JSONB chỉ dùng cho content/options/key/response/config linh hoạt; entity relationships dùng FK và cột có kiểu rõ ràng. Có CHECK size payload và validation function.

## 8. Backend contract: Supabase RPC

Không cần REST server riêng. Frontend gọi Supabase JS `supabase.rpc(name, params)` hoặc đọc danh mục an toàn có RLS. Tên hàm dưới đây là API contract logic; tạo đầy đủ signatures bằng migration, thống nhất với `docs/API.md`, không mock tên hàm mà chưa định nghĩa.

### 8.1. Public/read và hồ sơ

| RPC | Params logic | Return / quyền |
|---|---|---|
| `list_public_quizzes` | search, category_id, subject_id, topic_id, difficulty, sort, cursor, limit | metadata allowlist, chỉ current published version public, không archived/hidden, pagination |
| `get_quiz_detail` | quiz_id, assignment_id optional | metadata version đúng context, allowed, remaining_attempts, resumable_attempt_id nếu của mình; không key/câu hỏi |
| `get_my_profile` | none | hồ sơ auth.uid() |
| `update_my_profile` | display_name, leaderboard_opt_in | chỉ update fields cho phép, không role/status |
| `list_my_attempts` | cursor, limit, filters | history owner, finalize expired có giới hạn trước khi trả |
| `get_my_dashboard` | range | chỉ aggregate của bản thân, không leak review chưa release |

### 8.2. Creator

| RPC | Params logic | Quy tắc |
|---|---|---|
| `create_question_bank` | subject_id, title, description | member active; owner tự DB lấy auth.uid() |
| `list_my_question_banks` | filters/pagination | owner only |
| `list_my_questions` | bank_id, filters, cursor, limit | owner only, có thể trả đáp án để sửa |
| `save_question` | question_id nullable, bank_id, payload, expected_revision nullable | validate, key lưu riêng; lock/revision chống ghi đè |
| `save_question_group` | group_id nullable, bank_id, passage payload | owner, validate group |
| `archive_question` / `archive_question_bank` | id | owner; giữ version/history; draft có nguồn archived phải báo lỗi khi publish |
| `import_questions` | bank_id, rows, client_batch_id | max 50/batch; validate toàn batch, atomic, idempotent bằng import_batches receipt |
| `create_quiz_draft` | initial config | owner; sinh quiz + draft |
| `get_my_quiz_editor` | quiz_id | owner; draft config, items, revision; keys chỉ của owner |
| `save_quiz_draft` | quiz_id, config, ordered_items, expected_revision | owner; atomic update draft, check revision; validate ownership |
| `generate_draft_items` | quiz_id, bank_id, topic filters, easy_count, medium_count, hard_count, expected_revision | chọn ngẫu nhiên không trùng, đúng số lượng, báo thiếu từng nhóm, ghi draft atomically; chỉ chọn câu độc lập chưa thuộc group V1 |
| `publish_quiz` | quiz_id, expected_revision | validate tất cả; lock quiz/draft; tạo version + snapshots + keys; current_version cập nhật transaction |
| `archive_quiz` | quiz_id | ngừng start mới, không phá history; ongoing hợp lệ được hoàn thành |
| `rotate_quiz_code` | quiz_id, expires_at optional | unlisted only, owner; hash code, thu hồi grants từ mã cũ, trả mã mới một lần |
| `redeem_quiz_code` | code | active member; throttle, kiểm tra current unlisted, code expiry, owner active, ghi grant; trả quiz_id |
| `get_creator_analytics` | quiz_id, version_id optional, range | owner only; aggregate tổng số lượt/điểm; không lộ cá nhân ngoài lớp |

Tạo đề ngẫu nhiên V1 là sinh danh sách câu hỏi lúc tạo draft, tác giả preview và publish. Khi thi chỉ shuffle câu/option của version đã publish. Random selection riêng cho mỗi thí sinh là Phase 7, cần thiết kế grading/độ tương đương mới.

### 8.3. Attempt lifecycle

| RPC | Params logic | Return |
|---|---|---|
| `start_attempt` | quiz_id, assignment_id nullable, client_request_id UUID | attempt_id, safe quiz payload hoặc ID để fetch, server_now, deadline_at, revision, resumable |
| `get_attempt` | attempt_id | safe items/options/groups theo order đã lưu, saved_answers/flags của chính mình, server_now, deadline, revision/status; không key/solution |
| `save_attempt_answers` | attempt_id, expected_revision, changes[] | new_revision, accepted item IDs, saved_at/server_now; không trả điểm |
| `submit_attempt` | attempt_id, expected_revision, final_changes[] optional | status, score_10, result availability, warning nếu quá hạn; idempotent |
| `get_attempt_result` | attempt_id | summary; review details chỉ khi policy cho phép; finalize expired nếu cần |
| `list_wrong_questions` | cursor, filters | câu sai đã release, dedupe version_item_id, owner only |
| `finalize_expired_attempts` | scope/context được phép, limit <= 50 | số lượt chốt; owner/teacher chỉ trong phạm vi mình; không cho toàn hệ thống từ client thường |
| `log_attempt_event` | attempt_id, event_type, small counter | active attempt owner; giới hạn tần suất, không ảnh hưởng điểm tự động |

Ví dụ request/response an toàn (ID giả để minh họa):

```json
{
  "attempt_id": "attempt-uuid",
  "expected_revision": 3,
  "changes": [
    {"attempt_item_id": "item-uuid", "response": {"option_ids": ["option-uuid"]}, "flagged": false}
  ]
}
```

```json
{
  "attempt_id": "attempt-uuid",
  "status": "in_progress",
  "server_now": "2026-12-11T01:00:00Z",
  "deadline_at": "2026-12-11T01:45:00Z",
  "revision": 4,
  "accepted_item_ids": ["item-uuid"]
}
```

Response types: single/multiple `{option_ids:[...]}`, true_false `{value:true|false}`, fill_blank `{text:"..."}`; `response:null` nghĩa bỏ đáp án. SQL validate shape/type/length/option IDs và distinct, item thuộc attempt, không chấp nhận điểm hoặc user_id từ client. Kiểm tra top-level keys allowlist; max 100 changes hoặc ít hơn theo đề. Không lưu answer sai cấu trúc rồi mới xử lý khi nộp.

### 8.4. Classroom, community và admin

| RPC | Nghiệp vụ và kiểm tra |
|---|---|
| `create_class`, `update_class`, `archive_class` | teacher active, owner only |
| `rotate_class_code`, `join_class` | teacher owner tạo mã; active member redeem, throttle, không tự ghi teacher_id; không tự rejoin nếu bị teacher remove (teacher phải restore) |
| `list_my_classes`, `get_class_detail` | teacher owner hoặc member active; học sinh chỉ thấy dữ liệu lớp cần thiết, không điểm học sinh khác |
| `set_class_member_status` | teacher owner; audit; giữ history |
| `create_assignment` | teacher own class + own published version; pin version; snapshot assignment_members; validate window |
| `add_assignment_members`, `cancel_assignment` | teacher owner; thêm thành viên có chủ đích; cancel ngừng start và ghi rõ chính sách ongoing (cho hoàn thành hợp lệ đã bắt đầu) |
| `get_assignment_results` | teacher owner; finalize hết hạn theo batch; pagination, filter; best score mặc định, lượt chi tiết, count chưa làm |
| `toggle_favorite`, `list_my_favorites` | owner; quyền xem quiz, loại khỏi list nếu không còn quyền |
| `upsert_review`, `delete_my_review`, `list_quiz_reviews` | kiểm tra visibility, attempt, moderation; pagination |
| `get_leaderboard` | quyền xem context, opt-in, enabled; ranking policy mục 10 |
| `create_report`, `list_my_reports` | người dùng active, target được thấy; status riêng mình |
| `admin_list_users`, `admin_set_user_role`, `admin_set_user_status` | admin active; audit; guard admin cuối cùng trong transaction |
| `admin_save_category`, `admin_save_subject`, `admin_save_topic` | admin active; validate taxonomy; deactivate thay vì xóa dữ liệu đang dùng |
| `moderate_quiz`, `moderate_review`, `resolve_report` | moderator/admin active; chỉ phạm vi cần thiết; lý do và audit |
| `get_admin_metrics`, `list_admin_reports`, `list_audit_logs` | phân quyền tương ứng; filter/pagination; không dump PII/answer keys |

### 8.5. Error contract

Dùng error codes ổn định (SQL exception message/code map trong frontend), message tiếng Việt tại UI. Không trả stacktrace hoặc SQL internals.

`AUTH_REQUIRED`, `ACCOUNT_SUSPENDED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `REVISION_CONFLICT`, `QUIZ_NOT_PUBLISHED`, `QUIZ_NOT_OPEN`, `QUIZ_CLOSED`, `ATTEMPT_LIMIT_REACHED`, `ATTEMPT_EXPIRED`, `ATTEMPT_FINALIZED`, `INSUFFICIENT_QUESTIONS`, `INVALID_OR_EXPIRED_CODE`, `RATE_LIMITED`.

Không phân biệt mã sai với mã hết hạn hoặc tài nguyên không được cấp quyền nếu điều đó làm lộ thông tin. Giao diện có xử lý mạng, timeout, retry có backoff; không retry mutation vô hạn hoặc start/submit không idempotent. Nếu dùng `RAISE EXCEPTION`, transaction rollback cả cập nhật trước đó: với trường hợp cần chốt attempt hết hạn, hãy trả business result status/error envelope sau khi commit thay vì raise làm mất finalization. Tài liệu API phải mô tả trường hợp nào dùng error envelope.

## 9. Nghiệp vụ cốt lõi: vòng đời một bài thi

### 9.1. Publish version

1. RPC lock quiz/draft, xác thực owner active và expected_revision.
2. Validate subject active, question bank, question count 1–100, nội dung, đáp án, total_points > 0, schedule, mode, review policy và group membership.
3. Sinh `version_no` tiếp theo trong transaction. Snapshot từng câu và nhóm, key/giải thích, points, topic label, settings.
4. Cập nhật current_version_id/lifecycle. Version cũ immutable. Nếu publish thất bại, rollback cả transaction, không để version dở dang.
5. Khóa hoặc snapshot mã/grants theo visibility mới; private không dùng grants unlisted. Nếu owner chuyển quyền hoặc archive, giữ history theo chính sách.

### 9.2. Bắt đầu bài thi

1. Xác định auth.uid() và kiểm tra profile active. Resolve đúng quiz/version: current published cho self-practice/exam, pinned version cho assignment.
2. Kiểm tra quiz không archive/hidden, quyền visibility hoặc membership, cửa sổ mở/đóng, count. Nếu assignment, phải thuộc lớp và danh sách được giao; không dùng assignment của quiz khác.
3. Lock `attempt_scopes` của user/context. Tạo row với `INSERT ... ON CONFLICT DO NOTHING` rồi SELECT FOR UPDATE. Kiểm tra idempotency theo client_request_id và scope. Không cho tái sử dụng request_id cho scope khác.
4. Nếu còn attempt in_progress chưa hết hạn và user vẫn có quyền resume, trả chính attempt đó, không tạo lượt mới. Nếu đã hết hạn, finalize từ answers đã lưu trước khi kiểm tra count. Không tạo lượt mới khi max đã đạt. Nếu user dùng lại request_id cũ, trả trạng thái lượt cũ, không tạo lượt khác.
5. Sinh started_at bằng server clock. `deadline_at` là mốc sớm nhất trong các mốc có giá trị: started_at + duration (nếu timed), closes_at của version, closes_at của assignment. Nếu không có mốc nào, null. Không start nếu deadline <= started_at. Lưu review_release_at theo rule global release ở mục 6.4/9.5.
6. Tạo attempt và attempt_items. Tạo thứ tự câu/nhóm/option một lần trên server và lưu lại. Với group đọc hiểu, giữ block liên tục. True/false giữ nhãn semantic, không đổi ý nghĩa boolean. Reload không shuffle lại. Tạo UUID item và persist order.
7. Trả thông tin an toàn. Không cho browser tự cấp lượt hoặc tự chọn version ngoài context.

### 9.3. Đồng hồ và autosave

- UI tính thời gian còn lại dựa trên `deadline_at` + offset server_now; dùng timestamp thay vì giảm biến counter mỗi giây. Khi focus/reconnect, đồng bộ server_now; sử dụng monotonic clock khi phù hợp để tránh ảnh hưởng chỉnh giờ máy. Browser chỉ hiển thị, server mới quyết định hợp lệ.
- Sau mỗi thao tác, cập nhật state tức thì, ghi pending vào IndexedDB theo `user_id + attempt_id`, debounce 800–1200ms và gửi batch; flush khi chuyển câu/nộp/reconnect. Không phụ thuộc `beforeunload` để đảm bảo lưu.
- Chỉ một mutation save chạy tại một thời điểm trong cùng tab; expected_revision cập nhật từ response. Nếu response bị mất, fetch server state và reconcile; nếu conflict do tab khác, không overwrite âm thầm. UI cảnh báo và cho tải trạng thái server hoặc xác nhận giữ thay đổi chưa lưu nếu còn hạn.
- Server SELECT attempt FOR UPDATE rồi mới lấy `clock_timestamp()` để kiểm tra hạn (không dùng timestamp từ client). Chỉ update nếu owner active, attempt in_progress, còn hạn, item hợp lệ. Validate toàn batch trước khi commit. Tăng revision và lưu timestamp server. Không cập nhật nếu khóa/removed membership theo policy.
- Ranh giới deadline: thời điểm server kiểm tra sau khi lấy lock phải nhỏ hơn deadline. Request gửi trước nhưng đến muộn không được tính. Không backdate theo client.
- Nếu offline, giữ pending và cảnh báo rõ. Khi online trước hạn, sync. Khi đã hết hạn, discard pending chưa được DB chấp nhận (có thể hiển thị số câu chưa sync); không giả vờ đã lưu/nộp. Dọn pending khi logout hoặc finalize, namespace để không lộ đáp án giữa tài khoản cùng máy.
- Tại 0 giây, khóa input; cố gọi submit nếu online. Nếu browser đóng/offline, không thể cam kết tự submit tức thì. Dùng lazy finalization trong lần truy cập kết quả/history/dashboard tiếp theo; teacher có thể finalize expired theo batch. Không cần cron trả phí. Khi thống kê còn expired chưa chốt vì vượt batch, hiển thị số pending finalization và nút refresh.

### 9.4. Nộp và chấm điểm

Chỉ database function được chấm điểm; không tính điểm có giá trị chính thức trên browser.

```text
submit_attempt(attempt_id, expected_revision, final_changes):
  assert auth user active and owner
  lock attempt row FOR UPDATE
  if status already submitted/expired: return existing result (idempotent)
  check membership/permissions according to attempt policy
  now = server clock after lock
  if deadline exists and now >= deadline:
      ignore final_changes; finalize as expired from committed answers only
  else:
      validate expected_revision and final_changes atomically
      persist final_changes
      finalize as submitted
  for each attempt_item:
      read immutable private version key and committed response
      missing or null -> unanswered, 0 point
      correct according to type -> full item.points
      otherwise -> wrong, 0 point
  raw_score = sum(earned_points)
  score_10 = round(10 * raw_score / max_score, 2)
  passed = compare score_10 with version passing_score
  persist counts, raw_score, score_10, status, timestamps, duration
  return only allowed summary; no key unless release permits
```

- `duration_seconds` dùng server: manual submit lấy `submitted_at - started_at`; expired dùng `deadline_at - started_at` (không tính thêm thời gian chờ lazy finalization). `finalized_at` ghi thời điểm xử lý thật. `submitted_at` có thể null cho expired; UI hiển thị kết thúc theo deadline.
- `correct_count + wrong_count + unanswered_count = question_count`. Điểm numeric, round một lần, không dùng floating point client làm nguồn chân lý. Passing score theo điểm /10 đã round và documented.
- Multiple choice exact set; duplicate ID bị validate reject. Fill sử dụng hàm normalize chung cho author validation và grading, test Unicode. Correct/wrong/earned_points không trả trước review release nếu policy chỉ cho score.
- Submit, save, finalize đều lock cùng attempt; race được serial hóa; gọi submit hai lần trả kết quả giống nhau; không thể mutate score sau finalize.
- Finalization khi đã bị thu hồi quyền làm bài: hàm nội bộ có thể chốt dữ liệu đã lưu tại thời điểm thu hồi theo chính sách được ghi audit (lưu revoked_at làm effective cutoff); người học không được gửi thêm đáp án. Tách helper private khỏi RPC công khai; teacher không được tự truyền điểm vào helper.

### 9.5. Công bố kết quả và version integrity

- Tổng điểm/đạt-rớt được trả cho chủ lượt thi sau finalize. Với `score_only` hoặc `after_close` chưa release, không trả từng câu đúng/sai, số đúng/sai/bỏ trống, breakdown topic, đáp án hoặc explanation. Điều này giảm leak chi tiết; điểm tổng vẫn có thể làm lộ thông tin gián tiếp khi được thi lại, nên exam mặc định max_attempts=1.
- `after_close`: thời điểm công bố chung của version là `quiz_versions.closes_at` bắt buộc. Tất cả assignment của version phải kết thúc không muộn hơn mốc này. `review_release_at` snapshot mốc chung tại start, không được release sớm chỉ vì lớp này kết thúc trước lớp khác. Không sửa mốc của version đã publish. Nếu cần các lịch thi khác nhau, publish version mới với bộ câu hỏi bảo mật phù hợp.
- `immediate`: review đầy đủ sau finalize; `score_only`: không công bố chi tiết trong V1. Không có API trả key chung cho người học. `list_wrong_questions`, analytics cá nhân và leaderboard đều dùng cùng quy tắc release, không tạo side channel tiết lộ từng câu.
- Tác giả có thể xem key của đề chính mình trong creator; quyền này khác với learner. Không dùng account tác giả làm test bảo mật học sinh. Không chia sẻ key/explanation sang catalog, search index, source bundle, local storage hoặc realtime.
- Moderator hide quiz: ngừng start mới; đối với nội dung bị gỡ vì vi phạm, không cho fetch nội dung/đáp án sau hide (chỉ summary an toàn). Có thể chốt attempt đã mở bằng dữ liệu đã lưu; ghi audit. Archive thông thường khác hide, vẫn giữ review theo policy nếu không vi phạm.

## 10. Chức năng bổ sung bắt buộc V1

### 10.1. Excel import/export

- Tải template `.xlsx` sinh bằng ExcelJS tại frontend. Sheet `Questions`, header: `type`, `topic_slug`, `difficulty`, `points`, `question`, `option_a` đến `option_h`, `correct_answer`, `explanation`, `case_sensitive` (tùy chọn). Single dùng `B`, multiple dùng `A,C`, true_false dùng `TRUE/FALSE`, fill dùng chuỗi hoặc các biến thể cách bởi `|`; quy ước escape `\|` nếu đáp án chứa dấu phân cách, ghi rõ trong template.
- Chỉ hỗ trợ `.xlsx` V1, không macro `.xlsm`, không eval formula, không nhận file thực thi. Giới hạn đề xuất 2 MB/file, 500 dòng/lần import, 50 dòng/batch DB. Parse local, preview, lỗi dòng/cột, cho chỉnh hoặc bỏ dòng lỗi có xác nhận. Không upload nguyên file lên Storage. Validate lại server, batch atomic; import lớn có thể partial giữa các batch, UI ghi rõ batch nào thành công và idempotency ngăn import trùng khi retry.
- Xuất bảng điểm `.xlsx` client-side: tên hiển thị, trạng thái, số lượt, điểm cao nhất, thời gian, ngày nộp theo lớp. Không email trừ khi có yêu cầu và quyền rõ ràng; không export toàn hệ thống. Ghi text cell dưới dạng string, không formula object, trung hòa giá trị bắt đầu `=`, `+`, `-`, `@` khi xuất CSV hoặc Excel cần thiết. Chỉ xuất dữ liệu đã được cấp quyền; fetch theo page với giới hạn.

### 10.2. Random Exam Generator

Tác giả chọn ngân hàng, chủ đề, tổng câu và số dễ/trung bình/khó (UI có thể chuyển % sang số nguyên bằng largest remainder hoặc input số trực tiếp). Tổng phải đúng. Nếu thiếu pool, báo số có/thiếu từng nhóm và yêu cầu chỉnh; không âm thầm giảm số câu hoặc lặp câu. Group đọc hiểu không tách lẻ trong generator V1 (chọn group thủ công). Có thể chọn lại trước publish. Không dùng AI.

### 10.3. Lớp học và thống kê

- Teacher tạo lớp, chia sẻ mã lớp, quản lý roster. Học sinh tham gia bằng mã; không cần gửi email invitation.
- Tạo assignment từ version đã publish của chính teacher, chọn người được giao hoặc toàn bộ thành viên active tại thời điểm giao, đặt thời gian mở/đóng. Thêm thành viên sau đó phải explicit. Version và cấu hình chấm immutable.
- Báo cáo: số được giao, chưa bắt đầu, đang làm, hết hạn chưa chốt, đã hoàn thành; điểm trung bình chỉ từ người có kết quả, mặc định lấy best score theo từng người; hòa điểm chọn lượt nộp sớm hơn, tie-break id. Tỷ lệ hoàn thành = người đã finalize / người được giao còn hiệu lực; tỷ lệ đạt = người đạt / người đã finalize; mẫu số 0 hiển thị N/A. Không tính điểm 0 cho người chưa làm.
- Với learner: số lượt, điểm trung bình, biểu đồ theo thời gian và môn; breakdown chủ đề chỉ từ lượt có review được công bố. Weakness analysis = tỷ lệ đúng theo topic trên các câu đã review, có count mẫu; n<5 ghi "chưa đủ dữ liệu". Không gọi đây là AI đánh giá năng lực.
- Review câu sai: lấy item đã release, cho làm lại dưới dạng practice drill riêng, feedback; không thay đổi kết quả gốc hoặc tự động tăng leaderboard. Đáp án đã release có thể gửi cho drill, nhưng không dùng drill như bài thi chính thức.

### 10.4. Cộng đồng

- Favorite toggle; lưu và bỏ lưu. Review 1–5 sao và comment tối đa 500 ký tự, người có lượt đã chốt mới được đánh giá, không tự review đề mình. Không HTML tùy ý.
- Leaderboard opt-in, nickname/display_name do user chọn, không hiện email/UID, tối đa 50 kết quả/trang. Chỉ quiz có bật leaderboard, phạm vi version hiện tại hoặc assignment cụ thể (không trộn version/context có độ khó khác nhau). Chọn best score mỗi người; sort score giảm dần, duration tăng dần, thời điểm kết thúc tăng dần, id ổn định. `exam` có deadline: không công bố leaderboard trước global close; nếu exam không có close thì leaderboard phải tắt. Assignment leaderboard chỉ thành viên lớp có quyền. Nếu user tắt opt-in, biến mất khỏi leaderboard. Không tuyên bố xếp hạng chống gian lận tuyệt đối.
- Chia sẻ link public hoặc mã unlisted (QR được tạo trên client). Mã riêng không xuất hiện trong catalog, analytics, log, URL referrer đến bên thứ ba. Rotation thu hồi grants mã cũ cho start mới; attempt hợp lệ đã bắt đầu vẫn resume, trừ moderation/ban/membership revoke. Private quiz không sinh mã public.
- Báo cáo lý do: sai đáp án, nội dung không phù hợp, spam, vi phạm quyền tác giả, khác. Moderator/admin có trạng thái `open/in_review/resolved/rejected`, lý do xử lý. Nội dung seed tự biên soạn hoặc có quyền dùng, không scrape/chép bộ đề TOEIC/IELTS có bản quyền.

## 11. Bảo mật, privacy và chống gian lận

### 11.1. RLS / privileges matrix

| Resource | Anonymous | Authenticated | Owner/Teacher/Admin |
|---|---|---|---|
| active taxonomy | SELECT cột an toàn | SELECT cột an toàn | admin RPC write |
| profiles | không đọc bảng | SELECT self | admin RPC scoped; self RPC update safe fields |
| public quiz metadata | catalog RPC | catalog/detail RPC theo access | creator/assignment RPC theo owner/context |
| private source/key/version items | không | không direct access | owner editor RPC hoặc review RPC có policy; không expose schema |
| attempts/answers/score | không | không direct access | learner self RPC, teacher assignment results RPC, creator aggregate RPC |
| class/assignment | không | membership RPC | teacher own class RPC |
| moderation/audit | không | report self RPC | moderator/admin RPC theo quyền |

- Explicit `ENABLE ROW LEVEL SECURITY` cho các bảng public tạo bằng migration; dùng policies deny-by-default. Bảng private không expose và không cấp schema usage/table privileges cho anon/authenticated trừ nhu cầu được kiểm chứng. Có thể bật RLS cho private defense-in-depth, nhưng không coi RLS là bảo vệ đủ khi hàm chạy với owner bypass RLS.
- Revoke default table/sequence/function grants theo schema và role một cách có chủ đích. Chỉ grant SELECT taxonomy an toàn, own profile khi cần; không grant INSERT/UPDATE/DELETE trực tiếp cho các bảng nghiệp vụ. Không thêm view public vô tình bypass RLS; nếu dùng view, kiểm tra `security_invoker` và grants.
- Dùng SECURITY INVOKER nếu đủ quyền. SECURITY DEFINER chỉ cho RPC cần truy cập private, đặt `SET search_path = ''`, schema-qualify tables/functions, tránh dynamic SQL hoặc dùng parameter binding. Kiểm tra `auth.uid()`, status, ownership, context và input trong từng RPC. Không tin `user_id`/role từ client.
- Revoke EXECUTE mặc định từ PUBLIC, anon và authenticated trên từng function; grant explicit cho RPC cần thiết. Thiết lập default privileges đúng role thực hiện migrations và test lại với function tạo sau này. Chỉ cấp anon cho RPC catalog/detail công khai an toàn; helpers private không callable từ Data API. Không coi grant EXECUTE là kiểm tra ownership.
- Không expose `service_role`, secret key, database password, Google client secret trong frontend, VITE env, git, source maps hoặc logs. `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` (hoặc anon key cho project cũ nếu được xác nhận) là public client config; bảo mật thực sự đến từ RLS/privileges/RPC.
- Bootstrap profile bằng trigger trên auth.users (hoặc cơ chế an toàn tương đương); metadata OAuth chỉ lấy display name đã validate, không tin role; không làm trigger phụ thuộc mạng. Kiểm tra trường hợp profile thiếu và hiển thị lỗi setup rõ.
- Không lưu raw token trong IndexedDB; Supabase Auth quản lý session. Clear cache TanStack Query và state riêng tư khi đổi user/logout. Không lưu câu hỏi bí mật, key hoặc review chưa release vào service worker/cache public.

### 11.2. Validation và abuse prevention

Giới hạn mặc định có thể điều chỉnh bằng config DB có audit: 100 câu/đề, 50 ngân hàng/user, 100 quiz/user, 5.000 câu nguồn/user, 10.000 ký tự cho nội dung một câu, 500 ký tự/option, 20.000 ký tự cho passage, 3.000 ký tự lời giải, 100 items/save batch, 50 câu/import batch, 24 đề/trang (max 50), 50 thành viên/lớp (kiểm thử tải trước khi tăng), 10 lớp/teacher. Giới hạn tổng JSON payload bằng byte size, không chỉ đếm phần tử; báo lỗi tiếng Việt.

- Mã quiz/lớp dùng CSPRNG, hash bằng hàm PostgreSQL được cấu hình an toàn (ví dụ SHA-256 trên mã có entropy đủ), không dùng `Math.random` cho mã truy cập. Xử lý collision bằng retry có giới hạn. Mã không phải chứng thực danh tính, chỉ cấp access grant sau OAuth. Throttle redeem: gợi ý 5 lần thất bại/phút và 30 lần/giờ/account; thêm throttle start/publish/report theo actor. Không lưu raw code trong audit. Failed-redeem counter phải commit (trả business envelope thay vì throw làm rollback counter). Đây là chống lạm dụng cơ bản, không phải WAF chống distributed attack.
- Validate giới hạn tại DB kể cả khi bypass form. Unique/check constraints và row locks chống race; tránh check-then-insert ngoài transaction. RLS không bảo vệ riêng từng cột nếu đã grant UPDATE bảng rộng, vì vậy role/score/owner chỉ mutate qua RPC kiểm tra rõ ràng.
- Render text an toàn. Chặn stored XSS qua quiz title, explanation, review, import, code block, URLs và OAuth redirect. Không dùng `dangerouslySetInnerHTML` với nội dung user nếu chưa sanitize. Không nhúng external iframe/script; kiểm soát CSP/headers trên hosting và test OAuth hoạt động.
- Dùng TLS, `Referrer-Policy` phù hợp (ưu tiên no-referrer cho link mã), không track người dùng bằng dịch vụ analytics bên ngoài mặc định. Không lưu địa chỉ nhà, số điện thoại, trường/lớp thật nếu không cần, email không hiển thị public. Không thu thập webcam, mic, clipboard hoặc fingerprint.
- Cung cấp chính sách quyền riêng tư/điều khoản nội dung ngắn, kênh báo cáo/xóa dữ liệu. Khi public cho học sinh chưa thành niên, chủ dự án cần đánh giá yêu cầu pháp lý, đồng ý/giám hộ và chính sách trường phù hợp; không coi tài liệu kỹ thuật này là tư vấn pháp lý. V1 không yêu cầu ngày sinh để tạo profile.
- Thiết kế quy trình chủ dự án xử lý yêu cầu xóa tài khoản: xác minh danh tính, xóa hoặc ẩn danh dữ liệu phù hợp, xử lý lịch sử lớp theo quyền và chính sách giữ dữ liệu; dùng thao tác quản trị đặc quyền có audit, không đặt service_role trong browser. Không có nút "xóa tài khoản" giả chưa thực hiện nghiệp vụ.

### 11.3. Anti-cheat mức cơ bản

- Server shuffle, deadline, max attempt, scoring, version immutable là bắt buộc. Browser `visibilitychange` và fullscreen exit nếu bật chỉ là tín hiệu tham khảo, không tự trừ điểm hoặc kết luận gian lận. Fullscreen không bắt buộc trên mobile/trình duyệt không hỗ trợ.
- Không cố chặn DevTools, tắt copy/paste toàn trang hoặc khóa phím hệ thống. Điều đó không ngăn gian lận thực tế và có thể làm giảm accessibility.
- Sự kiện lưu theo batch/count, giới hạn tần suất. Không ghi thời gian bấm phím hoặc nội dung clipboard. Teacher xem số sự kiện như dấu hiệu cần xác minh, không phải bằng chứng chắc chắn.

## 12. Cấu trúc source code

```text
quizhub/
  public/
    _headers                     # CSP/Referrer-Policy/etc sau khi test
    favicon.svg
  src/
    app/
      App.jsx
      router.jsx
      providers.jsx
      queryClient.js
    components/
      ui/                        # shadcn JavaScript components
      layout/                    # PublicLayout, DashboardLayout, AdminLayout
      feedback/                  # Skeleton, EmptyState, ErrorState, ConfirmDialog
      quiz/                      # QuizCard, QuestionRenderer, MathBlock, CodeBlock
    features/
      auth/                      # auth provider, guards, callback, OAuth
      catalog/                   # taxonomy, filters, detail, search
      profile/
      creator/                   # question bank, editor, wizard, generator, import
      exam/                      # runner, timer, sync, review, result
      analytics/                 # dashboard, history, weak topics
      classroom/                 # classes, assignment, gradebook
      community/                 # favorites, reviews, leaderboard, reports
      admin/
    lib/
      supabase.js
      env.js
      errors.js
      idb.js
      validation.js
      time.js
      format.js
    hooks/
    stores/
      examStore.js
      themeStore.js
    styles/
      globals.css
    main.jsx
  supabase/
    config.toml                  # local config if CLI used
    migrations/
      <timestamp>_init.sql
      <timestamp>_taxonomy_profiles.sql
      <timestamp>_quiz_authoring.sql
      <timestamp>_exam_engine.sql
      <timestamp>_analytics_community.sql
      <timestamp>_classroom.sql
      <timestamp>_moderation.sql
    seed.sql                     # non-sensitive reference data only
    tests/                       # SQL / integration security tests
  tests/
    unit/
    integration/
    e2e/
    fixtures/                    # demo content and isolated local tests
  docs/
    SCHEMA.md
    API.md
    SECURITY.md
    SETUP_SUPABASE.md
    DEPLOYMENT.md
    TEST_PLAN.md
    IMPLEMENTATION_STATUS.md
  .env.example
  .gitignore
  eslint.config.js
  vite.config.js
  package.json
  package-lock.json
  README.md
  QUIZHUB_PROJECT_PLAN.md
```

Feature folders có thể tách `components/`, `pages/`, `api.js`, `schemas.js`, `hooks.js`, `utils.js` theo độ lớn. Ưu tiên feature-based architecture, không tạo hàng trăm folder rỗng. RPC wrappers ở feature API module, không gọi Supabase rải rác trong UI. UI component không chứa grading secret. Route-level lazy loading cho creator, admin, analytics, Excel parser. Không tạo fake DB/local mock fallback cho production; demo route và local test fixtures phải tách rõ ràng.

### 12.1. Frontend state

- Auth provider: session, profile, trạng thái loading/error, signInWithGoogle, signOut, refresh profile. Query keys chứa user/context khi cần; reset private cache khi auth change.
- TanStack Query: dữ liệu server, stale time hợp lý cho taxonomy/catalog, retry giới hạn. Không cache key bí mật global, không persist review chưa công bố. Mutation invalidate query liên quan.
- Exam store: attemptId, revision, currentIndex, responses, flags, pendingChanges, sync status, server time offset. Không có `answerKey` trong store làm bài. Khôi phục từ server trước, đối chiếu IndexedDB pending theo đúng user/attempt.
- Theme store: dark/light/system, lưu preference local. Không dùng Zustand như cơ chế xác thực/authorization.

### 12.2. Environment variables

`.env.example`:

```dotenv
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-public-publishable-key
```

Tên biến thống nhất với code; nếu dùng project cũ hỗ trợ anon key, document rõ cách điền giá trị public tương ứng. Không dùng service_role. `.env`, `.env.local`, các file secret và credential đều gitignored. Validate env sớm; hiển thị hướng dẫn thiếu config thay vì crash mơ hồ. Test dùng env riêng, không tự gọi remote production khi thiếu biến local.

## 13. Roadmap triển khai theo phase

Các phase là thứ tự thực hiện và cổng nghiệm thu, không phải thời gian cam kết. Ước lượng tham khảo cho một người đã biết React, dùng Codex hỗ trợ: vài tuần cho lõi, thêm nhiều tuần cho V1 đầy đủ; phụ thuộc kỹ năng SQL, UI, kiểm thử và setup OAuth. Ưu tiên hoàn thiện luồng end-to-end nhỏ trước khi thêm tính năng.

### Phase 0 — Repository & nền tảng UI

- [ ] Inspect repo, xác định môi trường Node/npm phù hợp với Vite, khởi tạo React JavaScript nếu chưa có.
- [ ] Cài Tailwind, shadcn/ui, router, query, Supabase SDK và lint/test tối thiểu; lockfile.
- [ ] Layout public/dashboard/admin, theme switch, responsive navbar/sidebar, feedback components.
- [ ] Tạo env example, cấu trúc docs, README, scripts, route placeholder rõ ràng; không show chức năng chưa xong như đã hoạt động.
- [ ] Tạo Supabase migration workflow local, init schema/private grants strategy; kiểm tra CLI/Docker nếu có.

**Gate:** `npm install` (hoặc `npm ci` khi có lock), `npm run lint`, `npm run test`, `npm run build` thành công; landing/layout responsive; không secret trong Git; README chạy local rõ. Ghi rõ nếu local Supabase chưa chạy được.

### Phase 1 — Auth, taxonomy, admin nền tảng

- [ ] Migration profiles + taxonomy + trigger + RLS/grants + role/status helpers.
- [ ] Google OAuth, callback, sign out, auth guards, profile page, route restore an toàn.
- [ ] Seed categories/subjects/topics tự biên soạn; catalog taxonomy từ DB.
- [ ] Admin bootstrap hướng dẫn; admin user/category CRUD qua RPC; audit role/status.
- [ ] Test member vs admin, anonymous vs authenticated, suspended account.

**Gate:** hai account test khác nhau chỉ đọc hồ sơ chính mình; member không đổi role/status hoặc sửa taxonomy; admin hợp lệ thêm môn mới và frontend hiển thị mà không sửa source; không tự cấp admin qua metadata. OAuth thật chỉ đánh dấu pass khi đã xác thực callback trên môi trường được cấu hình.

### Phase 2 — Question bank & authoring

- [ ] Private question bank, groups, answers, drafts/version tables và owner RPC.
- [ ] CRUD bank, question editor 4 types, math/code, shared passage.
- [ ] Wizard đề thi, sắp xếp, preview, validation, publish immutable version.
- [ ] Public catalog/quiz detail, tìm kiếm, filters, pagination, private/unlisted settings.
- [ ] Join code generation/redeem, QR/link sharing, access checks.

**Gate:** member A tạo đề Tiếng Anh, Toán, Java và publish được; member B xem metadata public nhưng không đọc draft, private bank hay answer keys qua API; sửa nguồn rồi publish version mới không thay đổi version cũ; đề sai cấu trúc không publish; mã hết hạn/rotate bị xử lý đúng.

### Phase 3 — Quiz runner & server-side exam engine

- [ ] Attempt schemas, server-side start/save/submit/result, locks, revision, idempotency.
- [ ] Runner responsive, navigation, flags, timer, order persistence, autosave + IndexedDB.
- [ ] Offline/reconnect/reload, expired lazy finalization, review policy, score UI.
- [ ] Chấm 4 types, weighted points, max attempts, schedule, shuffle.
- [ ] Log sự kiện tab nếu bật; cảnh báo rõ giới hạn anti-cheat.

**Gate:** hoàn thành end-to-end tạo đề → publish → người học làm bài → nộp → điểm/lịch sử. Grade đúng test fixture; không thể đọc key/sửa điểm bằng DevTools/API; concurrent start không vượt lượt; submit hai lần không tạo hai kết quả; reload giữ order và answers; hết giờ không nhận đáp án đến muộn; kiểm thử review release theo DB clock. Sau phase này có MVP thi hoạt động thật.

### Phase 4 — Công cụ, lịch sử và cộng đồng

- [ ] History, dashboard cá nhân, review câu sai đã release, thống kê topic/môn.
- [ ] Random generator từ bank, Excel import với template/preview/idempotency.
- [ ] Favorites, reviews, leaderboard opt-in; báo cáo nội dung.
- [ ] Creator analytics tổng hợp, export dữ liệu phù hợp quyền.

**Gate:** import file hợp lệ và báo lỗi dòng sai; retry batch không duplicate; generator đủ số câu theo độ khó, thiếu thì báo rõ; xếp hạng đúng tie-break; không tiết lộ review policy qua analytics hoặc leaderboard; không lộ kết quả người khác.

### Phase 5 — Classroom & assignments

- [ ] Teacher tạo lớp, mã lớp, roster, join, remove/restore.
- [ ] Assignment pin version, snapshot thành viên, lịch mở/đóng, context-based attempt.
- [ ] Bảng điểm, biểu đồ, filter, xuất Excel; no-result khác 0 điểm.
- [ ] Kiểm tra quyền teacher, membership revoke, context isolation.

**Gate:** teacher T1 giao bài cho lớp A, T2 và người ngoài không xem bảng điểm; học sinh chỉ thấy bài được giao và điểm mình; phiên bản đề mới không làm đổi assignment đã pin; self attempt không tính vào bảng điểm assignment; deadline lớp không làm review release sớm; Excel chứa đúng roster/grade.

### Phase 6 — Moderation, quality, deploy-ready

- [ ] Admin/moderator dashboard, reports queue, hide/unhide nội dung, audit, suspension và taxonomy deactivation.
- [ ] Accessibility, mobile test, empty/error states, optimize bundle, SQL query performance, quota guard.
- [ ] Hoàn tất tests và tài liệu setup/deploy/backup, dữ liệu demo bản quyền phù hợp.
- [ ] Production build và smoke test trên môi trường được cấp phép; không tự deploy remote nếu user chưa cho phép.

**Gate:** tất cả P0/P1 có nghiệm thu; `lint/test/build` pass; security tests pass trên Supabase local hoặc test project đã được phép; không còn blocker P0, không fake kết quả. Nếu OAuth/remote chưa được cấu hình, báo `deploy-ready` có điều kiện, không gọi `production verified`.

### Phase 7 — Mở rộng tùy chọn

Chỉ triển khai khi user duyệt scope, V1 ổn định và còn đủ free quota:

- Image/audio question: private Storage bucket, asset reservation RPC, giới hạn MIME/size (ảnh 500 KB, audio 2 MB gợi ý), tổng quota per author và project, cleanup orphan, signed URL ngắn hạn sau authorization. Không public bucket chứa media đề thi kín; test cross-user access. Audio phát HTML5; không cần trả phí TTS. Web Speech API chỉ là hỗ trợ luyện tập tùy trình duyệt, không coi là audio đề thi chuẩn.
- Matching/ordering: response schema và grading mới, migration và test riêng. Essay chỉ manual grading nếu được yêu cầu; không AI chấm.
- Flashcard/spaced repetition, huy hiệu, bộ sưu tập, follow creator.
- Live Quiz: tối đa 20–30 người/phòng ban đầu, Realtime có authorization, server timestamp và RPC grading; không dùng broadcast client làm nguồn điểm. Đo quota concurrent/messages trước khi mở rộng; không giả định 50k MAU thi realtime cùng lúc.
- Random subset theo từng attempt, import định dạng khác, hỗ trợ i18n interface, PDF export nếu cần. Không thêm paid service tự động.

## 14. Testing & acceptance criteria

### 14.1. Test strategy

- Unit: validate content/types, normalize text reference cases, formatting, timer, sync/revision, Excel parser, pagination/filter state. Không dùng JS scoring trong production làm nguồn điểm; fixture unit grading nếu có chỉ để kiểm tra expected DB results.
- Component: editor mỗi type, keyboard navigation, form validation, runner state, confirm submit, loading/empty/error, dark mode.
- SQL/integration: chạy migrations từ database local trống, seed, RLS, privilege, RPC contract, transactions, locks, grading. Test bằng JWT của các user thực sự khác nhau qua Data API (không dùng postgres/service_role để chứng minh RLS). Test direct REST calls, RPC không có token, IDOR, role escalation.
- E2E: Playwright với local Supabase test accounts (chỉ local/isolated fixture, không mở password bypass trong production). Nếu Google OAuth chưa được cấu hình hoặc test runner không thể tự đi qua Google UI, ghi test OAuth là manual pending và kiểm tra thật bằng account được phép. Test desktop và mobile.

### 14.2. Test cases bắt buộc

| ID | Case | Kết quả mong đợi |
|---|---|---|
| T01 | Guest đọc danh mục public và quiz metadata | Thành công, không chứa key hoặc câu hỏi bí mật |
| T02 | Guest gọi start/creator/admin RPC | Bị từ chối |
| T03 | Member gửi role=admin qua update profile/metadata/direct REST | Không thể đổi role |
| T04 | User B đọc/sửa bank/draft/attempt của A bằng ID | Không có dữ liệu hoặc FORBIDDEN/NOT_FOUND |
| T05 | REST query private schema hoặc exposed answer keys/view | Không truy cập được |
| T06 | Member gọi private helper hoặc admin RPC qua API | EXECUTE denied/forbidden |
| T07 | Admin suspend user đang có token | RPC nghiệp vụ tiếp theo bị chặn, không chờ token hết hạn |
| T08 | Hai admin đồng thời cố bỏ admin cuối cùng | Luôn còn admin active, transaction guard hoạt động |
| T09 | Thêm môn học mới từ admin | Catalog tự hiện, không cần sửa code |
| T10 | Publish đề single/multiple/true-false/fill hợp lệ | Snapshot và total_points đúng |
| T11 | Publish đề không key, option trùng, topic sai, group sai | Reject toàn transaction |
| T12 | Sửa câu nguồn sau publish | Version cũ và kết quả cũ không đổi |
| T13 | Private/unlisted/public access và mã hết hạn | Chỉ người được phép start; unlisted không xuất hiện catalog |
| T14 | Rotate mã; thử mã cũ hoặc grant cũ | Không start mới; attempt ongoing hợp lệ vẫn có thể resume |
| T15 | Redeem sai nhiều lần | Throttle được commit; không bypass bằng lỗi rollback |
| T16 | Start hai request song song cùng scope, max=1 | Chỉ một attempt, trả resume/idempotent |
| T17 | Start khi hết thời gian hoặc hết lượt | Reject; client clock không có tác dụng |
| T18 | Reload khi đang làm | Cùng attempt, order, deadline, đáp án đã lưu |
| T19 | Hai tab save cùng revision | Một commit; tab còn lại conflict, không silently overwrite |
| T20 | Gửi option ID không thuộc item, item khác attempt, duplicate option | Reject cả batch |
| T21 | Mất mạng rồi reconnect trước deadline | Đồng bộ pending đúng owner/revision; UI trạng thái rõ |
| T22 | Offline đến sau deadline | Chỉ đáp án server đã nhận đúng hạn được tính |
| T23 | Save/submit sát deadline đồng thời | Serialize đúng cutoff; không dùng giờ client |
| T24 | Đóng browser khi hết giờ rồi mở history | Lazy finalize từ committed answers; không tạo lượt mới |
| T25 | Submit liên tiếp hoặc retry do mất response | Cùng score/status; không double count |
| T26 | Grading: single 2đ đúng, multiple 3đ sai thiếu option, T/F 1đ đúng, fill 4đ đúng | raw=7/10, score_10=7.00, correct=3, wrong=1, blank=0 |
| T27 | Fill: Unicode NFC, spaces/case, dấu tiếng Việt, accepted variants | Match đúng rule, không fuzzy ngoài cấu hình |
| T28 | Bài có câu bỏ trống | Blank count đúng, 0 điểm câu đó; không coi thành chưa làm cả bài |
| T29 | review immediate/score_only/after_close | Chỉ trả fields được phép, không key/đúng sai/analytics leak trước release |
| T30 | Assignment A đóng sớm hơn B cùng version | Review chỉ release ở global version close |
| T31 | Member tự PATCH score/status/deadline qua Data API | Bị chặn |
| T32 | Generator thiếu câu khó | Báo số thiếu, không lặp hoặc giảm âm thầm |
| T33 | Excel row sai, batch retry, formula-like cell | Báo lỗi, không trùng dữ liệu, không execute formula |
| T34 | Teacher khác lớp và người ngoài truy cập gradebook | Không có dữ liệu |
| T35 | Học sinh làm quiz tự do ngoài assignment | Không ghi vào bảng điểm lớp |
| T36 | Thành viên bị remove khi đang thi | Không lưu/nộp thêm; dữ liệu đã lưu chốt theo policy |
| T37 | Chưa làm vs điểm 0; export gradebook | Hai trạng thái khác nhau; roster/điểm đúng |
| T38 | Leaderboard opt-out, tie-break, version/context isolation | Đúng quyền/xếp hạng, không lộ email/UID |
| T39 | Stored XSS qua quiz title/explanation/review/Excel | Render text an toàn, không chạy script |
| T40 | OAuth redirect URL ngoại / malformed | Reject và điều hướng nội bộ an toàn |
| T41 | Logout A rồi login B cùng browser | Không thấy cache/IndexedDB pending của A |
| T42 | Moderator hide quiz/report | Ngừng start mới, không fetch nội dung vi phạm, audit đầy đủ |
| T43 | Responsive 360px/768px/1440px, keyboard, dark mode | Không overflow nghiêm trọng, làm/nộp bài được |
| T44 | Không có Supabase env hoặc backend mất kết nối | Lỗi setup/network rõ, không sinh điểm hoặc dữ liệu fake |
| T45 | Build production + deep link `/attempt/:id` / OAuth callback | SPA routing hoạt động, no secret trong bundle |

Với testcase T26, giả định 4 câu tổng điểm 10, tổng đúng 7 điểm. Nếu review chưa release chỉ assert tổng điểm tại learner API; counts assert ở SQL fixture hoặc sau release. Tất cả testcase có thể tách thành nhiều automated tests. Không đánh dấu PASS nếu chưa chạy.

### 14.3. Performance target (mục tiêu thử nghiệm, không phải cam kết)

- Một đề tối đa 100 câu chữ, payload không chứa key, không N+1 request mỗi câu; page catalog max 50 items.
- Test tối thiểu 20 user mô phỏng làm bài 40 câu, start/save/submit có staggered load trên local/test project được phép; kiểm tra DB consistency, thời gian phản hồi p95 và error rate. Mục tiêu p95 RPC thường dưới 2 giây trong điều kiện test; nếu không đạt, ghi kết quả và tối ưu. Không tự load-test production/free project từ xa hoặc vượt quota.
- Không có mutation loop/polling mỗi giây; timer client-side, batch autosave, query cache. Theo dõi kích thước DB thực tế sau seed và test bằng công cụ Postgres/dashboard, không suy ra capacity chỉ từ số user.

## 15. Dữ liệu mẫu ban đầu

Tạo seed taxonomy idempotent và fixture đề demo tự biên soạn; không dùng credentials mặc định trên production. `supabase/seed.sql` chỉ chứa reference data không nhạy cảm hoặc local-only test setup được tách riêng. Nội dung sample có thể import qua template/fixture sau khi chủ project tạo account demo. Không insert auth user/password giả vào project production.

| Đề mẫu | Số câu mục tiêu | Nội dung |
|---|---:|---|
| Tiếng Anh — Ngữ pháp cơ bản | 15 | Single choice, fill_blank, passage ngắn |
| Toán học — Đại số | 15 | Phương trình, phân số, LaTeX |
| Java — Core và OOP | 15 | Single/multiple, code block |
| JavaScript — Kiến thức nền tảng | 15 | DOM, ES6, true/false, code |
| Lịch sử Việt Nam | 10 | Câu tự biên soạn, sự kiện chính xác |
| Địa lý / kiến thức tổng hợp | 10 | Đa dạng chủ đề, true/false |

Mục tiêu 80 câu mẫu cho bản demo V1; Codex có thể tạo fixture nhỏ (4–12 câu) để test phase lõi trước, bổ sung và kiểm tra tính chính xác trước khi public. Tất cả câu hỏi/lời giải seed phải được người quản trị rà soát nội dung; không quảng cáo là đề thi chính thức TOEIC/IELTS/THPT nếu chỉ là đề luyện tập tự biên soạn.

## 16. Setup local, Supabase và deployment

### 16.1. Local development

1. Cài Node.js LTS tương thích phiên bản Vite đã chọn, npm, Git. Cài Supabase CLI và Docker nếu dùng local stack; đây là công cụ dev miễn phí, không yêu cầu tự vận hành backend production.
2. `npm ci` nếu đã có lockfile (lần khởi tạo dùng npm install), sao chép `.env.example` thành `.env.local` và điền config public của môi trường được phép.
3. Nếu local Supabase được cấu hình: `supabase start`, `supabase status`, `supabase db reset` **chỉ local** để áp migrations/seed. Dùng đúng URL/key local hiển thị bởi CLI; không ghi key thật vào README. Không chạy reset remote.
4. `npm run dev` (Vite mặc định 5173 hoặc port thực tế). Test qua browser desktop/mobile viewport.
5. Cấu hình scripts tối thiểu: `dev`, `build`, `preview`, `lint`, `test` (run một lần), `test:watch`, `test:e2e`; thêm `test:db` nếu setup SQL/CLI có thể chạy. README ghi đúng scripts thực tế, không liệt kê lệnh chưa tạo.

### 16.2. Supabase Free hosted — thao tác người dùng khi sẵn sàng

- Tạo/chọn project Free, chọn region phù hợp, lưu DB password an toàn. Không tự chọn plan trả phí. Kiểm tra free quota của organization.
- Apply migrations bằng CLI hoặc SQL Editor theo docs, chỉ sau khi người dùng cho phép; không tự link/push/reset remote. Nếu dùng SQL Editor, giữ đầy đủ file migration trong repo và ghi version đã apply để tránh drift. Kiểm tra RLS/grants/private schema sau apply.
- Copy project URL và publishable key vào `.env.local` hoặc Cloudflare env. Không đưa service_role hoặc DB password cho frontend.
- Tạo Google OAuth Web Client trong Google Cloud Console, cấu hình consent screen và test/publishing mode thích hợp, scopes tối thiểu cần cho sign-in. Đăng ký callback URL Supabase provider hiển thị (thường `https://<project-ref>.supabase.co/auth/v1/callback`) trong Google Authorized redirect URIs; nhập client ID/secret vào Supabase Dashboard Auth Google provider, không vào Vite. Supabase redirect allowlist gồm `http://localhost:5173/auth/callback` và URL deployed `/auth/callback` chính xác; Site URL đúng production. Không mở wildcard rộng cho production. Kiểm tra docs chính thức nếu dashboard/API thay đổi.
- Đăng nhập account admin được chỉ định, bootstrap role bằng thao tác SQL đặc quyền có hướng dẫn (không endpoint public), tạo account teacher/member riêng để test. Không hardcode email hoặc dùng cùng admin account cho tất cả vai trò.
- Smoke test Google login/logout, catalog, create/publish, start/save/submit, RLS isolation, assignment nếu đã có. Nếu OAuth consent còn test mode, ghi rõ chỉ test users được đăng nhập cho đến khi cấu hình phù hợp.

### 16.3. Cloudflare Pages Free

- Deploy static Vite SPA từ Git repo được người dùng chọn hoặc direct upload build output. Build command `npm run build`, output `dist`, framework Vite/React, Node version tương thích.
- Đặt env public `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` ở build configuration; Vite env được bundle, không dùng cho secret.
- Kiểm tra SPA fallback của Pages cho deep links. Không tạo top-level `404.html` gây mất fallback mặc định; nếu chọn `_redirects` hoặc config khác thì test cụ thể `/quiz/:id`, `/attempt/:id`, `/auth/callback` và refresh. Không cần Pages Functions/Workers backend.
- Dùng subdomain `.pages.dev`, HTTPS, thêm URL vào Supabase redirect allowlist, test callback. Cấu hình security headers phù hợp; test CSP không chặn Supabase/Auth hoặc render KaTeX cần thiết.
- Không tự deploy, publish repo, bật custom domain hay paid add-on nếu user chưa đồng ý. Nếu chỉ có code local, cung cấp chính xác bước còn thiếu.

### 16.4. Backup và vận hành

Free plan không được giả định có backup production/point-in-time recovery như paid plan. Trước demo/upgrade migration, hướng dẫn export/backup bằng công cụ Supabase/Postgres phù hợp, lưu bản sao riêng an toàn, test restore local khi khả thi. Không đưa dump chứa user data/key lên Git hoặc public. Kiểm tra quota database/storage/egress, project pause sau thời gian không hoạt động, rotate credentials khi lộ. Dọn dữ liệu test theo policy, không xóa kết quả thật tùy tiện. Không dùng fake traffic để né policy pause của nhà cung cấp.

## 17. Definition of Done và deliverables

V1 được coi là hoàn thành khi:

- Luồng end-to-end thật: tạo account → tạo ngân hàng đa môn → tạo đề/publish/chia sẻ → học sinh start/save/reload/submit → DB chấm → history/review theo policy → teacher giao bài và xem/export gradebook → admin/moderator kiểm duyệt.
- Mọi P0/P1 hoàn thành hoặc có deviation được người dùng duyệt; không có fake button/mock data trên luồng bắt buộc. Giao diện responsive và light/dark.
- Migrations tái tạo database từ local trống; quyền được test bằng các role/user khác nhau; không lộ key hoặc khả năng tự sửa score. Các limitations anti-cheat, offline, free quota được ghi trong docs.
- Test/lint/build chạy và có kết quả thực tế. Nếu bị chặn vì môi trường, liệt kê rõ lệnh, nguyên nhân, cách chạy lại; không chứng nhận pass.
- README mô tả cài đặt, env, Google OAuth, Supabase Free, bootstrap admin, seed, chạy test và deploy; có docs/API.md, SCHEMA.md (ERD), SECURITY.md, TEST_PLAN.md, IMPLEMENTATION_STATUS.md.
- Source code dễ đọc, JavaScript nhất quán, không secret/paid dependency/unused backend. Không thêm API key giả rồi coi là đã kết nối thật.

Sản phẩm cuối gồm repository code, migration SQL, seed/fixture, test suite, README, tài liệu API/ERD/security/setup/deploy và build static `dist` có thể deploy. URL website thật chỉ khi đã deploy và xác minh với sự đồng ý của user. Không yêu cầu báo cáo Word/PDF trong scope này.

## 18. Rủi ro và quyết định thiết kế

| Rủi ro | Biện pháp |
|---|---|
| Scope quá rộng cho một người | Phase 0–3 MVP trước, Phase 4–6 hoàn thiện V1, Phase 7 opt-in |
| Đáp án/điểm bị sửa qua DevTools | Private schema, allowlist RPC, RLS/grants, server scoring, security tests |
| Nộp trễ hoặc mất mạng | Deadline server, batch autosave, local pending, lazy finalization; minh bạch phần chưa sync |
| Câu hỏi bị sửa sau thi | Immutable version snapshots, attempt pins version |
| Lộ đáp án từ đề luyện công khai | Dùng bộ câu riêng cho exam kín; global release policy; không hứa chống gian lận tuyệt đối |
| Supabase Free đầy hoặc pause | Quota guard, giới hạn nội dung, không media V1, backup, kiểm tra usage |
| Google OAuth/SMTP setup | Google OAuth V1, manual setup có docs, không giả email service hoạt động |
| Thi đồng thời quá nhiều | Benchmark có phép, batch, no realtime core, giới hạn quy mô, không hứa MAU = concurrency |
| Câu hỏi cộng đồng sai/bản quyền | Seed tự biên soạn, review/report/moderation, owner kiểm tra nội dung |
| Bảo mật dữ liệu học sinh | Data minimization, opt-in leaderboard, class scoped access, privacy policy trước public |

Các quyết định chưa được người dùng chỉ định chi tiết: tên QuizHub, theme indigo, Supabase thay Firebase, Google OAuth-only cho V1, role teacher được admin cấp, số câu/đề và giới hạn quota, release policy, roadmap và stack cụ thể. Đây là mặc định đề xuất để Codex có thể bắt đầu không cần hỏi từng chi tiết; ghi lại khi cần thay đổi. Nếu phát sinh quyết định ảnh hưởng chi phí, production data, bảo mật hoặc phạm vi lớn, dừng phần đó và báo user; tiếp tục công việc local an toàn có thể làm được.

## 19. Nguồn kỹ thuật chính thức

Đã đối chiếu các trang pricing, database functions, RLS, SMTP và Cloudflare Pages limits ngày 11/12/2026. Các link setup khác là tài liệu tham chiếu để Codex kiểm tra khi triển khai. Không chốt số version library trong plan vì có thể thay đổi.

- Supabase pricing: https://supabase.com/pricing
- Supabase billing/usage: https://supabase.com/docs/guides/platform/billing-on-supabase
- Supabase database functions: https://supabase.com/docs/guides/database/functions
- Supabase API security: https://supabase.com/docs/guides/api/securing-your-api
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase custom SMTP: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase Google Auth: https://supabase.com/docs/guides/auth/social-login/auth-google
- Supabase redirect URLs: https://supabase.com/docs/guides/auth/redirect-urls
- Supabase local development: https://supabase.com/docs/guides/local-development
- Cloudflare Pages limits: https://developers.cloudflare.com/pages/platform/limits/
- Cloudflare Pages serving behavior: https://developers.cloudflare.com/pages/configuration/serving-pages/
- Vite: https://vite.dev/guide/

## 20. Prompt khởi động cho Codex

Sau khi đặt file `QUIZHUB_PROJECT_PLAN.md` tại root của repository, dùng prompt sau:

```text
Đọc kỹ toàn bộ QUIZHUB_PROJECT_PLAN.md và kiểm tra repository hiện tại.
Đây là tài liệu yêu cầu và đặc tả kỹ thuật chính của dự án QuizHub.

Hãy triển khai theo thứ tự Phase 0 đến Phase 6, bắt đầu từ phase chưa hoàn thành sớm nhất.
Trong lượt đầu tiên, hoàn thành Phase 0 và bắt đầu Phase 1 nếu điều kiện cho phép.
Không chỉ viết lại plan: hãy tạo/sửa code, migration, test và tài liệu thực tế.

Yêu cầu bắt buộc:
- React + Vite + JavaScript/JSX, Supabase Free, Cloudflare Pages static.
- Không TypeScript frontend, không backend server riêng, không API AI hay dịch vụ trả phí.
- Tất cả môn học dùng chung Quiz Engine và danh mục động.
- Không hardcode answer keys trong luồng thi thật; chấm điểm, deadline, lượt thi và phân quyền ở Supabase SQL/RPC.
- Không tạo mock thay cho backend thật, không bỏ qua RLS, không sửa role/score trực tiếp từ client.
- Không push/deploy/apply migration remote hoặc nâng cấp plan nếu chưa được tôi cho phép.

Trước khi sửa: kiểm tra code hiện có và tránh ghi đè thay đổi của tôi.
Sau mỗi phase: chạy lint/test/build khả dụng, cập nhật docs/IMPLEMENTATION_STATUS.md,
ghi file đã sửa, kết quả kiểm thử thực tế, blocker và phase tiếp theo.
Nếu thiếu credentials, hãy hoàn thành mọi phần local an toàn có thể làm,
tạo hướng dẫn setup rõ ràng và không giả vờ đã kết nối Supabase thành công.

Bắt đầu thực hiện ngay Phase 0.
```

Khi tiếp tục phiên làm việc sau, yêu cầu Codex đọc file plan và `docs/IMPLEMENTATION_STATUS.md`, kiểm tra git status rồi tiếp tục phase chưa hoàn thành sớm nhất; không khởi tạo lại dự án.

# Bảo mật và quyền riêng tư

## Cập nhật đăng nhập 13/12/2026

Email/password qua Supabase Auth thay Google OAuth trong UI. Mật khẩu chỉ gửi tới Auth qua SDK, không log, không lưu vào database ứng dụng hoặc mã nguồn; password field được xóa sau khi gửi. Lỗi credential dùng thông báo chung. Người dùng tự đăng ký qua Supabase `signUp`; metadata chỉ có full_name, role/status do trigger/DB quyết định. Đăng ký không có session chỉ hiển thị thông báo chung, không tự cấp quyền và không khẳng định email tồn tại. Cấu hình SMTP/rate limit/confirmation trên hosted; UI khôi phục mật khẩu chưa có. Profile trigger, RLS/RPC và role/status vẫn quyết định quyền. Giữ cơ chế xóa cache/IndexedDB khi logout hoặc đổi user. Các ghi nhận OAuth bên dưới là lịch sử/đường callback cũ.


**Trạng thái:** Phase 1 đã viết profile/taxonomy RLS, RPC kiểm tra quyền, audit và Google OAuth PKCE. SQL đã kiểm tra bằng PGlite với role/claim context; 6 suite JWT/Auth/PostgREST/race local đã pass12/12/2026; Google OAuth local1 account đã pass; hosting/production còn pending. Yêu cầu đầy đủ tại [mục 11 của plan](../QUIZHUB_PROJECT_PLAN.md).

## Biên tin cậy

Browser chỉ nhận dữ liệu cần hiển thị. Supabase PostgreSQL/RPC quyết định phân quyền, thời gian, số lượt, chấm điểm và thời điểm công bố review. `private` schema chứa câu hỏi, answer key và dữ liệu thi nhạy cảm; không expose qua Data API. Bảng `public` bật RLS, quyền bảng/function cấp theo allowlist. SECURITY DEFINER RPC cần `search_path` an toàn, kiểm tra `auth.uid()`, status, ownership và mọi input.

## Secrets và cấu hình

Chỉ `VITE_SUPABASE_URL` và publishable/anon key được phép vào frontend sau khi tích hợp. Đây là public config, không phải cơ chế bảo mật. Không đưa `service_role`, DB password, Google client secret hoặc token vào `VITE_`, Git, source map, log hay tài liệu. `.env.local` là file local được gitignore; `.env.example` đã có các biến public rỗng cho frontend.

## Dữ liệu người dùng và nội dung

Không trả email, UID, đáp án hoặc kết quả của người khác qua catalog, leaderboard hay analytics. Leaderboard yêu cầu opt-in. Review theo `immediate`, `after_close` hoặc `score_only` và không bị lộ qua endpoint phụ. Render quiz, review, Excel input và URL như dữ liệu không tin cậy; tránh raw HTML/script và spreadsheet formula injection. Không thu webcam, micro hay clipboard cho V1.

## Kiểm chứng trước khi công bố

Kiểm tra RLS/grants với guest, member A/B, teacher, moderator và admin qua Data API, không chỉ kết nối bằng role đặc quyền. Bao gồm IDOR, tự nâng role, sửa score, đọc key, expired attempt, race condition và logout/login đổi user. Ghi kết quả thật trong [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md); đối chiếu ca T01–T45 tại [TEST_PLAN.md](TEST_PLAN.md). Không coi test PGlite/mock frontend là chứng nhận luồng OAuth, JWT/Data API hoặc concurrency của Supabase thật. Xem `docs/TEST_PLAN.md` để chạy stack test khi có Docker.

## Kiểm soát Phase 1

Trigger chỉ lấy tên OAuth đã giới hạn 2–50 ký tự, bỏ qua role/status metadata. RPC sửa profile chỉ nhận tên và opt-in; admin mutation kiểm tra trạng thái DB, audit cùng transaction, khóa chung cho đổi role/status và chặn tự hạ quyền/tự khóa. Taxonomy parent cần đúng subject và không tạo cycle. Route guard phục vụ UX; quyền bảng/RPC mới là biên bảo vệ. Callback chỉ đổi PKCE code một lần, loại bỏ code khỏi URL khi lỗi, không hiển thị lỗi SQL/provider thô. AuthProvider xóa query cache khi đổi session và bỏ qua profile response cũ. Chưa có IndexedDB dữ liệu thi trong Phase 1.

## Kiểm soát Phase 2

Private bank/question/key/draft/snapshot không có quyền trực tiếp cho anon/authenticated, kể cả tài khoản app admin. Owner RPC xác định user từ auth.uid; draft/question revision kiểm tra trước khi ghi. Metadata public dựng từ allowlist, không spread record private. Snapshot có trigger bất biến; nguồn archive không cascade xóa lịch sử. KaTeX dùng trust=false, giới hạn macro/size; highlight.js chỉ tạo markup đã escape, text React không parse HTML. Editor/review answer payload chỉ tồn tại trong cache owner có user key và bị clear khi đổi identity.

Mã 32 ký tự thuộc alphabet base32 (A–P), sinh từ UUID v4 CSPRNG với 122 bit ngẫu nhiên, chỉ giữ SHA-256 tại DB. UI chỉ giữ plaintext trong bộ nhớ trang; không persist. Redeem sai không phân biệt nonexistent/expired/revoked/không được cấp quyền; counter được commit bằng error envelope. Meta referrer và `public/_headers` đặt no-referrer để hạn chế lộ mã qua referrer. Các kiểm soát JWT/PostgREST và race đa request đã pass trên Supabase local.

## Kiểm soát Phase 3

Không có grading JS chính thức. DB quyết định quyền start, count, version, order, cutoff, revision và điểm. Row lock chung cho save/submit/finalize; cutoff lấy sau lock bằng clock_timestamp. Receipt bảo vệ idempotency cả resume request; scope đếm xuyên version. Responses chỉ lưu khi batch hợp lệ toàn bộ; RPC không nhận score/user/deadline do client tự chọn.

Payload đang làm chỉ có nội dung cần thiết và đáp án đã nhập của chính learner; key/is_correct/earned_points bị loại. Review counts/items/keys chỉ release theo policy; hide chặn cả nội dung review. Revocation được audit một lần và chốt từ committed answers. Lượt hợp lệ đã mở vẫn tiếp tục sau archive, publish mới hoặc đổi mã; không dùng việc thu hồi grant mã để sửa lịch sử.

IndexedDB `quizhub-pending` chỉ giữ response/flag chưa đồng bộ, revision và metadata bản nháp theo user/attempt/writer; không cache câu hỏi, key, review chưa release hay token. Writes chờ transaction complete. Mất phiên tăng epoch để chặn queued write cũ. Bản nháp còn trên máy có thể khôi phục khi đăng nhập lại đúng tài khoản. Chủ động đăng xuất xóa bản nháp của tài khoản đó. Đăng nhập vào tài khoản khác dọn bản nháp của chủ sở hữu khác. Finalization dọn pending của attempt. Pending từ reload cần user xác nhận, nhiều writer không ghi đè nhau trong storage. Conflict vẫn cần xử lý sau offline/reconnect; response mất được reconcile với server trước khi retry. Không gửi pending sau local expiry, không hứa offline submit thành công.

Timer UI dùng server sample + monotonic clock, resync khi focus/visible/online, không gọi API mỗi giây. Browser timer chỉ hiển thị; [PostgreSQL clock_timestamp](https://www.postgresql.org/docs/current/functions-datetime.html) mới là cutoff chính thức. [IndexedDB transaction complete](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event) xác nhận commit transaction, không phải cam kết dữ liệu luôn bền vững khi thiết bị/browser bị tắt đột ngột. Event logging chỉ bật khi user chọn, không tự phạt điểm.

## Kiểm soát Phase 4

- Topic/drill chỉ lấy snapshots đã released, không suy ra key từ score_only hoặc after_close chưa đến giờ. Drill feedback JS chỉ cho nội dung đã công bố, không tạo attempt/write score. Creator chỉ nhận aggregate, không learner identity/response/individual score.
- ExcelJS/charts lazy-load; parser trong Worker với timeout 10 giây. Kiểm tra extension .xlsx, 2 MB, ZIP central-directory tổng 20 MB/500 entries, 500 dòng; từ chối macro/external links/embeddings, encrypted/ZIP64 và cell formula/hyperlink/object. Không eval hay tin cached formula result. Giới hạn này là defense-in-depth, không coi là sandbox tuyệt đối cho mọi workbook độc hại.
- Preview thuần text; server validate mọi dòng lại. Import batch tối đa 50, atomic và hash receipt theo owner/bank/client ID, retry giữ nguyên payload/UUID. Partial giữa các batch được báo riêng. Reload đóng phiên retry trên máy; reupload là phiên mới, có thể thêm bản sao, UI/hướng dẫn cảnh báo.
- Export chỉ dữ liệu RPC được cấp quyền, text là string và trung hòa ký tự formula đầu dòng. Own history cap 5.000, creator chỉ aggregate; không PII/whole-system export. Gradebook Phase 5.
- Review chỉ finalized learner khác owner, plain text, 1–5/500 chars; edit/delete/repost không gỡ moderation hidden. Reports own-only; target item cần released own access, rate limit và dedup. Moderator actions Phase 6.
- Leaderboard chỉ opt-in/active/current version/free context, không email/UID; không công bố exam trước global close, after_close cũng được gate. Opt-out đổi ngay trên lần đọc tiếp theo. Query cache theo user, staleTime 0/refetch focus, invalidate sau profile/community writes; identity change vẫn clear cache toàn bộ.

Dependency overrides cho ExcelJS (`unzipper` 0.12.5, `uuid` 11.1.1, `glob` 14.0.6) được khóa trong package-lock; roundtrip template/parse/export đã kiểm tra với API đang dùng. `npm audit` hiện 0 vulnerabilities; cần kiểm tra lại khi nâng dependency. Supabase JWT/PostgREST/race local đã chạy đạt.

## Kiểm soát Phase 5

Classroom chỉ `teacher` active sở hữu lớp. Member/admin/moderator không tự nhận teacher_id từ input hay có quyền xem gradebook. Learner cần cả class_members active và assignment_members chưa removed; roster trả rỗng cho học sinh, get_assignment_attempts không cho truyền user_id người khác. Private tables/helpers không exposed/callable.

Mã lớp32 chars CSPRNG chỉ lưu hash, optional expiry, rotate không xóa membership; join throttle30/giờ và generic invalid-code envelope. Người bị loại không tự rejoin bằng mã, cần teacher restore. Hạn mức V1:10 lớp lưu giữ/teacher,50 thành viên lưu giữ/lớp (gồm removed),100 assignments/lớp. Export bounded50, không UID/email; text neutralized và điểm null khác0.

Assignment FK pin đúng quiz/version và người được giao; context trigger ngăn đổi lịch/version sau khi tạo. Class/user context từ DB, receipt bind assignment, không trộn lượt tự luyện. Opening checks cả hai lịch, cutoff min duration/global close/class close; release giữ global version close. Private quiz assignment không cấp quyền đọc catalog/key hoặc free start.

Khóa advisory lớp luôn trước attempt row cho learner write/start và teacher roster/finalize. Remove thu hồi snapshot, khóa/chốt ongoing từ committed responses tại cutoff, audit; không nhận late payload. Restore lớp cần explicit add lại assignment, count đã dùng không reset và revoked attempt không sống lại. Cancel/class archive giữ ongoing hợp lệ, dừng new starts. Hide/account/teacher revoke vẫn chặn ghi. Own history/review giữ đúng release policy sau removal.

Giáo viên quản lý lớp đọc điểm, trạng thái lượt và chi tiết bài đã nộp trong bài được giao. RPC chi tiết xác minh lớp, bài giao, phiên bản và lượt nộp, rồi trả câu trả lời và điểm từng câu từ snapshot. Đáp án chuẩn và lời giải tiếp tục nằm trong các RPC editor hoặc review đã được cấp quyền. Tác giả xem thống kê gộp của lượt làm tự do. RPC bài nộp qua mã chỉ mở cho chủ đề và giới hạn theo phiên bản đã ghim, trạng thái đã nộp và phạm vi ngoài lớp. Payload chỉ gồm tên hiển thị, câu trả lời và điểm. Leaderboard giữ phạm vi lớp, phiên bản và chính sách công bố. Cache theo tài khoản và làm mới khi trở lại trang. Mã lớp, danh sách học sinh và bảng điểm chỉ lưu trong bộ nhớ phiên.

Nhận xét chung và nhận xét từng câu được lưu riêng theo lượt đã nộp. RPC ghi nhận xét kiểm tra giáo viên quản lý lớp, mã từng câu trong lượt và revision. RPC kết quả của học sinh chỉ trả nhận xét thuộc lượt của chính học sinh khi chính sách cho phép xem chi tiết. Nhận xét hiển thị dưới dạng văn bản và điểm do máy chủ chấm.

SQL/PGlite, browser fixtures và các suite JWT/Auth/PostgREST local đã pass, gồm advisory-lock race thật. Live Phase5 suite xếp một learner save chờ transaction teacher remove để kiểm tra không ghi bằng quyền cũ khi lock được nhả; đã chạy đạt trên local disposable DB.

## Kiểm soát Phase 6

Moderator/admin chỉ xem public hoặc target có report hợp lệ; preview chỉ reported snapshot/review, không key, explanation, answers, source bank, roster, code hoặc reporter identity. Lý do và before/after audit bắt buộc. Status optimistic check tránh staff ghi đè quyết định khác. Moderator không truy cập full audit/users/taxonomy/usage/class gradebook của admin/teacher.

Persistent cutoff events bảo vệ cả gap hide→unhide, suspend→reactivate và teacher role withdrawn→restored. Min event từ sau start giữ đúng cutoff sớm nhất qua nhiều lần thay đổi; lazy finalize clip duration và chỉ chấm committed answers. Hide không lấy attempt locks trong transaction giữ quiz lock; staff batch finalize riêng <=50, chỉ event-revoked attempts. Profile refresh thay role/status dọn cache cùng user, suspension dọn pending local; server vẫn là authority.

Build từ chối secret/service-role key trong VITE config, kiểm tra URL không credentials. Header generator cho đúng Supabase origin, script-src self, worker self/blob, object/frame/base restrictions; không unsafe-eval. Zod jitless tránh CSP eval probe. Inline style vẫn cần cho KaTeX/Recharts; trust=false/escaping được giữ khi lazy renderer tải xong. Browser production tests đã thử math/code/template/Worker dưới CSP. Cloudflare headers/OAuth thật vẫn cần nghiệm thu trên môi trường được phép.

`check:build` quét credential patterns và manifest initial graph; không thay thế secret review tổng thể. Axe kiểm tra Home/moderation audit sáng/tối ở 3 viewport và keyboard dialog; không tuyên bố WCAG certification toàn hệ thống. Có error boundary cho chunk/network render failure, không đưa stack/error secrets ra UI.

Guards theo user từ phase trước được giữ, thêm 100 retained versions/quiz, DB usage admin-only và targeted indexes. Load20×40/p95 và Supabase JWT/PostgREST/races đã pass local; PGlite EXPLAIN4.000 report không thay thế load benchmark. Fixture backup/restore cũng đã diễn tập; retention dữ liệu thật không tự chạy; xem OPERATIONS.md và SEED_PROVENANCE.md.

Race hide/suspend chưa commit được xử lý bằng shared actor(s)/quiz access locks trong engine trước class/attempt locks; moderation/admin lấy exclusive matching access lock trước row mutation. Không nhận response từ snapshot visible/active cũ trong lúc revoke đang commit. Live suite có queued save chờ transaction hide và đã xác minh trên Supabase local thật. Operator raw SQL phải dùng maintenance offline hoặc RPC lock protocol.

Runtime chỉ đọc hai trường env URL/publishable key, không spread toàn import.meta.env vào bundle; build cũng từ chối VITE fields có secret/service-role/password/database credentials. Confirm/cancel buttons đặt type=button để không submit enclosing form ngoài ý muốn, có unit regression.

## An toàn cho kiểm thử local

Suite JWT/race và load chỉ nhận localhost qua guard chung `scripts/local-test-config.mjs`. Không cho query/fragment trong URL test: PostgreSQL `?host=...` có thể ghi đè authority hostname; cấm cả tham số đọc file certificate. Validate trước khi tạo HTTP/PG client. `.env.test.local` chỉ nạp trong tooling Node, shell được ưu tiên, không commit hay đưa service-role vào `VITE_`. `check:local` chỉ đọc và dùng thông báo cố định thay vì in lỗi driver có thể chứa credential; pass preflight không thay thế kiểm thử phân quyền.

Live browser test `test:e2e:local` dùng JWT thật, không network mocks; trace tắt để tránh ghi token. `.env.test.local` chỉ dành Node tooling, quyền600/gitignored; frontend `.env.local` chỉ có URL/public key. Docker Desktop port binding đã đặt Localhost by default và kiểm tra actual listeners loopback; không chỉ tin vào bridge network option. Google OAuth local1 account đã pass; cloud hosting chưa xác minh.

# Bảo mật và quyền riêng tư

**Trạng thái:** các kiểm soát dưới đây là yêu cầu từ [mục 11 của plan](../QUIZHUB_PROJECT_PLAN.md), chưa được triển khai hoặc kiểm chứng trong starter hiện tại.

## Biên tin cậy

Browser chỉ nhận dữ liệu cần hiển thị. Supabase PostgreSQL/RPC quyết định phân quyền, thời gian, số lượt, chấm điểm và thời điểm công bố review. `private` schema chứa câu hỏi, answer key và dữ liệu thi nhạy cảm; không expose qua Data API. Bảng `public` bật RLS, quyền bảng/function cấp theo allowlist. SECURITY DEFINER RPC cần `search_path` an toàn, kiểm tra `auth.uid()`, status, ownership và mọi input.

## Secrets và cấu hình

Chỉ `VITE_SUPABASE_URL` và publishable/anon key được phép vào frontend sau khi tích hợp. Đây là public config, không phải cơ chế bảo mật. Không đưa `service_role`, DB password, Google client secret hoặc token vào `VITE_`, Git, source map, log hay tài liệu. `.env.local` là file local được gitignore; tạo `.env.example` chỉ với placeholder khi code thực sự đọc biến môi trường.

## Dữ liệu người dùng và nội dung

Không trả email, UID, đáp án hoặc kết quả của người khác qua catalog, leaderboard hay analytics. Leaderboard yêu cầu opt-in. Review theo `immediate`, `after_close` hoặc `score_only` và không bị lộ qua endpoint phụ. Render quiz, review, Excel input và URL như dữ liệu không tin cậy; tránh raw HTML/script và spreadsheet formula injection. Không thu webcam, micro hay clipboard cho V1.

## Kiểm chứng trước khi công bố

Kiểm tra RLS/grants với guest, member A/B, teacher, moderator và admin qua Data API, không chỉ kết nối bằng role đặc quyền. Bao gồm IDOR, tự nâng role, sửa score, đọc key, expired attempt, race condition và logout/login đổi user. Ghi kết quả thật trong [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md); đối chiếu ca T01–T45 tại [TEST_PLAN.md](TEST_PLAN.md). Chưa có bằng chứng nào trong repository hiện tại cho phép tuyên bố các kiểm soát này đã hoạt động.

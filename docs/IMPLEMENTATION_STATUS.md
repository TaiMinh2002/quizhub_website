# Trạng thái triển khai

Cập nhật: 13/12/2026. Nguồn yêu cầu: [QUIZHUB_PROJECT_PLAN.md](../QUIZHUB_PROJECT_PLAN.md). Chỉ ghi pass cho kiểm thử đã chạy.

## Hosted sau khi chủ dự án chạy SQL — 13/12/2026

- Chủ dự án báo đã chạy `hosted-bootstrap.sql`. Kiểm tra lại `npm run check:hosted` **exit0**: Auth reachable, Email/public signup enabled, cần xác nhận email; taxonomy đọc được bằng publishable key. Blocker taxonomy404 ghi ở các mục trước đã được gỡ trong phạm vi probe này.
- Probe chỉ đọc không chứng minh cả7 migration hoặc login/profile/RLS đầy đủ đã nghiệm thu. Vẫn cần xác minh URL callback/email delivery, tự đăng ký/xác nhận/đăng nhập bằng user thật, cấp admin đầu tiên có audit và hai-user ownership/attempt smoke. Chưa có account/password thật được kiểm thử trong lượt này.
- Trước commit đã chạy lại lint,69 unit/component,17 SQL/PGlite,build/check:build đạt. Rà soát staged files không thấy credential patterns; env thật/artifacts/backups không được đưa vào Git. Workbook lazy lớn vẫn có warning.

## Tự đăng ký và đăng nhập — 13/12/2026

- Theo yêu cầu, người dùng tự tạo tài khoản tại `/register` (liên kết từ `/login`), không cần admin tạo từng user trong Dashboard. Form tên2–50 ký tự/email/password>=8/xác nhận password, duplicate guard và busy state, lỗi policy/weak-password/rate-limit; xóa password sau request. Frontend gọi `supabase.auth.signUp`, metadata chỉ `full_name`, callback returnTo nội bộ an toàn.
- Nếu Auth trả session, dùng auth event/profile hiện có để vào trang đích; nếu chưa có session, chỉ hiện hướng dẫn kiểm tra email chung, không cấp quyền/khẳng định tài khoản tồn tại. Callback PKCE hiện có hỗ trợ xác nhận email, `/register` bị loại khỏi returnTo để tránh loop. Profile trigger hiện có tạo member/active và bỏ qua metadata role, không cần migration mới.
- Đã kiểm tra read-only hosted: Email enabled, public signup enabled (`disable_signup=false`), email cần xác nhận (`mailer_autoconfirm=false`). `check:hosted` hiện báo cả signup/confirmation policy. Taxonomy vẫn trả404, nên chưa nghiệm thu signup/profile/login thực hoặc email delivery. Không tạo account/email giả trên hosted, không gửi mail hoặc thay policy/SQL remote trong lượt này.
- Cần cài schema/seed trên project được phép trước khi mở cho user đăng ký; đặt Site URL và callback frontend chính xác trong URL Configuration, kiểm tra dịch vụ gửi email/SMTP phù hợp. Không cần tạo user thủ công cho người dùng thông thường. Quên/đổi mật khẩu chưa có trong UI.
- Đã cập nhật plan/README/setup/rules/security/test docs thay chỉ dẫn login-only trước đó. Ghi nhận quản trị viên phải tạo user ở các mục cũ là lịch sử, đã được yêu cầu tự đăng ký thay thế.
- Kết quả: lint,12 file/**69 unit/component**,17 SQL/PGlite,6 Node guard,6 authoring/signup browser (2 cũ +4 signup desktop/mobile),4 foundation browser,9 production CSP browser,build và check:build đều pass. Test signup browser dùng HTTP fixtures cho confirm-required/immediate session/member403, không chứng minh hosted Auth hoặc email thật; SQL Phase1 xác minh metadata role=admin không tự cấp quyền. Warning workbook lazy lớn vẫn còn.

## Đã cấu hình hosted public env — 13/12/2026

- Đã điền Project URL và publishable key do chủ dự án cung cấp vào root `.env.local`, đúng hai biến `VITE_SUPABASE_URL`/`VITE_SUPABASE_PUBLISHABLE_KEY` (dự án Vite, không dùng `NEXT_PUBLIC_`). File quyền600/gitignored; không đưa key vào tài liệu.
- Kiểm tra read-only hosted: Auth settings truy cập thành công, Email provider enabled. Taxonomy Data API trả404/code `PGRST205` cho `public.categories`: bảng chưa có trong schema cache/API, cần cài schema hoặc rà lại migration/exposure nếu đã chạy SQL. Vì vậy `check:hosted` exit1; chưa nghiệm thu password login/profile/RLS/RPC.
- Build với public env hosted và check:build pass, CSP theo đúng hosted origin; workbook lazy lớn vẫn có warning. Chưa áp SQL remote, tạo user, cấp admin hoặc chuyển dữ liệu cũ. Bước tiếp theo: review/cài bundle trên project trống được phép, tạo email user đã xác nhận sau schema và smoke đăng nhập. Khởi động lại Vite để nạp env mới.

## Chuẩn bị chuyển Supabase hosted — 13/12/2026

- Repository hiện dùng hosted/email-password; đã bỏ `supabase/config.jsonc`, Google env template, CLI temp/branch state, `playwright.local.config.js`, local doctor script và Supabase CLI devDependency. Gỡ các npm scripts `check:local`, `test:supabase`, `test:e2e:local`, `test:load`. SDK frontend,7 SQL migration/seed và các bài kiểm thử được giữ.
- Root `.env` Google/backend, `.env.test.local` và `.env.local` cũ cùng config đã sao lưu quyền riêng tư ngoài repo tại `~/Library/Application Support/QuizHub/config-backups/hosted-*`. `.env.local` hiện chỉ có hai biến public trống, quyền600/gitignored. Không hardcode fallback localhost trong frontend. Không uninstall Docker trên máy hoặc xóa container/volume/dữ liệu user/đề/kết quả cũ.
- `npm run db:bundle` tạo `artifacts/hosted-bootstrap.sql` từ7 migration + taxonomy trong một transaction. Guard chỉ chấp nhận project chưa có `public.profiles` và Auth users; không tự connect/apply remote. Đã chạy bundle trên PGlite: schema/seed pass, chạy lần2 bị từ chối đúng guard. Đây không phải bằng chứng tương thích toàn bộ hosted runtime.
- `npm run check:hosted` chỉ đọc Auth settings/taxonomy qua HTTPS/publishable key, không login/tạo user/migrate. Chặn localhost và secret key trước kết nối; diagnostics không log credential. Hiện exit1 đúng trạng thái thiếu Project URL/key, chưa gọi hosted.
- README/setup/contributor/plan/deployment/test docs đã đổi hướng hosted; hướng dẫn Connect/Settings API Keys, SQL Editor, Email provider, user có email xác nhận, admin bootstrap và hai-user smoke. File/link đề mẫu local được đánh dấu lịch sử, chưa chuyển dữ liệu.
- Kiểm tra đạt lượt này: lint,64 unit/component,17 SQL/PGlite,6 Node guard/config tests (thay ca doctor đã bỏ bằng hosted checker rejection/redaction),1 query-plan,4 foundation browser,build/check:build. Bộ test Node lượt đầu lỗi vì còn gọi doctor đã xóa; đã cập nhật test và lượt sau6/6 pass. Workbook lazy lớn vẫn có warning.
- **Blocker tại lượt chuẩn bị:** lúc đó chưa có URL/key. Đã được bổ sung và kiểm tra Auth trong mục cập nhật phía trên; hiện chờ schema/seed, tài khoản và hosted smoke thật. Không đánh dấu chuyển dữ liệu hoặc hosted nghiệm thu hoàn tất.
- Bộ integration/live/load cũ chỉ được giữ để tham khảo/hồi quy và vẫn khóa localhost; không đổi guard hoặc đưa env hosted vào harness tạo/xóa fixture. Các kết quả Google/Docker, lệnh npm đã gỡ và blocker local phía dưới là **lịch sử**, không phải hướng dẫn vận hành hiện tại.

## Email/mật khẩu thay Google — 13/12/2026

- Theo yêu cầu mới, `/login` dùng form email/password và `signInWithPassword`, không còn nút hoặc lời gọi Google OAuth. Email trim, password giữ nguyên; field password xóa sau mỗi lần gửi, khóa form khi pending, lỗi credential/email chưa xác nhận/rate limit có thông báo phù hợp. Session/profile, safe returnTo, cache cleanup và role/status guards giữ nguyên.
- Phạm vi là đăng nhập tài khoản đã tồn tại; quản trị viên tạo user/email/password trong Supabase Dashboard. Chưa triển khai tự đăng ký hoặc quên/đổi mật khẩu. Google user cũ không tự có password; chưa sửa credential của user thật.
- Google trong `supabase/config.jsonc` đã disabled và không tham chiếu credential. Chưa áp thay đổi provider lên stack đang dừng hoặc project hosted; không thu hồi Google Cloud client/credential cũ. Callback cũ giữ để xử lý liên kết lỗi, không phải luồng login chính.
- Profile trigger có sẵn trên `auth.users`, không phụ thuộc Google; không cần migration schema cho email login. Đã cập nhật README, plan override, setup, security, project rules và test plan.
- Đã chạy đạt: lint,12 file/**64 unit/component tests**,4 foundation browser desktop/mobile,9 production CSP/browser cases, build và check:build. Có3 test mới cho SDK password call/whitespace, form pending/error/clear và safe redirect. Workbook lazy lớn vẫn có warning.
- **Kiểm thử backend bị chặn:** đã chạy `test:e2e:local`,6 cases (3 email login mới +3 moderation cũ) đều dừng do `ECONNREFUSED 127.0.0.1:54322`, chưa qua setup DB. Không coi là pass và không tự khởi động Docker trong hướng chuyển hosted. Test login mới tạo fixture riêng, không route mock/session injection; trace tắt. Chưa xác minh email login trên hosted vì chưa có project đích/public env mới.
- Các bằng chứng Google và Docker ngày12/12 dưới đây là lịch sử; kiểm thử Google account thứ2 đã được thay thế bởi yêu cầu email/password. Việc chuyển hosted/gỡ runtime local chưa hoàn tất và chưa chạy migration remote.

## Tiến độ

| Phase | Trạng thái | Bằng chứng |
| --- | --- | --- |
| 0 | Frontend và Supabase local đã kiểm tra | Layout/routing/theme, SDK, CLI và test |
| 1 | JWT/RLS/admin và Google OAuth local pass cho1 tài khoản | OAuth/profile/taxonomy/admin/RLS/audit |
| 2 | Mã và JWT/PostgREST/race local pass | Source CRUD, editor 4 dạng, wizard, snapshots, codes/QR |
| 3 | Engine/runner và race/cutoff Supabase local pass | Migration, SQL grading, autosave/IndexedDB, recovery/conflict và tests |
| 4 | Mã, fixtures và integration Supabase local pass | Excel/generator/dashboard/drill/favorites/reviews/leaderboard/reports/export |
| 5 | Mã, fixtures và JWT/class-lock race local pass | Roster/codes, pinned context/revoke, bảng điểm/biểu đồ/filter/export |
| 6 | Local gates và Google OAuth pass; hosting/production OAuth pending | Scoped staff RPC/UI, persistent cutoffs, CSP/lazy chunks, tests và runbooks |
| 7 | Ngoài phạm vi hiện tại | Chỉ làm khi được yêu cầu riêng |

## Docker và nghiệm thu Supabase local — 12/12/2026

Các kết quả trong mục này và bảng **Kết quả thực tế** thay thế các ghi nhận Docker blocker trước đó. Các mục bổ sung phía dưới giữ lịch sử rà soát, không phải blocker hiện tại.

- Đã cài Docker Desktop 4.102.0 từ DMG chính thức (Homebrew cask rollback vì quyền `/usr/local/bin`), CLI/Engine 29.10.1, user CLI `~/.docker/bin` và PATH trong `~/.zprofile`. Supabase CLI 3.6.0, PostgreSQL 17.12 (`17.12.0.006`), Docker VM 8 GiB/8 CPU. Không dùng remote hoặc nâng gói.
- Stack `quizhub` khởi động từ DB mới: áp đủ 7 migration và seed thành công. `.env.test.local`/`.env.local` quyền 600, gitignored; frontend chỉ có URL/public key. Network `quizhub-local` và Docker Desktop **Network → Port binding behavior → Localhost by default**; đã kiểm tra 10 published bindings chỉ `127.0.0.1`/`::1`, không LAN. Chỉ network option/daemon `ip` chưa đủ với Desktop này, nên phải kiểm tra binding thực tế. Local Auth config cho phép bounded suites/load dùng chung IP.
- `check:local`, config validate và 6 suite `test:supabase` đều pass bằng Auth/JWT/PostgREST thật. Bao gồm admin race, owner isolation, start/save/submit và cutoff sau lock, import receipts, class removal và queued save chờ uncommitted hide của Phase 6. Migration/RPC sản phẩm không cần sửa.
- `test:load`: 20 learner × 40 câu, stagger 75 ms, 20 submitted/20 score10, errors 0. p95 start **22 ms**, save **6 ms**, submit **6 ms**, mỗi RPC 20 samples; pass target <2.000 ms. Đây là phép đo localhost/small sample, không phải production capacity. Báo cáo: `artifacts/load-local.json` (gitignored).
- Kiểm tra hồi quy sau khi có env thật: lint,61 unit/component,6 Node guard,17 PGlite,1 query-plan,43 fixture browser +3 live browser, build/check:build và audit đều pass; `config validate` không lỗi/warning. Workbook lazy/Worker vẫn có cảnh báo kích thước như trước.
- Thêm `test:e2e:local` và `playwright.local.config.js`: **3 pass** desktop/mobile/tablet, dùng JWT thật và backend thật, không route mocks. Learner UI start/autosave → staff hide/resolve/unhide → attempt expired giữ committed score10, không key khi hidden, không resume sau unhide; moderator bị chặn `/admin/users`. Session được nạp chỉ trong test harness sau password Auth; **không chứng minh Google OAuth**. Tắt trace để tránh lưu JWT. Sửa test Explore chưa cấu hình để mock rõ env, không phụ thuộc `.env.local` mới.
- Backup/restore trên stack riêng `quizhub-restore-phase6`, API54421/DB54422, cùng image/migrations, seed tắt. Data-only custom dump application + auth.users/identities, fixture tự tạo; **38 bảng count/checksum khớp, 89 FK không orphan, RLS/grants/triggers khớp, không session/token cũ**, password sign-in mới và owner isolation pass. COPY/restore **96 ms**, dump19.476 bytes; không coi là full RTO hoặc full-project DR. Lần đầu restore bằng `postgres` bị từ chối owner Auth; single transaction rollback, chạy lại bằng local operator `supabase_admin` mới pass. Manifest an toàn: `artifacts/restore-local.json`; dump/manifest riêng quyền 600 ngoài repo tại `~/Library/Application Support/QuizHub/local-backups/2026-12-12T05-13-18-299Z/`. Stack/volume restore đã dọn; giữ stack nguồn chạy, không giữ account fixture.

## Google OAuth local — đã kiểm thử thật ngày 12/12/2026

- Người dùng đã duyệt Google API Services User Data Policy và tạo cấu hình/client. Google Auth Platform trong **My First Project** có thương hiệu và Web Client **QuizHub local**, External/Testing, chỉ1 test user là tài khoản của chủ dự án. Không publish app, không bật Gmail/Drive hoặc gói trả phí.
- Origins `http://localhost:5173` và `http://127.0.0.1:5173`; Google callback `http://127.0.0.1:54321/auth/v1/callback`. Client ID/secret đã lưu trong root `.env` quyền600/gitignored, Google enabled=true qua env backend; không nằm trong `VITE_`, source, docs hoặc bundle. Giữ nonce check; runtime settings đã xác nhận provider Google bật.
- **Browser thật, không mocks/password fixture:** từ `/login?returnTo=%2Fprofile` chọn tài khoản Google đã đăng nhập và consent đúng phạm vi tên/ảnh hồ sơ/email → callback PKCE → `/profile`. URL cuối không code/token, hồ sơ `member/active`; reload giữ phiên; logout trả login và chặn truy cập lại `/profile`; đăng nhập lần2 thành công bằng Google SSO. Member truy cập `/admin/users` nhận `/403`. Giữ phiên đã đăng nhập trên tab QuizHub cho người dùng.
- SQL quan sát xác minh đúng1 `auth.identities.provider='google'`, có profile/member/active, email confirmed và last_sign_in. Không sửa role/thông tin user để làm test pass, không xóa account Google thật. Bằng chứng không chứa token/credential: `artifacts/google-oauth-smoke.json` (quyền600/gitignored).
- Kiểm tra sau khi bật provider: config validate valid, không còn Google env warning; lint,61 unit/component,6 Supabase integration,3 live browser cases và build/check:build đều pass. So sánh secret thật trong bộ nhớ với `.env.local` và built JS/CSS xác nhận không xuất hiện. Các case live browser này vẫn dùng test password JWT cho nghiệp vụ; lần Google smoke phía trên là riêng, bằng account thật.
- Chưa thử tài khoản Google thứ2, chưa kiểm tra flow Google trên mobile/browser khác và chưa có OAuth/HTTPS/CDN trên hosting. Kết quả này là **Google OAuth local pass cho1 tài khoản**, không phải full production verified. Các ghi nhận Google pending trước đó được thay thế trong phạm vi local này.

## Admin đầu tiên và nghiệm thu quản trị local — 12/12/2026

- Đã thực hiện yêu cầu chủ dự án: chọn duy nhất Google identity đã đăng nhập/confirmed, profile active, xác minh chưa có admin active; transaction bootstrap lấy global admin lock và actor access lock trước update. Chuyển `member → admin`, audit `bootstrap_admin` với source `owner_privileged_setup`. Không hardcode email/UUID trong source, không tạo public bootstrap RPC hoặc đổi quyền DB role.
- **Phiên Google thật:** mở `/admin`, `/admin/users`, `/admin/categories`, `/admin/audit`, `/admin/usage`, `/moderation`; bảng user hiển thị bản thân là admin và khóa nút tự đổi role/status. Tạo/sửa/ngừng hoạt động một lĩnh vực QA qua UI; dữ liệu/audit được xác minh bằng SQL, actor đúng Google admin, danh mục inactive không xuất hiện public. Dọn đúng row QA vừa tạo, giữ2 audit taxonomy và1 audit bootstrap của admin thật.
- Thêm `tests/integration/admin.test.mjs`: JWT fixture riêng kiểm tra search users, member/moderator bị từ chối API admin; member → teacher → moderator → member, suspend chặn business RPC với token cũ, reactivate hoạt động lại; self-demote/self-suspend bị chặn. Kiểm tra category/subject/topic create/edit/deactivate, slug duplicate/topic cycle, public filtering, admin taxonomy/audit/usage. Cleanup theo UUID fixture; không đổi hoặc xóa Google admin để giả lập guard.
- **7/7 suite Supabase thật pass** (6 phase +1 admin). Lint,61 unit/component,17 PGlite,3 live browser cases và build/check:build cũng pass. UI Google admin smoke là kiểm tra thủ công qua browser riêng, không cộng vào3 Playwright password fixture cases.
- Sau kiểm thử còn đúng1 active admin là Google user đã chọn, profile `admin/active`; không giữ account/taxonomy fixture. Bằng chứng riêng gitignored/quyền600: `artifacts/bootstrap-admin-local.json`, `artifacts/admin-google-ui-smoke.json`, `artifacts/admin-integration.log`. Giữ phiên Google và dashboard admin cho người dùng. Các ghi nhận member/403 ở mục Google OAuth phía trên là trạng thái **trước** bootstrap.
- Phạm vi: admin app trên Supabase local, không cấp admin trên remote/Google Cloud. Hosting/production và account Google thứ2 vẫn chưa nghiệm thu.

## Phase 3 đã triển khai

- `supabase/migrations/20261211030000_exam_engine.sql`: scopes, attempts, start-request receipts, persisted item/option order, answers/flags và event counts. RLS deny-by-default, không có quyền bảng trực tiếp; helpers private không callable từ client.
- `start_attempt`: kiểm tra active/access/schedule/attempt count phía DB; khóa user/scope, một in_progress/scope, pin version/deadline, shuffle một lần và giữ group liền nhau. Receipt cho cả create/resume để retry request cũ không mở lượt mới sau khi kết thúc. Max attempts đếm xuyên version, kể cả expired. Phase3 ban đầu chưa hỗ trợ assignment; Phase5 bên dưới đã bổ sung.
- Save/submit/finalize khóa chung attempt row; lấy clock_timestamp sau lock. Validate toàn batch, item ownership, option IDs/type/size, duplicate và revision. Save trễ commit finalization bằng business envelope; submit trễ bỏ final changes, chỉ chấm committed answers.
- Grading SQL 4 loại, multiple exact set, fill NFC/whitespace/case giữ dấu, weighted points, round /10 hai chữ số và passing-score theo điểm đã round. Kiểm tra tổng counts/points trước khi chốt. Submit idempotent; không dùng grading JS chính thức.
- Review release đúng policy; score_only/after_close chưa release không trả counts, raw score breakdown, items/key/explanation. Snapshot cũ được dùng khi nguồn hoặc version hiện tại đổi. Archive/code rotation không hủy ongoing hợp lệ; hide/revocation chặn nội dung, audit và chốt từ dữ liệu đã lưu.
- `src/features/exam/`: runner, 4 answer inputs, navigation/flags, đồng hồ server sample + monotonic clock, mobile question dialog, confirm submit và status lưu/offline. Autosave debounce 1 giây, một mutation/tab, flush khi chuyển câu; reconcile response mất và conflict không tự overwrite (kể cả sau reconnect).
- `src/lib/examPending.js`: IndexedDB chỉ lưu pending response/flag theo user/attempt/writer, chờ transaction complete. Reload lấy server trước, hỏi cách xử lý bản nháp; malformed record bị bỏ. Epoch chặn queued write cũ sau logout; clear khi đổi identity/finalize. Hết giờ không gửi pending muộn và thông báo số câu chưa xác nhận đồng bộ.
- Result/history cơ bản và lazy finalize batch 50/user. Detail có remaining/resume thật. Event logging tùy chọn, có throttle, không tự phạt điểm. Không polling API mỗi giây/Realtime.
- Đã thêm SQL/frontend/E2E/live-integration tests, cập nhật README, AGENTS, API, SCHEMA, SECURITY, SETUP_SUPABASE, TEST_PLAN. `fake-indexeddb` chỉ là dev dependency cho test.

## Phase 4 đã triển khai

- Migration thứ năm `20261211040000_tools_analytics_community.sql`: import receipt/favorites/reviews/reports private, RLS deny-by-default, explicit RPC grants; user lock serialize receipt/report retry. SQL validate batch 1–50 và payload, atomic rollback, SHA-256 conflict; random generator exact counts easy/medium/hard, owner/same-subject/topic/revision, không group/duplicate hoặc partial khi thiếu pool.
- `/dashboard`, `/history`, `/review`: own totals/timeline UTC/môn/topic, date/status/subject filters, own history export cap 5.000; wrong snapshots dedupe theo version item, practice feedback riêng không gọi start/submit/ghi điểm. Topic/drill dùng chung release gate; score_only/delayed/hide không lộ breakdown, n<5 accuracy null.
- ExcelJS lazy-load + Worker: template Questions 4 dạng, escaped fill, preview sửa/skip có xác nhận, input 2 MB/500 dòng, ZIP inflated20 MB/500 entries, reject formula/hyperlink/macro/external payloads, timeout10s. Batch payload/UUID freeze sau lần gửi đầu, hiển thị batch done/pending và retry không trùng. Không upload workbook. Reload/reupload là phiên mới, có thể thêm bản sao; đã ghi rõ UI và TOOLS.md.
- Generator trong bước 2: yêu cầu lưu draft trước, confirm replace, báo thiếu từng độ khó, success reload, không auto-publish. Creator results theo ngày/version chỉ aggregate và export `.xlsx`, không danh tính/điểm từng learner; pending expiry không bị tính thành 0. Bảng điểm lớp thuộc Phase 5.
- Favorites, qualified reviews 1–5/500 chars, own reports, public current-version opt-in leaderboard. Best/user theo score/duration/finish/id; exam/after_close trước close gated; không UID/email. Review soft-delete giữ FK và moderation, edit/repost không bypass hidden. Nội dung render text. Moderation actions thuộc Phase 6.
- Dependency ExcelJS/Recharts, overrides khóa các dependency có advisory; các module nặng lazy-loaded. Đã cập nhật README/AGENTS/API/SCHEMA/SECURITY/SETUP/DEPLOYMENT/TEST_PLAN và thêm TOOLS.md, suite SQL/frontend/browser/live integration Phase 4.

## Phase 5 đã triển khai

- Migration thứ sáu `20261211050000_classroom_assignments.sql`: private classes/join codes/members/assignments/assignment_members, RLS deny-by-default và explicit grants. Teacher active owner-only, admin/moderator không tự có quyền teacher. Quota10 retained classes/teacher,50 retained members/class,100 assignments/class; mã CSPRNG chỉ lưu SHA-256, expiry/rotate và committed join throttle30/giờ.
- `/classes`, `/classes/:id`: teacher create/update/archive, roster remove/restore với confirm và audit; learner join, không roster/điểm người khác. Rotation không xóa thành viên; removed không tự join lại. Danh sách bài theo đúng người nhận; teacher có counts/avg đã chốt.
- Assignment pin own published version, snapshot subset/all active members; add recipients/reinstate explicit, lịch/version immutable bằng trigger. Engine `start_attempt` hỗ trợ scope assignment riêng, composite FK assignment/quiz/version/user, request ID bind context, max-attempts không reset. Private assignment không mở khóa free catalog/start. Free detail không resume nhầm bài lớp.
- Class advisory lock trước attempt row trong write/start và teacher membership/finalize, chặn stale authorization. Remove thu hồi assignment membership, revoke/finalize committed answers; restore không revive lượt đã chốt, cần giao lại. Cancel/class archive ngừng new starts, ongoing hợp lệ được hoàn thành tới deadline cũ. Global release vẫn giữ theo version, không lấy deadline lớp để công bố key.
- `/classes/:id/assignments/:assignmentId` và `/results`: own assignment attempts, teacher-only gradebook best/user, teacher lazy finalize<=50, filters/include_removed và attempt details phân trang. Tổng hợp effective recipients, null/0 khác nhau, denominator0 null; không trộn free context. Biểu đồ lazy + dữ liệu văn bản; export `.xlsx` đúng roster/filter, không UID/email, formula-safe. Leaderboard assignment opt-in/pinned/membership/global-close gated.
- Thêm SQL4 scenarios, unit3, browser4 desktop/mobile cases và live JWT/revoke-lock-race suite. Cập nhật README/AGENTS/API/SCHEMA/SECURITY/SETUP/TEST_PLAN/TOOLS/DEPLOYMENT, thêm CLASSROOM.md. Sửa màu biểu đồ dùng token theme có thật, tắt animation khi dữ liệu cập nhật để không chụp/hiển thị chart trống thoáng qua.

## Phase 6 đã triển khai

- Migration thứ bảy `20261212060000_moderation_quality.sql`: staff metrics/queue/report preview, scoped hide/unhide quiz/review, resolve status, moderation-only audit và admin-only usage. Moderator không có full audit/admin/teacher/editor/key quyền rộng; private/unlisted chưa có report không được mở. Reason + optimistic expected status + audit; mutation dùng chung role lock với admin để recheck quyền.
- Persistent quiz/actor cutoff events (private RLS): min event từ sau start, giữ qua repeated hide/unhide, suspend/reactivate và teacher role return. Không hồi sinh attempt cũ; duration và grading chỉ từ committed responses. Metadata không resume blocked attempt. Lazy finalize self/teacher hoặc staff batch<=50; transaction hide không khóa attempt. Không sửa snapshot/finalized score.
- `/moderation`, `/moderation/reports`, `/moderation/content`, `/moderation/audit`; reason/confirm, xử lý report tách hide, literal text/limited reported snapshot. `/admin/usage` có DB size/counts/app limits. User suspension/taxonomy admin hiện có được giữ; profile refresh đổi role/status dọn cache cùng user.
- Quota100 retained versions/quiz, unchanged publish vẫn idempotent. FK/scope report indexes và assignment history sort index; EXPLAIN ANALYZE/PGlite trên4.000 reports dùng reports_queue index, không seq scan. Chưa có latency benchmark Supabase thật.
- Bundle tách React/router/SDK; plain question không tải KaTeX/grammars, rich blocks mới lazy-load renderer. Main ~93 kB/31 kB gzip, runtime ~218 kB, SDK ~219 kB; tổng initial JS không giảm tương ứng với main chunk. Excel ~932 kB lazy/Worker còn warning, không giấu warning. Charts/Excel/math/code không nằm trong initial manifest graph.
- CSP header generator theo exact Supabase origin + preview cùng policy, no unsafe-eval; Zod jitless, chỉ style inline cho renderers. Build reject secret/service-role VITE key; check:build quét credential patterns/manifest/header. Không top-level404/rewrite asset-all; Cloudflare SPA/headers thật còn pending hosting.
- Axe phát hiện muted contrast4.48:1, đã sửa theme token; moderation light/dark + Home có axe/keyboard/3 viewport checks. Root error boundary cho failed lazy route, không hiển thị stack. Production smoke actual bundle dưới CSP: math/code, template/Excel Worker, deep links/OAuth-error recovery và network chunk failure.
- Thêm SQL4 scenarios, unit key/CSP/access cache tests, moderation6/production9 browser cases, query-plan diagnostic, live Phase6 suite và localhost20x40 load harness. Đã cập nhật API/schema/security/setup/test/deployment/contributor docs; thêm MODERATION/OPERATIONS/SEED_PROVENANCE. Fixture backup/restore đã diễn tập trên stack riêng (mục Docker phía trên); retention/data deletion trên dữ liệu thật vẫn chỉ là runbook.

- Bổ sung Phase6: shared actor/quiz locks trước class/attempt, exclusive access locks cho hide/suspend/role change, recheck sau lock. Live Phase6 có learner save chờ uncommitted hide rồi assert committed score không bị late payload sửa; assertion này đã pass trên Supabase local thật trong lượt cài Docker.

## Lịch sử: bổ sung kiểm tra local trước khi cài Docker

- Thống nhất guard localhost cho 6 suite tích hợp và load runner. Đã tái hiện bằng parser `pg` (không kết nối): URL có authority localhost nhưng `?host=example.invalid` đổi đích sang host khác. Guard hiện chặn query/fragment, sai protocol, API userinfo/path và PostgreSQL thiếu user/database trước khi tạo client. Lỗi không chứa URL/password/key.
- Thêm `npm run check:local`: chỉ đọc, kiểm tra CLI container, env, Auth/PostgREST/seed và migration inventory; không start/reset/migrate DB. `test:supabase`/`test:load` tự nạp `.env.test.local`, shell ưu tiên. Preflight không chứng minh service-role/JWT/RLS hoặc race đã đạt.
- Kiểm tra lại 12/12/2026: lint, 58 unit/component, 6 test Node mới, 17 SQL/PGlite, 1 query-plan, build và check:build đều pass. Frontend không đổi; các kết quả browser phía dưới giữ từ lượt Phase 6 trước, không chạy lại trong lượt bổ sung này.
- `check:local` exit1: Docker/Podman không có, thiếu cả 4 biến TEST_*. Sáu suite Supabase và load cũng đã chạy lại, dừng tại preflight; chưa tạo fixture hay có p95/restore result. Blocker/gate thật giữ nguyên.

## Lịch sử: rà soát luồng xác nhận trước khi cài Docker

- Sửa lỗi report confirmation dùng `data.status` mới sau background refetch: giờ đóng băng expected status, trạng thái đích và lý do tại lúc mở hộp. Xung đột tải lại moderation data, đóng hộp và giữ lý do để staff xem/xác nhận lại; không tự gửi lại quyết định. Không thay SQL contract hoặc thêm migration.
- `useModerationAction` chặn request trùng ngay cả trước lần render tiếp theo, giải phóng khóa sau success/error. `ConfirmDialog` hỗ trợ busy, khóa hai nút/Escape khi đang xử lý; thông báo live chỉ ở một vị trí đang hiển thị. Áp dụng cho hai luồng moderation, giữ hành vi mặc định cho feature khác.
- Thêm 3 unit/component tests và 2 browser scenarios × 3 viewports: refetch/conflict/fresh confirmation, pending request, retry lỗi detail và empty queue. Lượt đầu test mới dùng selector label không ổn định với field có giá trị; đã đổi sang role/name và lượt sau cả 12 moderation cases pass, không tăng timeout/retry để che lỗi.
- Docker/Podman vẫn thiếu: đã chạy lại `npx --no-install supabase start`, `check:local`, `test:supabase` và `test:load`; stack không khởi động, 6 suite và load chưa qua preflight. OAuth/hosting/restore vẫn chưa được nghiệm thu. Rà soát này không biến gate Supabase thật thành pass.
- Lượt kiểm tra cuối: lint, 61 unit/component, 6 Node guard tests, 17 SQL/PGlite, 1 query-plan, 43 browser cases (4 foundation + 2 authoring + 4 exam + 8 tools + 4 classroom + 12 moderation + 9 production fixture), build/check:build và audit đều pass. Workbook lazy/Worker vẫn có cảnh báo chunk lớn.

## Kết quả thực tế

| Kiểm tra | Kết quả ngày 12/12/2026 |
| --- | --- |
| `npm run lint` | Pass, không lỗi/warning ESLint |
| `npm test` | Pass: 12 file/61 test; thêm snapshot confirmation/refetch conflict, action duplicate/error unlock và pending dialog; giữ hồi quy renderer/key/CSP/auth và Phase1–5 |
| `npm run test:db` | Pass: 17 kịch bản PostgreSQL nhúng (Phase1:1; Phase2:1; Phase3:4; Phase4:3; Phase5:4; Phase6:4), áp đủ 7 migration/seed từ DB trống |
| SQL Phase 3 | Fixture 2đ single đúng + 3đ multiple thiếu option + 1đ false đúng + 4đ fill đúng = 7/10; count, idempotency, atomic validation, expired commit, schedules, snapshot/version, release/hide và scope isolation đã chạy |
| `npm run test:e2e` | Pass: 4 Chromium desktop/mobile foundation tests |
| `npm run test:e2e:authoring` | Pass: 2 desktop/mobile authoring tests dùng fixture |
| `npm run test:e2e:exam` | Pass: 4 desktop/mobile runner tests; start/save/reload/offline/recovery/submit/result/history, score-only và mobile dialog; dùng HTTP/session fixtures + IndexedDB browser thật |
| `npm run test:e2e:tools` | Pass: 8 desktop/mobile tests với HTTP/session fixtures; browser Worker parse/import retry, dashboard/drill, literal XSS review/report/leaderboard, filters và aggregate workbook export |
| `npm run test:e2e:classroom` | Pass: 4 desktop/mobile tests dùng HTTP/session fixture; create/code/roster/giao/thêm người nhận, learner context, filters/chart và đọc lại gradebook Excel |
| `npm run test:e2e:moderation` | Pass: 12 Chromium desktop1440/tablet768/mobile360 cases; flows/scopes/XSS/native Escape/Enter + axe light/dark; thêm stale confirmation/refetch/conflict, fresh explicit retry, detail error/retry, pending/Escape và empty queue |
| `npm run test:production` | Pass: 9 Chromium cases/3 viewports; isolated build + CSP preview/deep links/OAuth-error, lazy math/code/Excel Worker và aborted route chunk retry; backend fixture/blocked, không real OAuth |
| `npm run test:query-plan` | Pass: 1 EXPLAIN ANALYZE case, synthetic4.000-report PGlite fixture dùng reports_queue index; không benchmark p95 |
| `npm run check:build` | Pass: manifest5 initial chunks, không optional renderers/charts/workbook trong initial graph, CSP và mẫu credential; negative build với synthetic secret key bị từ chối đúng guard, không thay thế manual secret review |
| `npm audit` | Pass: 0 vulnerabilities sau dependency overrides, lockfile đã cập nhật |
| Visual review | Đã xem ảnh moderation và gradebook desktop/mobile, hồi quy drill/runner; sửa radio bị giãn, menu câu mobile; kiểm tra không overflow ngang |
| `npm run build` | Pass; main ~93 kB/31 kB gzip, React ~218/router ~40/SDK ~219 kB; math ~259/code ~53/chart ~395 kB lazy. Workbook ~932 kB/258 kB gzip và Worker ~940 kB vẫn lớn, giữ warning và lazy-load |
| `npm run test:local-config` | Pass: 6 Node tests cho localhost/protocol/PG override, redaction, env file optional và shell precedence |
| `npm run check:local` | Pass: Auth/PostgREST/seed và đủ 7 migration trên localhost; env quyền600 |
| `npx supabase start` | Pass: fresh DB/7 migration/seed, mọi container healthy, port chỉ loopback sau cấu hình Docker Desktop |
| `npm run test:supabase` | Pass:7/7 (6 phase +1 admin), JWT/Auth/PostgREST/race, quản trị role/status/taxonomy/audit thật, không skip |
| Google admin bootstrap/UI | Pass:1 admin active, audit bootstrap; UI dashboard/users/taxonomy/audit/usage/moderation, tự đổi quyền bị khóa và QA cleanup |
| `npm run test:load` | Pass:20×40, 0 errors, consistency20/20, p95 start22/save6/submit6 ms |
| Backup/restore rehearsal | Pass phạm vi fixture:38 bảng/89 FK/protections/Auth smoke, không sessions; không full-project DR hoặc Google OAuth |
| `npm run test:e2e:local` | Pass:3 browser cases/3 viewports với Supabase thật, không HTTP mocks; Google OAuth vẫn manual |
| Hosting smoke | Chưa deploy/kiểm tra Cloudflare headers/routing thật; local CSP preview không thay thế hosting |
| Google OAuth thật | Pass local1 account: Google consent/PKCE/returnTo/profile, reload/logout/relogin, member403; account2/mobile/hosting chưa kiểm tra |

PGlite dùng Auth schema/claim context tối thiểu và SET ROLE. Browser tests dùng fixtures tách khỏi sản phẩm. PGlite/HTTP fixtures tự chúng không chứng minh Supabase runtime; 6 suite integration và live browser bổ sung phía trên đã kiểm chứng các assertions local thật. Google OAuth local đã verified trong phạm vi nêu trên; hosting/production vẫn chưa verified, chưa gọi MVP là production-verified.

## Ngân hàng 4 dạng và đề mẫu: Google thật, 12/12/2026

- Đã tạo bằng UI tài khoản Google hiện tại: bank `ecd4ae03-a318-47d9-9eb9-b0923f4b7e87` và quiz `b64e8dc2-8921-4fed-b99e-79f737982bf7`. Bốn câu JavaScript tự biên soạn: single2đ, multiple3đ, true/false1đ, fill4đ. [Hướng dẫn mở dữ liệu và kết quả](SAMPLE_QUIZ.md).
- Luồng thật đã chạy: tạo bank/câu → tạo và lưu draft → publish version1 → bắt đầu/lưu/nộp bài → xem đáp án/lời giải → lịch sử. Cấu hình exam/public,900 giây,3 lượt, passing5, immediate review, shuffle câu/phương án, leaderboard tắt.
- Lượt `5dbbbf3c-fdd7-4755-b5d0-fd4d8e96c2a7`: **7/10**,3 đúng/1 sai,63 giây; cố ý chọn thiếu ở multiple được0/3, fill có khoảng trắng/chữ hoa được4/4. Lượt `c809c17f-6599-4d84-af84-061ad078b415`: **10/10**,4 đúng,16 giây. Điểm do RPC chấm, không cập nhật điểm/status bằng SQL.
- Reload sau đồng bộ giữ đáp án; thứ tự câu/phương án đổi giữa hai lượt. Lịch sử có cả hai kết quả; reload trang kết quả giữ10/10. Truy vấn chỉ đọc PostgreSQL xác nhận Google identity, mỗi lượt4 answers, submitted, deadline900 giây, cùng version1 và digest snapshot không đổi. Bằng chứng riêng `artifacts/sample-quiz-local.json`, gitignored/quyền600.
- Hồi quy chạy lại trong lượt này: lint,12 file/61 unit tests,7/7 Supabase integration,3/3 live browser desktop/mobile/tablet, build và check:build đều pass. Warning workbook lazy ~932kB vẫn còn. Live browser tự động dùng fixture riêng; không cộng vào hai lượt Google thủ công.
- Giữ nguyên bank/quiz/hai lượt theo yêu cầu; tài khoản còn1 lượt. Không thêm seed/migration, không thay code ứng dụng. Cùng một Google user làm tác giả và learner; chưa chứng minh hai Google account riêng hoặc hosting. **Không có blocker Docker cho luồng đề mẫu này.**

## Đang kiểm thử Google account thứ hai — 12/12/2026

- Đã bắt đầu đổi phiên từ tác giả sang người thi riêng. Phát hiện Google SSO tự chọn lại tài khoản cũ; thêm `prompt=select_account` trong OAuth options để người dùng chọn đúng tài khoản, giữ callback/PKCE hiện có. Browser thật đã hiển thị màn hình chọn tài khoản.
- Hồi quy thay đổi đăng nhập: lint,61 unit/component tests, build và check:build pass; warning workbook lazy lớn vẫn còn.
- **Chưa nghiệm thu account thứ hai:** browser hiện chỉ có phiên Google của tác giả. Chờ chủ dự án tự đăng nhập tài khoản Google khác; không dùng password fixture thay thế. Chưa có lượt thi thứ hai-account hay kết quả phân quyền mới để ghi pass. Docker không phải blocker. Google app đang External/Testing; nếu Google từ chối tài khoản, cần cấu hình test user phù hợp trước khi tiếp tục.
- Lần tiếp tục sau bàn giao gặp callback `bad_oauth_state` / `OAuth state has expired`; QuizHub vẫn chưa có phiên người thi. Đã khởi tạo OAuth mới nhưng Google chooser chỉ hiển thị tài khoản tác giả; SQL chỉ đọc xác nhận vẫn1 Google user trong Auth. Cần hoàn tất đăng nhập tài khoản khác trong luồng mới trước khi kiểm thử, chưa ghi pass cross-account.

## Blocker và nghiệm thu còn lại

1. **Không còn Docker/local-stack blocker.** Migration, 6 suite tích hợp, load20×40, live UI moderation và fixture restore đã chạy đạt. Bằng chứng local không chứng minh mọi cấu hình cloud hoặc mọi ca T01–T45 end-to-end đã nghiệm thu.
2. **Google OAuth local đã pass cho1 tài khoản.** Chưa chạy account thứ2, mobile/browser khác hoặc callback trên URL hosting/production; không coi password fixtures là bằng chứng Google OAuth.
3. **Hosting pending:** chưa deploy; Cloudflare routing/CSP/HTTPS/deep links trên URL được cấp phép chưa xác minh. Local production smoke vẫn dùng backend fixture. Không có deployment mới.
4. Restore chỉ xác minh phạm vi application/Auth fixture; chưa full-project DR, Storage/managed configuration hoặc OAuth sau disaster recovery. Chưa đo production capacity; 20 samples/RPC trên máy local không ngoại suy traffic thực.
5. **Deploy-ready có điều kiện; chưa production verified, chưa đánh dấu mọi P0/P1 đã đạt.** Phase7 vẫn ngoài phạm vi.

Không push, deploy, gửi mail hay apply migration remote. Không tạo điểm/user stats giả trong sản phẩm. Các browser fixtures và synthetic SQL nằm ngoài luồng production.

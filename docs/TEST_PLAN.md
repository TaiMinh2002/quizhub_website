# Kế hoạch và lệnh kiểm thử

## Đăng ký tự phục vụ — 13/12/2026

`/register` gọi Supabase signUp, `/login` dùng signInWithPassword. Unit kiểm tra safe confirmation callback, metadata chỉ full_name, password mismatch, pending duplicate guard, email-confirm notice không tạo session, policy error/clear password và redirect an toàn. `test:e2e:authoring` có thêm4 browser cases desktop/mobile dùng HTTP fixtures: confirm-required và immediate session/profile/member403. Các case này không chứng minh email delivery/hosted runtime. PGlite Phase1 kiểm tra metadata role=admin vẫn chỉ được profile member. Hosted smoke cần schema, signup policy, callback allowlist và email xác nhận thực; không dùng email/user giả để tự gửi mail trên hosted.


## Quy trình hiện tại: hosted — 13/12/2026

Không dùng Docker/Supabase CLI. `test:db`, unit, browser fixtures, production CSP và query-plan vẫn chạy offline/backend fixture. `db:bundle` tạo SQL cài mới; `check:hosted` chỉ đọc Email provider/taxonomy, không thay thế login/RLS smoke. Sau khi cài schema trên project đích, dùng hai tài khoản email/password được phép để kiểm tra login/reload/logout, member/admin guard, owner isolation, start/save/submit/result/history và snapshot/review policy. Không dùng bộ tạo/xóa fixture local trên hosted.

Các scripts `test:supabase`, `test:e2e:local`, `test:load`, `check:local` đã bỏ khỏi package.json; config/env runtime local và CLI dependency đã bỏ. Các hướng dẫn/lệnh liên quan bên dưới là **lịch sử kiểm thử**, không phải cách thiết lập hiện tại. Xem [SETUP_SUPABASE.md](SETUP_SUPABASE.md) cho hosted. Chưa có bằng chứng hosted khi thiếu URL/key/schema/project đích.


## Thay đổi phương thức đăng nhập — 13/12/2026

Email/password thay Google OAuth. Unit kiểm tra gọi SDK, giữ nguyên password (không trim), lỗi credential, pending/clear password và returnTo an toàn. Foundation browser kiểm tra form khi thiếu env. `tests/e2e-local/login.spec.js` dùng Auth thật với fixture email xác nhận: password sai → thử lại đúng → profile → reload → member bị403 ở admin → logout → chặn profile. Chạy `npm run test:e2e:local`; cần stack local và env test. Không trỏ harness tạo/xóa fixture vào project hosted. Google account thứ2 không còn gate của luồng đăng nhập hiện tại; hosted email login vẫn phải smoke riêng sau khi cấu hình project.


## Lệnh đang có

| Lệnh | Phạm vi |
| --- | --- |
| `npm test` / `npm run test:watch` | Vitest: env, trạng thái thiếu dữ liệu, redirect/callback, auth guard, đổi user/cache, form hồ sơ và xác nhận đổi quyền |
| `npm run test:db` | PostgreSQL nhúng PGlite: áp migration từ DB trống, seed idempotent, trigger, RLS/grants, quyền RPC và taxonomy |
| `npm run test:e2e:moderation` | Staff flows, XSS, native dialog keyboard/Escape, axe sáng/tối, 360/768/1440; HTTP fixture |
| `npm run test:production` | Artifact riêng dưới CSP: boot/deep link/OAuth error, lazy renderers/Excel Worker và route chunk failure |
| `npm run check:build` | Manifest/lazy graph, CSP và credential-pattern scan sau build |
| `npm run test:query-plan` | PGlite EXPLAIN ANALYZE với 4.000 report tổng hợp, không đo load Supabase |
| `npm run test:load` | Cần localhost stack:20 user/40 câu, actual RPC timings/consistency; blocked trước khi tạo fixture nếu thiếu env |
| `npm run test:e2e:classroom` | Phase 5 fixture desktop/mobile: teacher tạo/giao bài, roster remove/restore, learner join/context và Excel gradebook đọc lại |
| `npm run test:e2e:tools` | Phase 4 fixture desktop/mobile: Worker Excel thật, sửa lỗi/retry cùng ID, dashboard/drill, XSS text/review/report/leaderboard, history filters và workbook export |
| `npm run test:e2e:exam` | Runner desktop/mobile với fixture HTTP: start/save/reload/offline/recovery/submit/result/history và score-only |
| `npm run test:e2e:authoring` | Playwright desktop/mobile với fixture HTTP: tạo bank, soạn câu, chọn câu, publish và tạo QR; không chứng minh backend thật |
| `npm run test:e2e` | Playwright Chromium desktop/mobile, public navigation, theme, private-route redirect, callback lỗi; backend tắt trong fixture |
| `npm run test:supabase` | Supabase local thật: JWT/Data API, member/admin, suspended account và concurrent admin changes |

PGlite giả lập bảng `auth.users` và hàm `auth.uid()` tối thiểu. Test đổi role thực thi bằng PostgreSQL `SET ROLE` và claim context, không chạy assertion bằng superuser. Tuy nhiên nó không có GoTrue/PostgREST và không chứng minh hành vi snapshot/locks giữa nhiều request. Những phần đó thuộc `test:supabase`.

## Chạy test Supabase thật trên Docker local

1. Khởi động Docker; cấu hình port binding localhost theo SETUP_SUPABASE.md. Chạy `npx supabase start --network-id quizhub-local`; DB mới tự áp đủ7 migrations/seed. `db reset` chỉ dùng cho DB disposable được xác định rõ.
2. Từ `npx supabase status`, đưa config test vào môi trường shell hoặc file `.env.test.local` đã được gitignore:

```dotenv
TEST_SUPABASE_URL=http://127.0.0.1:54321
TEST_SUPABASE_PUBLISHABLE_KEY=<local-public-key>
TEST_SUPABASE_SERVICE_ROLE_KEY=<local-service-role-key>
TEST_DATABASE_URL=postgresql://<local-user>:<local-password>@127.0.0.1:54322/postgres
```

3. Chạy `npm run check:local` để kiểm tra env, CLI container, Auth/PostgREST, seed `javascript` và đủ migration local. Lệnh chỉ đọc; không start/reset DB và không in credential. CLI có mặt không chứng minh daemon đang chạy; key service-role vẫn cần xác minh qua suite tích hợp.
4. Chạy `npm run test:supabase` và `npm run test:load`. Cả hai tự nạp `.env.test.local` nếu có; biến shell được ưu tiên. Không đưa các key test vào biến `VITE_` hoặc commit. Chỉ nhận HTTP(S) origin localhost và PostgreSQL localhost có user/database rõ ràng; URL không được có query/fragment (đặc biệt `?host=...` có thể đổi đích kết nối trong pg). Chạy `npm run test:local-config` để kiểm tra guard và env loader, không cần Docker.

Runner từ chối URL Supabase/DB ngoài localhost. Nó tạo tài khoản local tách biệt, dùng key admin chỉ để tạo/xóa fixtures và kết nối PostgreSQL chỉ để bootstrap quyền admin test. Assertion quyền chạy bằng client anon/member/admin có session riêng. Test tạo dữ liệu local và dọn test users khi kết thúc; chỉ chạy trên database test, không dữ liệu thật. Trường hợp lỗi giữa chừng có thể cần reset local để dọn taxonomy/audit fixtures.

## Cổng nghiệm thu Phase 1

Đã có test cho T01–T09 ở mức SQL và frontend thích hợp: profile self, cấm nâng quyền, cấm sửa trực tiếp, taxonomy động, metadata không cấp admin, suspended account và audit. Cả6 suite tích hợp đã pass trên Supabase local; Google OAuth local đã smoke bằng1 account thật; account2/browser khác/hosting còn pending. OAuth callback trong unit/E2E dùng mock hoặc ca lỗi, không được ghi là OAuth thật đã pass.

Phase 2 đã thêm ca T10–T15 ở mức SQL nhúng và UI fixture; ca JWT/PostgREST/race local đã pass. Phase 3 đã có kiểm tra SQL/frontend cho T16–T31; các ca tích hợp local đã pass. Phase 4 bổ sung T32–T35/T39 ở mức SQL nhúng và browser fixture; Phase 5 đã có kiểm thử classroom/assignment/gradebook ở mức SQL nhúng và browser fixture; Phase6 đã có SQL/frontend/browser/CSP smoke; các gate local đã pass; Google OAuth local1 account đã pass; hosting vẫn pending. Mọi kết quả/blocker hiện tại ở [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

## Phase 2 đã có test

`tests/db/phase2.test.mjs` áp toàn bộ migration và seed trên PostgreSQL nhúng. Ca kiểm tra gồm publish đề ở Tiếng Anh/Java/Toán; đủ bốn loại; key/option duplicate và fill normalization; topic/group sai; revision conflict; group phải liền nhau; private/public/unlisted; sửa nguồn/passage không đổi version cũ; cấm sửa snapshot; metadata không có secret; mã expiry/rotate/revoke; failed-redeem counter commit và throttle.

`tests/unit/creator.test.jsx` kiểm tra validation UI, di chuyển/kéo thả cả passage group, form đổi loại câu, XSS text/code và KaTeX không trusted. `tests/e2e-authoring/` chỉ dùng HTTP/session fixtures trong test; không có bypass auth hoặc fake backend trong ứng dụng. Config suite riêng dùng port 4176 và URL Supabase giả localhost. Đã xem ảnh desktop/mobile và kiểm tra không overflow ngang.

`tests/integration/phase2.test.mjs` sẵn sàng cho stack Supabase thật: user A/B qua JWT, concurrent save revision, metadata không key, snapshot không đổi, redeem/rotate race. Đã chạy pass JWT/PostgREST/race trên Supabase local (12/12/2026). Teardown dùng kết nối PostgreSQL đặc quyền với session_replication_role chỉ trong transaction cleanup các UUID fixture để xóa snapshot bất biến; không có đường gọi này trong sản phẩm. Chỉ chạy trên database local dùng riêng cho test, rồi reset local nếu cleanup lỗi.

## Phase 3 đã có test

- `tests/db/phase3.test.mjs` cùng `exam-fixture.mjs`: áp toàn bộ migration hiện tại từ DB trống; start/resume receipts, group/option order không đổi sau reload, batch validation atomic, cross-attempt/duplicate options, stale revision, weighted grading 7/10, submit idempotent, expired save commit, bỏ final changes đến muộn, history lazy finalize, private access/open-close/earliest deadline, score-only/delayed review, source đổi không ảnh hưởng attempt cũ, count xuyên version, code/archive resume, hide suppression và suspension.
- `tests/unit/exam.test.js`: hàng đợi một mutation, gõ tiếp khi save in-flight, reconcile mất response, conflict vẫn khóa sau offline/reconnect, xác nhận pending recovery, offline expiry không gửi đáp án muộn, IndexedDB scope/epoch chặn queued write sau logout, không persist content/key/token, clock monotonic và malformed pending record.
- `tests/e2e-exam/runner.spec.js`: 4 test desktop/mobile với session/HTTP fixtures; dùng IndexedDB thật trong browser, autosave/reload, offline/online, chọn recovery copy, submit/result/history, score-only và mobile question drawer. Không coi fixture score là chứng minh grading: grading được assert độc lập bằng PostgreSQL.
- `tests/integration/phase3.test.mjs`: đã viết JWT owner isolation, concurrent start, concurrent same-revision save, concurrent submit và cutoff sau row lock. Test quan sát PostgREST save đang wait Lock trước deadline, rồi giữ lock qua deadline để kiểm tra timestamp được lấy sau lock. Đã chạy assertions trên Supabase local thật và pass (12/12/2026).

Test live dùng local test accounts, không bypass Google/password trên sản phẩm. Teardown chỉ xóa các UUID fixture trên localhost bằng kết nối đặc quyền; không dùng key đặc quyền để chứng minh quyền learner. Load20×40 đã pass trên local; production preview fixture đã pass, hosting thật chưa chạy.

## Kiểm thử Phase 4

- `tests/unit/workbook.test.js`: template roundtrip, 4 question types, topic/option/points validation, escape fill, formula/hyperlink rejection, ZIP/file/row bounds, 50-row batching, formula-safe export/zero và drill exact-set/false/NFC.
- `tests/unit/phase4.test.jsx`: generator không overwrite dirty draft, confirm trước RPC, shortage giữ draft, success reload/chưa publish.
- `tests/db/phase4.test.mjs`: receipt replay/hash conflict/atomic rollback, generator counts/no groups/stale revision/cross-owner; own analytics, n<5/accuracy, released wrong snapshots, score-only/delay/hide, filters; favorites/qualified reviews/moderation persistence/reports, best-user/version/opt-out và đủ tie-break score/duration/finish/id.
- `tests/e2e-tools/tools.spec.js`: desktop1440/mobile360. Excel parser Worker trong browser, template/download và retry payload giống nhau; drill không gọi start/submit; review HTML hiển thị literal; date filter GMT+7 to exclusive; file creator export chỉ aggregate. Đây là HTTP fixtures, không backend thật.
- `tests/integration/phase4.test.mjs`: localhost Auth/JWT/PostgREST, 2 import request đồng thời cùng batch, report dedup, owner isolation, moderation edit persistence, opt-out. **Đã chạy assertion trên Supabase local thật và pass**. Suite không dùng remote và dọn fixture bằng PostgreSQL chỉ trên database disposable.

Trên Docker local: start DB mới áp đủ7 migration, đặt env theo hướng dẫn phía trên, chạy `npm run test:supabase`, rồi smoke test template → preview → import → generator → publish → learner submit → dashboard/drill/reviews/leaderboard; thử score_only, after_close và unlisted grant rotation. Google OAuth local1 account đã pass; teacher/account2/hosting cần smoke riêng.

## Kiểm thử Phase 5

- `tests/db/phase5.test.mjs`:4 scenarios, áp6 migrations từ DB trống; teacher/teacher2/admin/member isolation, code rotate, roster privacy, snapshot/new join/explicit add, removed rejoin và restore; private pinned version sau publish, scope/receipt free-vs-assignment, cutoff/release/cancel/archive; committed-answer revocation, no-result vs0, best score, filter/include_removed, teacher lazy finalize và immutable window.
- `tests/unit/classroom.test.js`: request ID tách context, filter params; export giữ ô trống/0, text protection, loại UID/email.
- `tests/e2e-classroom/classroom.spec.js`:4 desktop1440/mobile360 cases; tạo lớp/mã/roster/giao đúng version/thêm recipient, gradebook filters, chart và `.xlsx` đọc lại; learner không roster/results và start gửi assignment_id. Đây là HTTP/session fixtures, không Auth/PostgREST thật.
- `tests/integration/phase5.test.mjs`: local JWT teacher/learner/teacher2, private version assignment, concurrent start, transaction teacher remove giữ class lock trong khi learner save chờ rồi kiểm tra không nhận late write; restore/add và own-only grades. **Đã pass JWT/race assertions trên Supabase local thật.**

Trên Docker local: start DB mới đủ7 migrations, đặt env localhost, chạy toàn bộ `npm run test:supabase`. Smoke test Google OAuth riêng với teacher đã được admin cấp role, teacher2 và learner: tạo lớp → join → assign subset/all → publish version mới → learner start/save → remove/restore/add → submit/review/history → gradebook/export. Thử đóng lớp sớm hơn global close, unlisted/private access, cancel/archive và zero/no-result. Không dùng production cho race/cleanup fixtures.

## Kiểm thử Phase 6

- SQL:4 scenarios `tests/db/phase6.test.mjs`: staff scope/roles, report transitions/conflict/audit, hidden review edit persistence, private reported snapshot no secret, repeated hide/unhide earliest cutoff, suspension/reactivation, teacher-role return, taxonomy new-start block, version quota100/unchanged publish. Tất cả fixture applies7 migrations từ DB trống.
- Unit: public key/URL rejection, exact CSP generator, actual lazy renderer XSS checks; same-user role downgrade clears cached privileged data. Tổng suite 58 tests/11 files.
- Browser moderation:6 tests/3 viewports, role guard, reason+confirmation, hide/resolve/unhide/audit, text safety và axe WCAG2A/AA/2.1A/AA tags cho trang được test (sáng/tối). Không thay thế manual accessibility review toàn bộ runner/editor.
- Production:9 tests/3 viewports; build `.preview-dist`, static preview cùng CSP, deep links/OAuth lỗi, actual lazy math/code/template/Worker không eval, aborted route chunk có retry. Không gọi backend remote; Auth/DB được fixture hoặc chặn mạng. Không có deployment/Google OAuth thật từ smoke này.
- `tests/performance/query-plan.test.mjs`: EXPLAIN ANALYZE xác nhận reports_queue index với 4.000 rows; dữ liệu tổng hợp, không phải latency production.
- `tests/integration/phase6.test.mjs`: real JWT staff isolation, report audit, transient hide/unhide late save, persistent suspension. Local helper chỉ localhost và dọn generated IDs. Cả6 suite integration đã chạy assertions thật và pass.
- `scripts/load-local.mjs`:20 user/40 câu, staggered start/save/submit, error count, consistency và p95 từng RPC<2s. Chạy bằng `npm run test:load`; artifacts/load-local.json chỉ sinh khi test thực sự chạy. Đã đo local:0 errors,20/20 score10; p95 start22/save6/submit6ms (20 samples/RPC), không suy ra production capacity.

Nghiệm thu còn thiếu: JWT/PostgREST/locks/load trên Supabase thật, restore rehearsal (OPERATIONS.md), Google OAuth account/provider, hosting deep-link/headers và smoke end-to-end được cấp phép. Không ghi pass cho các gate đó; không production verified.

Bổ sung Phase6: shared actor/quiz locks trước class/attempt, exclusive access locks cho hide/suspend/role change, recheck sau lock. Live Phase6 có learner save chờ uncommitted hide rồi assert committed score không bị late payload sửa; assertion này đã chạy đạt trên Supabase local thật.

## Hồi quy xác nhận moderation

- Unit/component: gửi hai action trước khi React render lại chỉ gọi một RPC; khóa được giải phóng sau thành công/lỗi; thông báo không lộ lỗi driver. Hộp pending khóa cả hai nút và Escape.
- Report đổi `open → in_review` từ staff khác khi confirm đang mở: request đầu vẫn mang expected `open`, bị conflict; UI refetch, đóng hộp, giữ lý do, yêu cầu xác nhận lại với expected mới. Không tự replay mutation. Kiểm tra cả background refetch trước khi bấm xác nhận.
- Browser desktop/mobile/tablet: lỗi detail có retry và thông báo an toàn; response bị giữ để xác minh pending/Escape, rồi resolve khiến hàng đợi lọc `open` chuyển trạng thái trống. Đây là HTTP fixtures, không chứng minh race PostgREST/SQL thật.

## Live browser acceptance trên Supabase local

`npm run test:e2e:local` tự nạp env test và validate localhost trước khi mở Vite4182. Chạy tuần tự3 viewports, không route mock/retry; trace tắt để không ghi JWT. Test harness dùng Auth thật tạo account/role fixture, đưa JWT thật vào browser storage; ứng dụng vẫn chỉ có Google login, không thêm password bypass. UI start/autosave, moderation hide/resolve/unhide, expired committed score10/no key khi hidden/no resume sau unhide và moderator403 đều pass. Operator SQL chỉ setup/quan sát/cleanup fixture; các API role assertions dùng JWT user thật. Đây không phải Google OAuth test hoặc browser coverage toàn bộ nghiệp vụ.

6 integration suites, load và live browser đã pass12/12/2026; fixture restore có38 bảng/89 FK/Auth smoke và protection checks theo OPERATIONS.md. Kết quả chi tiết và giới hạn ở IMPLEMENTATION_STATUS.md. Không coi local smoke là cloud hosting/Google OAuth verified.

## Admin local sau bootstrap

`tests/integration/admin.test.mjs` chạy trong `npm run test:supabase` (hiện7 suite). Tạo fixture admin/member/moderator riêng và dùng JWT thật: search, role/status lifecycle, suspend với token cũ, chặn self access change, cấm member/moderator gọi API admin, taxonomy3 cấp/validation/deactivation/public filtering, audit và usage. Cleanup đúng UUID fixture; không hạ quyền Google admin thật để ép tạo tình huống last-admin. SQL/race regressions Phase1 được giữ riêng.

Smoke bằng phiên Google thật đã mở dashboard/users/categories/audit/usage/moderation, kiểm tra control self disabled và tạo/sửa/ẩn danh mục QA. SQL kiểm tra audit actor và trạng thái; chỉ row QA được dọn, audit admin thật được giữ. Kết quả hiện tại: Google account `admin/active`,1 active admin; các kết quả OAuth member/403 trước bootstrap không còn là role hiện tại.

// Browser fixtures only. Database authorization is tested independently, never bypassed in app code.
import { test, expect } from '@playwright/test'
const ids = {
  user: '10000000-0000-4000-8000-000000000001',
  subject: '10000000-0000-4000-8000-000000000002',
  category: '10000000-0000-4000-8000-000000000003',
  bank: '10000000-0000-4000-8000-000000000004',
  question: '10000000-0000-4000-8000-000000000005',
  quiz: '10000000-0000-4000-8000-000000000006',
  version: '10000000-0000-4000-8000-000000000007',
}
test('author creates a bank, writes a question, publishes a quiz and shares a code', async ({
  page,
}, testInfo) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const state = {
    bank: null,
    questions: [],
    config: null,
    items: [],
    revision: 1,
    published: false,
  }
  const subject = {
    id: ids.subject,
    category_id: ids.category,
    name: 'JavaScript',
    slug: 'javascript',
    description: 'Fixture',
  }
  await page.addInitScript(
    ({ user }) =>
      localStorage.setItem(
        'sb-127-auth-token',
        JSON.stringify({
          access_token: 'fixture-access-token',
          refresh_token: 'fixture-refresh-token',
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          expires_in: 3600,
          token_type: 'bearer',
          user: {
            id: user,
            aud: 'authenticated',
            role: 'authenticated',
            email: 'local@example.test',
          },
        }),
      ),
    ids,
  )
  await page.route('http://127.0.0.1:54329/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      name = url.pathname.split('/').at(-1),
      params = request.postDataJSON() || {}
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    }
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 200, headers, body: '' })
    let data
    if (url.pathname.includes('/rpc/')) {
      switch (name) {
        case 'get_my_profile':
          data = {
            id: ids.user,
            display_name: 'Tác giả kiểm thử',
            role: 'member',
            status: 'active',
            leaderboard_opt_in: false,
          }
          break
        case 'create_question_bank':
          state.bank = {
            id: ids.bank,
            title: params.p_title,
            description: params.p_description,
            subject_id: params.p_subject_id,
            revision: 1,
          }
          data = ids.bank
          break
        case 'list_my_question_banks':
          data = state.bank ? [state.bank] : []
          break
        case 'get_my_question_bank':
          data = { bank: state.bank, groups: [] }
          break
        case 'list_my_questions':
          data = state.questions
          break
        case 'save_question':
          state.questions = [
            {
              ...params.p_payload,
              id: ids.question,
              bank_id: ids.bank,
              revision: 1,
            },
          ]
          data = { id: ids.question, revision: 1 }
          break
        case 'list_my_quizzes':
          data = state.config
            ? [
                {
                  id: ids.quiz,
                  title: state.config.title,
                  revision: state.revision,
                  lifecycle: state.published ? 'published' : 'draft',
                  current_version_id: state.published ? ids.version : null,
                },
              ]
            : []
          break
        case 'create_quiz_draft':
          state.config = params.p_config
          data = ids.quiz
          break
        case 'get_my_quiz_editor':
          data = {
            quiz: {
              id: ids.quiz,
              lifecycle: state.published ? 'published' : 'draft',
              current_version_id: state.published ? ids.version : null,
            },
            published_visibility: state.published
              ? state.config.visibility
              : null,
            config: state.config,
            revision: state.revision,
            items: state.items,
            groups: [],
          }
          break
        case 'save_quiz_draft':
          state.config = params.p_config
          state.items = params.p_items.map((item) => ({
            ...state.questions.find(
              (question) => question.id === item.question_id,
            ),
            points_override: item.points_override,
          }))
          data = ++state.revision
          break
        case 'publish_quiz':
          state.published = true
          data = {
            version_id: ids.version,
            revision: ++state.revision,
            unchanged: false,
          }
          break
        case 'rotate_quiz_code':
          data = 'ABCDEFGHIJKLMNOPABCDEFGHIJKLMNOP'
          break
        default:
          throw new Error(`Unexpected fixture RPC ${name}`)
      }
    } else if (name === 'subjects') data = [subject]
    else if (name === 'categories')
      data = [{ id: ids.category, name: 'Công nghệ', slug: 'cong-nghe' }]
    else if (name === 'topics') data = []
    else throw new Error(`Unexpected fixture URL ${url.pathname}`)
    await route.fulfill({
      status: 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(data),
    })
  })
  await page.goto('/creator/banks')
  await page
    .getByLabel('Tên ngân hàng', { exact: true })
    .fill('JavaScript cơ bản')
  await page
    .getByRole('combobox', { name: 'Môn học', exact: true })
    .selectOption(ids.subject)
  await page.getByRole('button', { name: 'Tạo ngân hàng', exact: true }).click()
  await page
    .getByRole('link', { name: 'JavaScript cơ bản', exact: true })
    .click()
  await page.getByRole('button', { name: 'Thêm câu hỏi', exact: true }).click()
  await page.getByLabel('Loại câu hỏi').selectOption('true_false')
  await page
    .getByLabel('Nội dung khối 1', { exact: true })
    .fill('JavaScript hỗ trợ closure.')
  await page.getByRole('button', { name: 'Lưu câu hỏi', exact: true }).click()
  await expect(page.getByText('Đã lưu câu hỏi.', { exact: true })).toBeVisible()
  await page.goto('/creator/quizzes/new')
  await page.getByLabel('Tên đề', { exact: true }).fill('Ôn tập JavaScript')
  await page
    .getByRole('combobox', { name: 'Môn học', exact: true })
    .selectOption(ids.subject)
  await page.getByRole('button', { name: 'Tạo draft và chọn câu hỏi' }).click()
  await page.getByRole('button', { name: '2. Chọn câu hỏi' }).click()
  await page
    .getByRole('combobox', { name: 'Chọn ngân hàng', exact: true })
    .selectOption(ids.bank)
  await page.getByRole('button', { name: 'Thêm vào đề' }).click()
  await page.getByRole('button', { name: '3. Cấu hình' }).click()
  await page
    .getByRole('combobox', { name: 'Quyền truy cập', exact: true })
    .selectOption('unlisted')
  await page.getByRole('button', { name: '4. Xem trước' }).click()
  await expect(
    page.getByText('JavaScript hỗ trợ closure.', { exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Xuất bản version', exact: true })
    .click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect(
    page.getByText('Đã xuất bản version mới.', { exact: false }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Tạo / đổi mã chia sẻ' }).click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect(page.getByLabel('Mã mới', { exact: true })).toHaveValue(
    'ABCDEFGHIJKLMNOPABCDEFGHIJKLMNOP',
  )
  await expect(
    page.getByRole('img', { name: 'QR mở trang nhập mã đề' }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  expect(errors).toEqual([])
  await page.screenshot({
    path: testInfo.outputPath('authoring.png'),
    fullPage: true,
  })
})

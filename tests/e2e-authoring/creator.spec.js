// Browser fixtures only. Database authorization is tested independently, never bypassed in app code.
import { test, expect } from '@playwright/test'
import ExcelJS from 'exceljs'
const ids = {
  user: '10000000-0000-4000-8000-000000000001',
  subject: '10000000-0000-4000-8000-000000000002',
  category: '10000000-0000-4000-8000-000000000003',
  bank: '10000000-0000-4000-8000-000000000004',
  question: '10000000-0000-4000-8000-000000000005',
  quiz: '10000000-0000-4000-8000-000000000006',
  version: '10000000-0000-4000-8000-000000000007',
}
async function authoringFixture(page, role = 'member') {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const state = {
    bank: null,
    questions: [],
    config: null,
    items: [],
    revision: 1,
    published: false,
    inlineRequests: [],
    failFirstInline: false,
    codeSubmissions: [],
    exportRequests: [],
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
    const codeSubmissions = state.codeSubmissions.filter((attempt) => {
      const date = new Date(Date.parse(attempt.submitted_at) + 7 * 3600000)
        .toISOString()
        .slice(0, 10)
      return (
        (!params.p_student_name ||
          attempt.student_name.includes(params.p_student_name)) &&
        (!params.p_from || date >= params.p_from) &&
        (!params.p_to || date <= params.p_to) &&
        (params.p_min_score == null ||
          attempt.score_10 >= params.p_min_score) &&
        (params.p_max_score == null || attempt.score_10 <= params.p_max_score)
      )
    })
    codeSubmissions.sort((left, right) => {
      const scores = left.score_10 - right.score_10
      const submitted = left.submitted_at.localeCompare(right.submitted_at)
      if (params.p_sort === 'score_asc' && scores) return scores
      if (params.p_sort === 'score_desc' && scores) return -scores
      return params.p_sort === 'submitted_asc' ? submitted : -submitted
    })
    let data
    if (url.pathname.includes('/rpc/')) {
      switch (name) {
        case 'get_my_profile':
          data = {
            id: ids.user,
            display_name: 'Tác giả kiểm thử',
            role,
            status: 'active',
            leaderboard_opt_in: false,
          }
          break
        case 'list_student_notifications':
          data = { unread_count: 0, total: 0, items: [] }
          break
        case 'list_my_classes':
          data = [
            {
              id: ids.bank,
              name: 'Lớp của tôi',
              status: 'active',
              is_teacher: true,
            },
            {
              id: ids.subject,
              name: 'Lớp tham gia',
              status: 'active',
              is_teacher: false,
            },
            {
              id: ids.category,
              name: 'Lớp đã lưu trữ',
              status: 'archived',
              is_teacher: true,
            },
          ]
          break
        case 'get_class_detail':
          data = {
            id: params.p_class_id,
            name: 'Lớp của tôi',
            status: 'active',
            is_teacher: true,
            roster: [
              {
                user_id: ids.question,
                display_name: 'Mai',
                status: 'active',
                account_status: 'active',
              },
            ],
          }
          break
        case 'get_creator_analytics':
          data = {
            versions: [
              {
                version_id: ids.user,
                version_no: 2,
                title: 'Phiên bản mới hơn',
              },
              {
                version_id: ids.version,
                version_no: 1,
                title: 'Đề vừa xuất bản',
              },
            ],
          }
          break
        case 'create_assignment':
          state.assignment = params
          data = ids.category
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
        case 'list_code_submissions':
          data = {
            total: codeSubmissions.length,
            items: codeSubmissions.slice(0, 1),
          }
          break
        case 'get_code_submission_stats': {
          const scores = codeSubmissions.map((attempt) => attempt.score_10)
          const versions = Map.groupBy(
            codeSubmissions,
            (attempt) => attempt.version_no,
          )
          data = {
            submission_count: scores.length,
            average_score: scores.length
              ? scores.reduce((sum, score) => sum + score, 0) / scores.length
              : null,
            max_score: scores.length ? Math.max(...scores) : null,
            min_score: scores.length ? Math.min(...scores) : null,
            versions: [...versions]
              .sort(([a], [b]) => b - a)
              .map(([version, attempts]) => ({
                version_no: version,
                submission_count: attempts.length,
                questions: attempts[0].question_scores.map((_, index) => {
                  const correct = attempts.filter(
                    (attempt) => attempt.question_scores[index] > 0,
                  ).length
                  return {
                    position: index + 1,
                    correct_count: correct,
                    correct_percent: (100 * correct) / attempts.length,
                  }
                }),
              })),
          }
          break
        }
        case 'export_code_submissions': {
          state.exportRequests.push(params)
          const cursorIndex = codeSubmissions.findIndex(
            (attempt) => attempt.attempt_id === params.p_before_attempt_id,
          )
          data = codeSubmissions.slice(cursorIndex + 1, cursorIndex + 2)
          break
        }
        case 'create_quiz_with_questions':
          state.inlineRequests.push(params)
          if (state.failFirstInline && state.inlineRequests.length === 1) {
            return route.fulfill({
              status: 503,
              headers,
              json: { message: 'Try again' },
            })
          }
          state.config = params.p_config
          state.items = params.p_questions
          state.published = params.p_publish
          data = ids.quiz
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
  return { errors, state }
}

test('author creates a bank, writes a question, publishes a quiz and shares a code', async ({
  page,
}, testInfo) => {
  const { errors } = await authoringFixture(page)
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
  await expect(page.locator('.question-form').getByLabel('Chủ đề')).toBeHidden()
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

test('code submission export follows the cursor and uses a sheet per quiz version', async ({
  page,
}) => {
  const { state } = await authoringFixture(page)
  state.codeSubmissions = [
    {
      attempt_id: ids.bank,
      student_name: '=example',
      submitted_at: '2026-12-16T02:03:04Z',
      version_no: 2,
      score_10: 5,
      question_scores: [1, 0],
    },
    {
      attempt_id: ids.question,
      student_name: 'Học sinh cũ',
      submitted_at: '2026-12-15T18:30:25Z',
      version_no: 1,
      score_10: 0,
      question_scores: [0],
    },
  ]

  await page.goto(`/creator/quizzes/${ids.quiz}/submissions`)
  const stats = page.getByRole('region', { name: 'Thống kê bài nộp' })
  await expect(stats.locator('dd')).toHaveText(['2', '2,5/10', '5/10', '0/10'])
  const version2 = stats.getByRole('table', {
    name: 'Tỷ lệ đúng theo câu, phiên bản 2',
  })
  await expect(
    version2.getByRole('row', { name: 'Câu 1 1 / 1 100%' }),
  ).toBeVisible()
  await stats.getByText('Phiên bản 1 · 1 lượt nộp', { exact: true }).click()
  const version1 = stats.getByRole('table', {
    name: 'Tỷ lệ đúng theo câu, phiên bản 1',
  })
  await expect(
    version1.getByRole('row', { name: 'Câu 1 0 / 1 0%' }),
  ).toBeVisible()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất Excel', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('quizhub-bai-nop-qua-ma.xlsx')
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(await download.path())
  expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Thống kê',
    'Tổng hợp',
    'Phiên bản 1',
    'Phiên bản 2',
  ])
  const report = workbook.getWorksheet('Thống kê')
  expect(report.getColumn(2).values.slice(2, 6)).toEqual([2, 2.5, 5, 0])
  expect(report.getRow(8).values.slice(1)).toEqual([2, 'Câu 1', 1, 1, 1])
  expect(report.getRow(9).values.slice(1)).toEqual([2, 'Câu 2', 0, 1, 0])
  expect(report.getRow(10).values.slice(1)).toEqual([1, 'Câu 1', 0, 1, 0])
  expect(report.getCell('E8').numFmt).toBe('0.00%')
  expect(
    workbook.getWorksheet('Tổng hợp').getColumn(3).values.slice(2),
  ).toEqual([5, 0])
  expect(
    workbook.getWorksheet('Phiên bản 1').getRow(2).values.slice(1),
  ).toEqual(['Học sinh cũ', '2026-12-16 01:30:25', 0, 0])
  expect(
    workbook.getWorksheet('Phiên bản 2').getRow(2).values.slice(1),
  ).toEqual(["'=example", '2026-12-16 09:03:04', 5, 1, 0])
  expect(
    state.exportRequests.map((params) => params.p_before_attempt_id),
  ).toEqual([null, ids.bank, ids.question])
  await expect(page.getByText('Đã xuất 2 lượt nộp.')).toBeVisible()

  await page.getByLabel('Tên học sinh').fill('Học sinh')
  await page.getByLabel('Từ ngày nộp (GMT+7)').fill('2026-12-16')
  await page.getByLabel('Đến ngày nộp (GMT+7)').fill('2026-12-16')
  await expect(page.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled()
  await page.getByRole('button', { name: 'Lọc bài nộp' }).click()
  await expect(page.getByRole('link', { name: 'Học sinh cũ' })).toBeVisible()
  await expect(stats.locator('dd')).toHaveText(['1', '0/10', '0/10', '0/10'])
  await expect(version2).toHaveCount(0)
  const filteredDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất Excel' }).click()
  const filteredWorkbook = new ExcelJS.Workbook()
  await filteredWorkbook.xlsx.readFile(await (await filteredDownload).path())
  expect(filteredWorkbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Thống kê',
    'Phiên bản 1',
  ])
  expect(
    filteredWorkbook.getWorksheet('Phiên bản 1').getRow(2).values.slice(1),
  ).toEqual(['Học sinh cũ', '2026-12-16 01:30:25', 0, 0])
  const filteredReport = filteredWorkbook.getWorksheet('Thống kê')
  expect(filteredReport.getColumn(2).values.slice(2, 6)).toEqual([1, 0, 0, 0])
  expect(filteredReport.getRow(8).values.slice(1)).toEqual([
    1,
    'Câu 1',
    0,
    1,
    0,
  ])
  expect(filteredReport.rowCount).toBe(8)
  expect(state.exportRequests.at(-1)).toMatchObject({
    p_student_name: 'Học sinh',
    p_from: '2026-12-16',
    p_to: '2026-12-16',
    p_before_attempt_id: ids.question,
  })
  await page.getByLabel('Đến ngày nộp (GMT+7)').fill('2026-12-17')
  await page.getByLabel('Từ ngày nộp (GMT+7)').fill('2026-12-17')
  await page.getByRole('button', { name: 'Lọc bài nộp' }).click()
  await expect(
    page.getByText('Không có bài nộp phù hợp', { exact: true }),
  ).toBeVisible()
  await expect(stats.locator('dd')).toHaveText(['0', '—', '—', '—'])
  await expect(page.getByRole('button', { name: 'Xuất Excel' })).toBeDisabled()
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click()
  await expect(
    page.getByText('2 lượt đã nộp qua mã đề', { exact: true }),
  ).toBeVisible()

  await page.getByLabel('Sắp xếp').selectOption('score_asc')
  await expect(page.getByRole('link', { name: 'Học sinh cũ' })).toBeVisible()
  const sortedDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất Excel' }).click()
  const sortedWorkbook = new ExcelJS.Workbook()
  await sortedWorkbook.xlsx.readFile(await (await sortedDownload).path())
  expect(
    sortedWorkbook.getWorksheet('Tổng hợp').getColumn(3).values.slice(2),
  ).toEqual([0, 5])
  expect(state.exportRequests.at(-2)).toMatchObject({
    p_sort: 'score_asc',
    p_before_score_10: 0,
  })

  await page.getByLabel('Điểm từ', { exact: true }).fill('0')
  await page.getByLabel('Điểm đến', { exact: true }).fill('0')
  await page.getByRole('button', { name: 'Lọc bài nộp' }).click()
  await expect(page.getByText('1 lượt đã nộp qua mã đề phù hợp')).toBeVisible()
  const zeroDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất Excel' }).click()
  const zeroWorkbook = new ExcelJS.Workbook()
  await zeroWorkbook.xlsx.readFile(await (await zeroDownload).path())
  expect(zeroWorkbook.worksheets.map((sheet) => sheet.name)).toEqual([
    'Thống kê',
    'Phiên bản 1',
  ])
  expect(zeroWorkbook.getWorksheet('Phiên bản 1').getCell('C2').value).toBe(0)
  expect(
    zeroWorkbook.getWorksheet('Thống kê').getColumn(2).values.slice(2, 6),
  ).toEqual([1, 0, 0, 0])
  expect(state.exportRequests.at(-1)).toMatchObject({
    p_min_score: 0,
    p_max_score: 0,
    p_sort: 'score_asc',
  })
})

test('author enters a question, reviews and publishes inline with a safe retry', async ({
  page,
}) => {
  const { state, errors } = await authoringFixture(page)
  state.failFirstInline = true
  await page.goto('/creator/quizzes/new')
  await page.getByLabel('Tên đề', { exact: true }).fill('Đề soạn trực tiếp')
  await page
    .getByRole('combobox', { name: 'Môn học', exact: true })
    .selectOption(ids.subject)
  await page
    .getByRole('combobox', { name: 'Quyền truy cập', exact: true })
    .selectOption('unlisted')
  const preview = page.getByRole('button', {
    name: 'Xem trước đề',
    exact: true,
  })
  await expect(preview).toBeDisabled()
  await page.getByRole('button', { name: 'Thêm câu hỏi', exact: true }).click()
  await page.getByLabel('Loại câu hỏi').selectOption('fill_blank')
  await page
    .getByLabel('Nội dung khối 1', { exact: true })
    .fill('Kết quả của 5 + 3 là bao nhiêu?')
  await page.getByLabel('Đáp án chấp nhận 1', { exact: true }).fill('7')
  await page.getByRole('button', { name: 'Thêm vào đề', exact: true }).click()
  await page.getByRole('button', { name: 'Sửa câu 1', exact: true }).click()
  await page.getByLabel('Đáp án chấp nhận 1', { exact: true }).fill('8')
  await page
    .getByRole('button', { name: 'Cập nhật câu hỏi', exact: true })
    .click()
  await preview.click()
  await page
    .getByText('Đáp án và lời giải (chỉ tác giả)', { exact: true })
    .click()
  await expect(page.getByText('8', { exact: true })).toBeVisible()
  expect(state.inlineRequests).toHaveLength(0)
  const publish = page.getByRole('button', { name: 'Xuất bản đề', exact: true })
  for (let retry = 0; retry < 2; retry++) {
    await publish.click()
    await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
    if (retry === 0) await expect(page.getByRole('alert')).toBeVisible()
  }
  await expect(
    page.getByRole('heading', { name: 'Đã xuất bản đề' }),
  ).toBeVisible()
  expect(state.inlineRequests).toHaveLength(2)
  expect(state.inlineRequests[0]).toEqual(state.inlineRequests[1])
  expect(state.items[0].answer_key.accepted).toEqual(['8'])
  expect(state.items[0].explanation).toEqual([])
  await expect(
    page.getByRole('button', { name: 'Tạo / đổi mã chia sẻ' }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('teacher assigns the just-published version from the creation page', async ({
  page,
}) => {
  const { state } = await authoringFixture(page, 'teacher')
  await page.goto('/creator/quizzes/new')
  await page.getByLabel('Tên đề', { exact: true }).fill('Đề vừa xuất bản')
  await page
    .getByRole('combobox', { name: 'Môn học', exact: true })
    .selectOption(ids.subject)
  await page.getByRole('button', { name: 'Thêm câu hỏi', exact: true }).click()
  await page.getByLabel('Loại câu hỏi').selectOption('true_false')
  await page
    .getByLabel('Nội dung khối 1', { exact: true })
    .fill('Hai cộng hai bằng bốn.')
  await page.getByRole('button', { name: 'Thêm vào đề', exact: true }).click()
  await page.getByRole('button', { name: 'Xem trước đề', exact: true }).click()
  await page.getByRole('button', { name: 'Xuất bản đề', exact: true }).click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await page.getByRole('button', { name: 'Giao cho lớp', exact: true }).click()
  const classes = page.getByRole('combobox', {
    name: 'Lớp nhận bài',
    exact: true,
  })
  await expect(classes.locator('option')).toHaveText([
    'Chọn lớp',
    'Lớp của tôi',
  ])
  await classes.selectOption(ids.bank)
  await expect(
    page.getByText('Phiên bản 1 · Đề vừa xuất bản', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByLabel('Tên bài được giao', { exact: true }),
  ).toHaveValue('Đề vừa xuất bản')
  await page
    .getByLabel('Đóng lúc (giờ thiết bị)', { exact: true })
    .fill('2027-12-19T09:00')
  await page
    .getByText('Giao cho toàn bộ thành viên đang hoạt động', { exact: true })
    .click()
  await page.getByRole('checkbox', { name: 'Mai', exact: true }).check()
  await page
    .getByRole('button', { name: 'Xác nhận giao bài', exact: true })
    .click()
  await expect(
    page.getByRole('link', { name: 'Xem bảng điểm · Lớp của tôi' }),
  ).toHaveAttribute(
    'href',
    `/classes/${ids.bank}/assignments/${ids.category}/results`,
  )
  await expect(page).toHaveURL('/creator/quizzes/new')
  expect(state.assignment).toMatchObject({
    p_class_id: ids.bank,
    p_version_id: ids.version,
    p_member_ids: [ids.question],
  })
})

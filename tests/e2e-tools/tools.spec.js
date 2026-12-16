// HTTP fixtures verify browser behavior; database permissions are tested separately.
import { Buffer } from 'node:buffer'
import { test, expect } from '@playwright/test'
import ExcelJS from 'exceljs'
const uid = '40000000-0000-4000-8000-000000000001',
  quiz = '40000000-0000-4000-8000-000000000002',
  bank = '40000000-0000-4000-8000-000000000003',
  subject = '40000000-0000-4000-8000-000000000004'
async function fixture(page) {
  const state = {
    imports: [],
    fail: true,
    favorite: false,
    review: null,
    reports: [],
    calls: [],
    history: [],
  }
  await page.addInitScript(
    (user) =>
      localStorage.setItem(
        'sb-127-auth-token',
        JSON.stringify({
          access_token: 'fixture-token',
          refresh_token: 'fixture-refresh',
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          token_type: 'bearer',
          user: { id: user, aud: 'authenticated', role: 'authenticated' },
        }),
      ),
    uid,
  )
  await page.route('http://127.0.0.1:54329/**', async (route) => {
    const req = route.request(),
      headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
      }
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 200, headers, body: '' })
    const name = new URL(req.url()).pathname.split('/').at(-1),
      p = req.postDataJSON() || {}
    state.calls.push(name)
    let data
    if (name === 'categories' || name === 'topics') data = []
    else if (name === 'subjects')
      data = [{ id: subject, name: 'JavaScript', slug: 'javascript' }]
    else if (name === 'get_my_profile')
      data = {
        id: uid,
        display_name: 'Learner fixture',
        status: 'active',
        role: 'member',
        leaderboard_opt_in: true,
      }
    else if (name === 'get_taxonomy')
      data = {
        categories: [],
        subjects: [{ id: subject, name: 'JavaScript', slug: 'javascript' }],
        topics: [],
      }
    else if (name === 'get_my_question_bank')
      data = {
        bank: { id: bank, title: 'Bank', subject_id: subject },
        groups: [],
      }
    else if (name === 'import_questions') {
      state.imports.push(p)
      if (state.fail) {
        state.fail = false
        return route.fulfill({
          status: 400,
          headers,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'RATE_LIMITED', code: 'P0001' }),
        })
      }
      data = { inserted_count: p.p_rows.length, replayed: false }
    } else if (
      name === 'list_my_attempts' ||
      name === 'list_my_attempt_history'
    ) {
      state.history.push(p)
      data = { items: [], pending_finalization: 0 }
    } else if (name === 'get_creator_analytics')
      data = {
        attempt_count: 2,
        completed_count: 1,
        in_progress_count: 1,
        average_score: 7,
        best_score: 7,
        pending_finalization: 0,
        versions: [
          {
            version_id: quiz,
            version_no: 1,
            title: 'Quiz fixture',
            attempt_count: 2,
            completed_count: 1,
            average_score: 7,
          },
        ],
        distribution: [{ band: 3, count: 1 }],
      }
    else if (name === 'get_my_dashboard')
      data = {
        attempt_count: 2,
        completed_count: 1,
        in_progress_count: 1,
        average_score: 7,
        best_score: 7,
        pending_finalization: 0,
        timeline: [{ day: '2026-12-10', count: 1, average_score: 7 }],
        subjects: [
          {
            subject_id: subject,
            name: 'JavaScript',
            count: 1,
            average_score: 7,
          },
        ],
        topics: [
          {
            topic_id: null,
            name: 'Chưa gán chủ đề',
            sample_count: 4,
            accuracy: null,
          },
        ],
        recent: [],
      }
    else if (name === 'list_wrong_questions')
      data = [
        {
          id: quiz,
          quiz_id: quiz,
          quiz_title: 'Quiz fixture',
          type: 'true_false',
          content: {
            blocks: [{ kind: 'text', text: 'JavaScript chỉ chạy ở server?' }],
          },
          options: [],
          points: 1,
          answer_key: { value: false },
          explanation: [{ kind: 'text', text: 'Lời giải đã công bố' }],
        },
      ]
    else if (name === 'get_quiz_detail')
      data = {
        id: quiz,
        title: 'Quiz fixture',
        version_no: 1,
        subject_name: 'JavaScript',
        difficulty: 'easy',
        question_count: 1,
        review_policy: 'immediate',
        allow_report: true,
        attempt_available: false,
        author_name: 'Author fixture',
      }
    else if (name === 'get_my_quiz_engagement')
      data = {
        favorite: state.favorite,
        can_review: true,
        my_review: state.review,
      }
    else if (name === 'toggle_favorite') data = state.favorite = p.p_favorite
    else if (name === 'upsert_review') {
      state.review = {
        id: 'review-1',
        rating: p.p_rating,
        comment: p.p_comment,
        status: 'visible',
      }
      data = 'review-1'
    } else if (name === 'delete_my_review') {
      state.review = null
      data = null
    } else if (name === 'list_quiz_reviews')
      data = {
        average_rating: state.review?.rating || null,
        rating_count: state.review ? 1 : 0,
        items: state.review
          ? [{ ...state.review, author_name: 'Learner fixture' }]
          : [],
      }
    else if (name === 'get_leaderboard')
      data = {
        available: true,
        version_no: 1,
        items: [
          {
            rank: 1,
            display_name: 'Learner fixture',
            score_10: 7,
            duration_seconds: 20,
            finished_at: '2026-12-10T00:00:00Z',
          },
        ],
      }
    else if (name === 'create_report') {
      state.reports.push(p)
      data = 'report-1'
    } else if (name === 'list_my_reports')
      data = state.reports.map((r, i) => ({
        id: `report-${i}`,
        reason: r.p_reason,
        target_type: 'quiz',
        status: 'open',
        details: r.p_details,
        created_at: '2026-12-10T00:00:00Z',
      }))
    else if (name === 'list_student_notifications')
      data = { unread_count: 0, total: 0, items: [] }
    else throw new Error(`Unexpected Phase4 RPC ${name}`)
    return route.fulfill({
      status: 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(data),
    })
  })
  return state
}
test('workbook worker preview, row fix and stable batch retry', async ({
  page,
}) => {
  const state = await fixture(page)
  const book = new ExcelJS.Workbook(),
    sheet = book.addWorksheet('Questions')
  sheet.addRow([
    'type',
    'topic_slug',
    'difficulty',
    'points',
    'question',
    ...'abcdefgh'.split('').map((c) => `option_${c}`),
    'correct_answer',
    'explanation',
    'case_sensitive',
  ])
  sheet.addRow([
    'true_false',
    '',
    'easy',
    1,
    'Valid question',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'FALSE',
    '',
    'FALSE',
  ])
  sheet.addRow([
    'true_false',
    '',
    'easy',
    0,
    'Invalid points',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    'TRUE',
    '',
    'FALSE',
  ])
  await page.goto(`/creator/banks/${bank}/import`)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải template .xlsx' }).click()
  expect((await download).suggestedFilename()).toBe('quizhub-template.xlsx')
  await page.getByLabel('Chọn workbook').setInputFiles({
    name: 'questions.xlsx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(await book.xlsx.writeBuffer()),
  })
  await expect(page.getByText('1 dòng hợp lệ · 1 dòng lỗi')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Xác nhận nhập câu hợp lệ' }),
  ).toBeDisabled()
  await page
    .getByRole('checkbox', { name: 'Tôi xác nhận bỏ qua', exact: false })
    .check()
  await expect(
    page.getByRole('button', { name: 'Xác nhận nhập câu hợp lệ' }),
  ).toBeEnabled()
  expect(state.imports).toHaveLength(0)
  await page.getByText('Dòng 3:', { exact: false }).click()
  await page.getByLabel('points', { exact: true }).nth(1).fill('2')
  await expect(page.getByText('2 dòng hợp lệ · 0 dòng lỗi')).toBeVisible()
  await page.getByRole('button', { name: 'Xác nhận nhập câu hợp lệ' }).click()
  await expect(
    page.getByText('Các batch đã xong được giữ', { exact: false }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Thử lại batch chưa hoàn tất' })
    .click()
  await expect(page.getByText('Đã nhập tất cả batch hợp lệ.')).toBeVisible()
  expect(state.imports).toHaveLength(2)
  expect(state.imports[0]).toEqual(state.imports[1])
  expect(state.imports[0].p_rows).toHaveLength(2)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})
test('dashboard and released drill do not create or submit official attempts', async ({
  page,
}, testInfo) => {
  const state = await fixture(page)
  await page.goto('/dashboard')
  await expect(
    page.getByRole('heading', { name: 'Độ chính xác theo chủ đề' }),
  ).toBeVisible()
  await expect(
    page.getByText('Chưa đủ dữ liệu · 4 câu', { exact: false }),
  ).toBeVisible()
  await page.goto('/review')
  await expect(page.getByText('JavaScript chỉ chạy ở server?')).toBeVisible()
  await page.getByLabel('Sai', { exact: true }).check()
  await page.getByRole('button', { name: 'Kiểm tra luyện tập' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Đúng · Phản hồi luyện tập' }),
  ).toBeVisible()
  await page.getByText('Đáp án đã được công bố và lời giải').click()
  await expect(page.getByText('Lời giải đã công bố')).toBeVisible()
  expect(state.calls).not.toContain('start_attempt')
  expect(state.calls).not.toContain('submit_attempt')
  await page.screenshot({
    path: testInfo.outputPath('drill.png'),
    fullPage: true,
  })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})
test('favorite, review text safety, report and opt-in leaderboard display', async ({
  page,
}) => {
  const state = await fixture(page)
  await page.goto(`/quiz/${quiz}`)
  await page.getByRole('button', { name: 'Yêu thích', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Bỏ yêu thích' })).toBeVisible()
  await page.getByRole('radio', { name: '4 sao' }).check()
  await page
    .getByLabel('Nhận xét')
    .fill('<img src=x onerror="window.injected=true">')
  await page.getByRole('button', { name: 'Lưu đánh giá' }).click()
  await expect(
    page.getByText('<img src=x onerror="window.injected=true">', {
      exact: true,
    }),
  ).toBeVisible()
  expect(await page.evaluate(() => window.injected)).toBeUndefined()
  expect(state.review.rating).toBe(4)
  await page.getByRole('button', { name: 'Xóa đánh giá' }).click()
  await page.getByRole('button', { name: 'Hủy', exact: true }).click()
  expect(state.review.rating).toBe(4)
  await page.getByRole('button', { name: 'Xóa đánh giá' }).click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect(page.getByText('Chưa có đánh giá.')).toBeVisible()
  expect(state.review).toBeNull()
  await page.getByText('Báo cáo nội dung', { exact: true }).first().click()
  await page.getByLabel('Chi tiết').first().fill('Please check')
  await page.getByRole('button', { name: 'Gửi báo cáo' }).first().click()
  await expect.poll(() => state.reports.length).toBe(1)
  await page.getByRole('link', { name: 'Bảng xếp hạng', exact: true }).click()
  await expect(
    page.getByRole('cell', { name: 'Learner fixture', exact: true }),
  ).toBeVisible()
  await page.goto('/reports')
  await expect(page.getByText('Please check')).toBeVisible()
  expect(state.favorite).toBe(true)
})

test('history filters reach the RPC and creator export contains aggregates only', async ({
  page,
}, testInfo) => {
  const state = await fixture(page)
  await page.goto('/history')
  await page
    .getByRole('combobox', { name: 'Trạng thái', exact: true })
    .selectOption('submitted')
  await page
    .getByRole('combobox', { name: 'Môn học', exact: true })
    .selectOption(subject)
  await page.getByLabel('Từ ngày (GMT+7)').fill('2026-12-01')
  await page.getByLabel('Đến ngày (GMT+7, gồm cả ngày)').fill('2026-12-11')
  await expect
    .poll(() => state.history.at(-1)?.p_to)
    .toBe('2026-12-11T17:00:00.000Z')
  expect(state.history.at(-1)).toMatchObject({
    p_status: 'submitted',
    p_subject_id: subject,
    p_offset: 0,
    p_from: '2026-11-30T17:00:00.000Z',
  })
  await page.goto(`/creator/quizzes/${quiz}/results`)
  await expect(
    page.getByRole('heading', { name: 'Theo version' }),
  ).toBeVisible()
  const event = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất thống kê .xlsx' }).click()
  const download = await event,
    path = testInfo.outputPath('summary.xlsx')
  await download.saveAs(path)
  const book = new ExcelJS.Workbook()
  await book.xlsx.readFile(path)
  expect(book.worksheets[0].getRow(1).values.slice(1)).toEqual([
    'Version',
    'Tên đề',
    'Tổng lượt',
    'Hoàn thành',
    'Điểm trung bình',
  ])
  expect(book.worksheets[0].getRow(2).values.slice(1)).toEqual([
    1,
    'Quiz fixture',
    2,
    1,
    7,
  ])
})

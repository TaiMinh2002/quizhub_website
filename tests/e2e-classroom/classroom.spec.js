// UI protocol fixtures only. SQL and live JWT suites verify authorization separately.
import { test, expect } from '@playwright/test'
import ExcelJS from 'exceljs'
const ids = {
  teacher: '50000000-0000-4000-8000-000000000001',
  learner: '50000000-0000-4000-8000-000000000002',
  other: '50000000-0000-4000-8000-000000000003',
  class: '50000000-0000-4000-8000-000000000004',
  assignment: '50000000-0000-4000-8000-000000000005',
  quiz: '50000000-0000-4000-8000-000000000006',
  version: '50000000-0000-4000-8000-000000000007',
  attempt: '50000000-0000-4000-8000-000000000008',
}
async function fixture(page, teacher = true) {
  const state = {
    calls: [],
    memberStatus: 'active',
    cancelled: false,
    created: false,
    assigned: false,
    added: false,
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
    teacher ? ids.teacher : ids.learner,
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
    state.calls.push({ name, p })
    let data
    const roster = [
      {
        user_id: ids.learner,
        display_name: 'Mai',
        status: state.memberStatus,
        account_status: 'active',
      },
      {
        user_id: ids.other,
        display_name: 'Lan',
        status: 'active',
        account_status: 'active',
      },
    ]
    const detail = {
      id: ids.class,
      name: 'Lớp JavaScript',
      description: 'Nội dung tự biên soạn',
      status: 'active',
      revision: 1,
      is_teacher: teacher,
      roster: teacher ? roster : [],
    }
    if (name === 'get_my_profile')
      data = {
        id: teacher ? ids.teacher : ids.learner,
        display_name: teacher ? 'Teacher fixture' : 'Mai',
        role: teacher ? 'teacher' : 'member',
        status: 'active',
      }
    else if (name === 'list_my_classes')
      data =
        state.created || !teacher
          ? [{ ...detail, teacher_name: 'Teacher fixture' }]
          : []
    else if (name === 'create_class') {
      state.created = true
      data = ids.class
    } else if (name === 'join_class') data = { ok: true, class_id: ids.class }
    else if (name === 'get_class_detail') data = detail
    else if (name === 'rotate_class_code')
      data = 'ABCDEFGHIJKLMNOPABCDEFGHIJKLMNOP'
    else if (name === 'set_class_member_status') {
      state.memberStatus = p.p_status
      data = null
    } else if (name === 'list_my_quizzes')
      data = [
        { id: ids.quiz, title: 'Quiz đã xuất bản', lifecycle: 'published' },
      ]
    else if (name === 'get_creator_analytics')
      data = {
        versions: [
          { version_id: ids.version, version_no: 1, title: 'Quiz đã xuất bản' },
        ],
      }
    else if (name === 'create_assignment') {
      state.assigned = true
      data = ids.assignment
    } else if (name === 'list_class_assignments')
      data =
        state.assigned || !teacher
          ? [
              {
                id: ids.assignment,
                title: 'Bài tuần 1',
                quiz_title: 'Quiz đã xuất bản',
                version_no: 1,
                status: state.cancelled ? 'cancelled' : 'active',
                closes_at: '2026-12-12T00:00:00Z',
              },
            ]
          : []
    else if (name === 'get_assignment_detail')
      data = {
        id: ids.quiz,
        version_id: ids.version,
        version_no: 1,
        title: 'Quiz đã xuất bản',
        assignment_title: 'Bài tuần 1',
        class_id: ids.class,
        class_name: 'Lớp JavaScript',
        assignment_id: ids.assignment,
        assignment_status: state.cancelled ? 'cancelled' : 'active',
        assignment_closes_at: '2026-12-12T00:00:00Z',
        closes_at: null,
        is_teacher: teacher,
        question_count: 4,
        duration_seconds: 600,
        review_policy: 'after_close',
        remaining_attempts: 2,
        attempt_available: !teacher && !state.cancelled,
        resumable_attempt_id: null,
      }
    else if (name === 'add_assignment_members') {
      state.added = true
      data = null
    } else if (name === 'cancel_assignment') {
      state.cancelled = true
      data = null
    } else if (name === 'get_assignment_results')
      data = {
        assignment_id: ids.assignment,
        title: 'Bài tuần 1',
        assigned_count: 2,
        completed_count: 1,
        not_started_count: 1,
        in_progress_count: 0,
        average_score: 0,
        completion_rate: 50,
        passing_rate: 0,
        pending_finalization: 0,
        distribution: [1, 0, 0, 0, 0],
        filtered_count: p.p_status === 'not_started' ? 1 : 2,
        items: [
          {
            user_id: ids.learner,
            display_name: 'Mai',
            membership_active: true,
            status: 'not_started',
            attempt_count: 0,
            best_score: null,
            duration_seconds: null,
            finished_at: null,
          },
          {
            user_id: ids.other,
            display_name: 'Lan',
            membership_active: true,
            status: 'completed',
            attempt_count: 1,
            best_score: 0,
            duration_seconds: 20,
            finished_at: '2026-12-11T00:00:00Z',
          },
        ].filter((r) => !p.p_status || r.status === p.p_status),
      }
    else if (name === 'get_assignment_attempts') data = { total: 0, items: [] }
    else if (name === 'get_leaderboard')
      data = { available: false, reason: 'LEADERBOARD_NOT_RELEASED', items: [] }
    else if (name === 'start_attempt')
      data = {
        attempt_id: ids.attempt,
        status: 'in_progress',
        assignment_id: ids.assignment,
      }
    else if (name === 'get_attempt')
      data = {
        attempt_id: ids.attempt,
        quiz_id: ids.quiz,
        title: 'Bài lớp đang mở',
        version_no: 1,
        revision: 1,
        status: 'in_progress',
        deadline_at: new Date(Date.now() + 600000).toISOString(),
        server_now: new Date().toISOString(),
        started_at: new Date().toISOString(),
        assignment_id: ids.assignment,
        class_id: ids.class,
        items: [
          {
            id: ids.version,
            type: 'true_false',
            content: { blocks: [{ kind: 'text', text: 'Câu hỏi assignment' }] },
            options: [],
            points: 1,
            response: null,
            flagged: false,
          },
        ],
        groups: [],
      }
    else throw new Error(`Unexpected classroom fixture ${name}`)
    return route.fulfill({
      status: 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(data),
    })
  })
  return state
}
test('teacher creates class, shares code, manages roster, pins assignment and exports gradebook', async ({
  page,
}, testInfo) => {
  const state = await fixture(page)
  await page.goto('/classes')
  await page.getByText('Tạo lớp mới', { exact: true }).click()
  await page.getByLabel('Tên lớp', { exact: true }).fill('Lớp JavaScript')
  await page.getByRole('button', { name: 'Tạo lớp', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Lớp JavaScript', exact: true }),
  ).toBeVisible()
  await page.getByText('Mã tham gia lớp', { exact: true }).click()
  await page.getByRole('button', { name: 'Tạo / đổi mã lớp' }).click()
  await expect(page.getByLabel('Mã lớp mới')).toHaveValue(
    'ABCDEFGHIJKLMNOPABCDEFGHIJKLMNOP',
  )
  await page.getByRole('button', { name: 'Loại khỏi lớp' }).first().click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Khôi phục thành viên' }),
  ).toBeVisible()
  expect(state.memberStatus).toBe('removed')
  await page.getByRole('button', { name: 'Khôi phục thành viên' }).click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await page.getByText('Giao bài mới', { exact: true }).click()
  await page
    .getByRole('combobox', { name: 'Đề của tôi', exact: true })
    .selectOption(ids.quiz)
  await page
    .getByRole('combobox', { name: 'Version được pin', exact: true })
    .selectOption(ids.version)
  await page.getByLabel('Tên bài được giao').fill('Bài tuần 1')
  await page.getByLabel('Đóng lúc (giờ thiết bị)').fill('2026-12-12T07:00')
  await page.getByRole('button', { name: 'Xác nhận giao bài' }).click()
  await page.getByRole('link', { name: 'Bài tuần 1', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Bài tuần 1', exact: true }),
  ).toBeVisible()
  await page.getByText('Thêm người nhận', { exact: true }).click()
  await page.getByRole('checkbox', { name: 'Lan', exact: true }).check()
  await page.getByRole('button', { name: 'Thêm người đã chọn' }).click()
  await expect.poll(() => state.added).toBe(true)
  await page.getByRole('link', { name: 'Bảng điểm và xuất Excel' }).click()
  await expect(
    page.getByRole('heading', { name: 'Bảng điểm lớp' }),
  ).toBeVisible()
  await expect(
    page.getByRole('cell', { name: 'Chưa làm', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('cell', { name: '0', exact: true }).count(),
  ).resolves.toBeGreaterThan(0)
  const event = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất bảng điểm .xlsx' }).click()
  const download = await event,
    path = testInfo.outputPath('gradebook.xlsx')
  await download.saveAs(path)
  const book = new ExcelJS.Workbook()
  await book.xlsx.readFile(path)
  expect(book.worksheets[0].getCell('E2').value).toBe('')
  expect(book.worksheets[0].getCell('E3').value).toBe(0)
  expect(book.worksheets[0].getCell('A2').value).toBe('Mai')
  expect(JSON.stringify(book.worksheets[0].getSheetValues())).not.toContain(
    ids.learner,
  )
  await page
    .getByRole('combobox', { name: 'Lọc trạng thái', exact: true })
    .selectOption('not_started')
  await expect(page.getByText('1 người phù hợp', { exact: true })).toBeVisible()
  await expect
    .poll(() =>
      page
        .locator('.recharts-bar-rectangle')
        .first()
        .evaluate((el) => el.getBoundingClientRect().height),
    )
    .toBeGreaterThan(0)
  await page.screenshot({
    path: testInfo.outputPath('gradebook.png'),
    fullPage: true,
  })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  expect(
    state.calls.find((c) => c.name === 'create_assignment').p,
  ).toMatchObject({
    p_class_id: ids.class,
    p_version_id: ids.version,
    p_member_ids: null,
  })
})
test('learner joins and starts only the assigned context, with no class roster/results', async ({
  page,
}) => {
  const state = await fixture(page, false)
  await page.goto('/classes')
  await expect(page.getByText('Tạo lớp mới', { exact: true })).toHaveCount(0)
  await page.getByLabel('Mã lớp', { exact: true }).fill('CODE')
  await page.getByRole('button', { name: 'Tham gia lớp', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Lớp JavaScript', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('Thành viên (2/50)', { exact: true }),
  ).toHaveCount(0)
  await page.getByRole('link', { name: 'Bài tuần 1', exact: true }).click()
  await expect(page.getByText('Chưa đến giờ công bố xếp hạng.')).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Bảng điểm và xuất Excel' }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Bắt đầu bài được giao' }).click()
  await expect(page).toHaveURL(new RegExp(`/attempt/${ids.attempt}$`))
  await expect(
    page.getByText('Câu hỏi assignment', { exact: true }),
  ).toBeVisible()
  const request = state.calls.find((c) => c.name === 'start_attempt')
  expect(request.p).toMatchObject({
    p_assignment_id: ids.assignment,
    p_quiz_id: ids.quiz,
  })
  expect(request.p.p_client_request_id).toBeTruthy()
  expect(state.calls.some((c) => c.name === 'get_assignment_results')).toBe(
    false,
  )
})

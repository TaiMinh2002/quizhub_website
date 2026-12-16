// UI protocol fixtures only. SQL and live JWT suites verify authorization separately.
import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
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
      ...state.classInfo,
    }
    if (name === 'get_my_profile')
      data = {
        id: teacher ? ids.teacher : ids.learner,
        display_name: teacher ? 'Teacher fixture' : 'Mai',
        role: teacher ? 'teacher' : 'member',
        status: 'active',
      }
    else if (name === 'list_student_notifications') {
      const items = state.notifications ?? []
      data = {
        unread_count: items.filter((n) => !n.read_at).length,
        total: items.length,
        items: items.slice(p.p_offset, p.p_offset + p.p_limit),
      }
    } else if (name === 'read_student_notification') {
      const notice = state.notifications.find(
        (n) => n.id === p.p_notification_id,
      )
      notice.read_at = '2026-12-12T00:00:00Z'
      data = true
    } else if (name === 'list_my_classes')
      data =
        state.created || !teacher
          ? [{ ...detail, teacher_name: 'Teacher fixture' }]
          : []
    else if (name === 'create_class') {
      state.created = true
      data = ids.class
    } else if (name === 'join_class') data = { ok: true, class_id: ids.class }
    else if (name === 'get_class_detail') data = detail
    else if (name === 'archive_class') {
      state.classInfo = { status: 'archived' }
      data = null
    } else if (name === 'rotate_class_code')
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
    } else if (name === 'list_class_assignments' && state.assignments)
      data = state.assignments.slice(p.p_offset, p.p_offset + p.p_limit)
    else if (name === 'list_class_assignments')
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
        ...state.assignment,
      }
    else if (name === 'add_assignment_members') {
      state.added = true
      data = null
    } else if (name === 'cancel_assignment') {
      state.cancelled = true
      data = null
    } else if (name === 'get_assignment_results') {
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
        ],
        ...state.grades,
      }
      const visible = data.items.filter(
        (row) =>
          (p.p_include_removed || row.membership_active) &&
          (!p.p_status || p.p_status === row.status) &&
          row.display_name.toLowerCase().includes(p.p_search.toLowerCase()),
      )
      data.filtered_count = visible.length
      data.items = visible.slice(p.p_offset, p.p_offset + p.p_limit)
    } else if (name === 'get_assignment_submission') {
      data = {
        student_name: 'Mai',
        assignment_title: 'Bài tuần 1',
        version_no: 1,
        submitted_at: '2026-12-11T00:00:00Z',
        review_policy: 'immediate',
        feedback: state.feedback ?? {
          revision: 0,
          general_comment: '',
          item_comments: {},
        },
        score_10: 5,
        raw_score: 1,
        max_score: 2,
        groups: [],
        items: [
          {
            id: '1',
            type: 'fill_blank',
            content: { blocks: [{ kind: 'text', text: 'Tính 3 + 4.' }] },
            response: { text: '7' },
            is_correct: true,
            earned_points: 1,
            points: 1,
          },
          {
            id: '2',
            type: 'true_false',
            content: { blocks: [{ kind: 'text', text: 'Tám là số lẻ.' }] },
            response: { value: true },
            is_correct: false,
            earned_points: 0,
            points: 1,
          },
        ],
      }
    } else if (name === 'save_assignment_feedback') {
      state.feedback = {
        revision: p.p_expected_revision + 1,
        general_comment: p.p_general_comment,
        item_comments: p.p_item_comments,
      }
      data = state.feedback.revision
    } else if (name === 'get_assignment_attempts') {
      const items = state.history?.items ?? []
      data = {
        total: items.length,
        items: items.slice(p.p_offset, p.p_offset + p.p_limit),
      }
    } else if (name === 'get_leaderboard')
      data = state.board ?? {
        available: false,
        reason: 'LEADERBOARD_NOT_RELEASED',
        items: [],
      }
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
    .getByRole('combobox', { name: 'Phiên bản đề thi', exact: true })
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

test('assignment leaderboard requests only class results and has no public preview query', async ({
  page,
}) => {
  const state = await fixture(page, false)
  state.board = {
    available: true,
    version_no: 1,
    items: [
      {
        rank: 1,
        display_name: 'An',
        score_10: 9,
        duration_seconds: 125,
        finished_at: '2026-12-11T00:00:00Z',
      },
    ],
  }
  await page.goto(`/classes/${ids.class}/assignments/${ids.assignment}`)
  const board = page.getByRole('region', { name: 'Thứ hạng trong lớp' })
  await expect(
    board.getByRole('cell', { name: 'An', exact: true }),
  ).toBeVisible()
  await expect(board.getByText('02:05')).toBeVisible()
  expect(
    state.calls.filter((c) => c.name === 'get_leaderboard').map((c) => c.p),
  ).toEqual([
    {
      p_quiz_id: ids.quiz,
      p_assignment_id: ids.assignment,
      p_limit: 25,
      p_offset: 0,
    },
  ])
  expect(state.calls.some((c) => c.name === 'get_quiz_detail')).toBe(false)
})

async function checkRoom(page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  const scan = await new AxeBuilder({ page })
    .include('.room-page')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(scan.violations).toEqual([])
}

test('learner searches the full assignment list, sorts and resets an empty search', async ({
  page,
}) => {
  const state = await fixture(page, false)
  state.assignments = Array.from({ length: 51 }, (_, i) => ({
    id: String(i),
    title: 'Tuần học ' + (i + 1),
    quiz_title: i === 50 ? 'Đại số nâng cao' : 'Đại số',
    version_no: 1,
    status: 'active',
    closes_at: new Date(Date.UTC(2027, 1, 25, 20, 59 - i)).toISOString(),
  }))
  await page.goto('/classes/' + ids.class)
  await expect(page.getByText('51 bài được giao')).toBeVisible()
  await expect(page.locator('.homework-card')).toHaveCount(12)
  await page.getByRole('button', { name: 'Trang sau' }).click()
  await expect(page.locator('.homework-card').first()).toContainText(
    'Tuần học 13',
  )
  await page.getByLabel('Sắp xếp bài tập').selectOption('deadline')
  await expect(page.locator('.homework-card').first()).toContainText(
    'Tuần học 51',
  )
  const search = page.getByRole('searchbox', { name: 'Tìm bài tập' })
  await search.fill('NÂNG CAO')
  await expect(page.locator('.homework-card')).toHaveCount(1)
  await search.fill('không trùng')
  await page.getByRole('button', { name: 'Xóa tìm kiếm' }).click()
  await expect(page.getByText('Giao bài mới')).toHaveCount(0)
  await expect(page.locator('#class-roster')).toHaveCount(0)
  await checkRoom(page)
})

test('teacher class distinguishes missing scores and zero, filters members and hides controls on archive', async ({
  page,
}) => {
  const state = await fixture(page)
  state.assignments = [null, 0].map((average_score, i) => ({
    id: String(i),
    title: 'Bài ' + i,
    quiz_title: 'Đề kiểm tra',
    version_no: 3,
    status: 'active',
    closes_at: '2027-01-01T00:00:00Z',
    summary: { assigned_count: 2, completed_count: i, average_score },
  }))
  await page.goto('/classes/' + ids.class)
  await expect(page.locator('.homework-grades').first()).toContainText(
    'Điểm trung bình —',
  )
  await expect(page.locator('.homework-grades').last()).toContainText(
    'Điểm trung bình 0',
  )
  await page.getByRole('searchbox', { name: 'Tìm thành viên' }).fill('MAI')
  await expect(page.locator('.room-person')).toHaveCount(1)
  expect(state.calls.some((c) => c.name === 'list_my_quizzes')).toBe(false)
  await page.getByRole('button', { name: 'Sửa thông tin lớp' }).click()
  await checkRoom(page)
  await page.getByRole('button', { name: 'Lưu trữ lớp' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Hủy' }).click()
  expect(state.calls.some((c) => c.name === 'archive_class')).toBe(false)
  await page.getByRole('button', { name: 'Lưu trữ lớp' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận' })
    .click()
  await expect(page.getByText('Đã lưu trữ', { exact: true })).toBeVisible()
  await expect(page.getByText('Giao bài mới')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Loại khỏi lớp' })).toHaveCount(
    0,
  )
})

test('blocked learner can check remaining attempts and resume an existing attempt without starting again', async ({
  page,
}) => {
  const state = await fixture(page, false)
  state.assignment = {
    attempt_available: false,
    remaining_attempts: 0,
    start_error: 'ATTEMPT_LIMIT_REACHED',
    closes_at: '2027-01-05T00:00:00Z',
  }
  state.history = {
    total: 1,
    items: [
      {
        attempt_id: ids.other,
        started_at: '2026-12-10T01:00:00Z',
        score_10: 0,
        status: 'submitted',
      },
    ],
  }
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto('/classes/' + ids.class + '/assignments/' + ids.assignment)
  await expect(page.getByText('0/10', { exact: true })).toBeVisible()
  await expect(page.getByText('Đã hết lượt làm.')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Bắt đầu bài được giao' }),
  ).toBeDisabled()
  await expect(page.getByRole('link', { name: 'Xem kết quả' })).toHaveAttribute(
    'href',
    '/attempt/' + ids.other + '/result',
  )
  await expect(page.getByText('10 phút')).toBeVisible()
  await checkRoom(page)
  state.assignment = {
    attempt_available: true,
    remaining_attempts: 0,
    resumable_attempt_id: ids.attempt,
    assignment_status: 'cancelled',
  }
  await page
    .locator('.room-toolbar')
    .getByRole('button', { name: 'Làm mới' })
    .click()
  await page.getByRole('button', { name: 'Tiếp tục bài được giao' }).click()
  await expect(page).toHaveURL(new RegExp('/attempt/' + ids.attempt + '$'))
  expect(state.calls.some((c) => c.name === 'start_attempt')).toBe(false)
})

const gradeUrl = `/classes/${ids.class}/assignments/${ids.assignment}/results`

test('teacher views attempts inline, applies roster filters and exports only matching students', async ({
  page,
}, info) => {
  const state = await fixture(page)
  state.grades = {
    assigned_count: 1,
    completion_rate: 100,
    not_started_count: 0,
    items: [true, false].map((active, i) => ({
      user_id: active ? ids.learner : ids.other,
      display_name: active ? 'Mai' : 'Nguyễn Lan',
      membership_active: active,
      status: 'completed',
      attempt_count: active ? 25 : 1,
      best_score: i,
      duration_seconds: 3661,
      finished_at: '2026-12-11T01:03:00Z',
    })),
  }
  state.history = {
    items: Array.from({ length: 25 }, (_, i) => ({
      attempt_id: String(i),
      started_at: '2026-12-11T00:01:00Z',
      status: i ? 'submitted' : 'expired',
      duration_seconds: 3661,
      score_10: 0,
    })),
  }
  await page.goto(gradeUrl)
  await expect(page.getByText('1 người phù hợp')).toBeVisible()
  await page.getByRole('button', { name: /Xem lượt của Mai/ }).click()
  const attempts = page.locator('.grade-attempts')
  await expect(attempts.getByText('Hết giờ')).toBeVisible()
  await expect(attempts.locator('li')).toHaveCount(24)
  await attempts.getByRole('button', { name: 'Trang sau' }).click()
  await expect(attempts.locator('li')).toHaveCount(1)
  await expect(attempts).toContainText('01:01:01')
  await expect(attempts).toContainText('0/10')
  expect(
    state.calls.filter((c) => c.name === 'get_assignment_attempts').at(-1).p,
  ).toMatchObject({
    p_offset: 24,
    p_user_id: ids.learner,
    p_assignment_id: ids.assignment,
  })
  await checkRoom(page)
  const download = page.getByRole('button', { name: 'Xuất bảng điểm .xlsx' })
  await page.getByRole('checkbox', { name: /Hiện cả người/ }).check()
  await expect(page.locator('.grade-attempts')).toHaveCount(0)
  await expect(page.getByText('Đã thu hồi', { exact: true })).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Tìm tên người học' })
  await search.fill('Lan')
  await expect(download).toBeDisabled()
  await search.press('Enter')
  await expect(page.locator('.grade-row')).toHaveCount(1)
  await expect(page.locator('.grade-row')).toContainText('Nguyễn Lan')
  const event = page.waitForEvent('download')
  await download.click()
  const file = info.outputPath('filtered.xlsx')
  await (await event).saveAs(file)
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(file)
  expect(workbook.worksheets[0].rowCount).toBe(2)
  expect(workbook.worksheets[0].getCell('A2').value).toBe('Nguyễn Lan')
  expect(
    state.calls.filter((c) => c.name === 'get_assignment_results').at(-1).p,
  ).toMatchObject({ p_limit: 50, p_search: 'Lan', p_include_removed: true })
  await page.getByRole('button', { name: 'Đặt lại bộ lọc' }).click()
  await expect(page.getByText('Đã thu hồi', { exact: true })).toHaveCount(0)
  await expect(search).toHaveValue('')
})

test('empty, pending and paginated gradebooks keep summaries and export availability accurate', async ({
  page,
}) => {
  const state = await fixture(page)
  state.grades = {
    assigned_count: 0,
    completed_count: 0,
    not_started_count: 0,
    items: [],
    completion_rate: null,
    passing_rate: null,
    average_score: null,
    distribution: [0, 0, 0, 0, 0],
  }
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto(gradeUrl)
  await expect(page.getByText('Chưa có người nhận còn hiệu lực')).toBeVisible()
  await expect(page.locator('.grade-ring strong')).toHaveText('—')
  const download = page.getByRole('button', { name: 'Xuất bảng điểm .xlsx' })
  await expect(download).toBeDisabled()
  await checkRoom(page)
  state.grades = {
    ...state.grades,
    pending_finalization: 3,
    pending_count: 1,
    assigned_count: 25,
    not_started_count: 24,
    completion_rate: 0,
    items: Array.from({ length: 25 }, (_, i) => ({
      user_id: String(i),
      display_name: 'Học viên ' + (i + 1),
      membership_active: true,
      status: i ? 'not_started' : 'pending_finalization',
      attempt_count: i ? 0 : 1,
      best_score: null,
      duration_seconds: null,
      finished_at: null,
    })),
  }
  await page.getByRole('button', { name: 'Làm mới' }).click()
  await expect(page.getByText(/Còn 3 lượt chờ chốt/)).toBeVisible()
  await expect(download).toBeDisabled()
  state.grades.pending_finalization = 0
  state.grades.pending_count = 0
  state.grades.not_started_count = 25
  state.grades.items[0] = {
    ...state.grades.items[0],
    status: 'not_started',
    attempt_count: 0,
  }
  await page.getByRole('button', { name: 'Chốt tiếp và tải lại' }).click()
  await expect(download).toBeEnabled()
  await page.getByRole('button', { name: 'Trang sau' }).click()
  await expect(page.locator('.grade-row')).toHaveCount(1)
  await expect(page.locator('.grade-row')).toContainText('Học viên 25')
  await expect(page.getByRole('button', { name: 'Trang sau' })).toBeDisabled()
  await page.getByLabel('Lọc trạng thái').selectOption('completed')
  await expect(
    page.getByText('Chưa có người học phù hợp bộ lọc.'),
  ).toBeVisible()
  await expect(page.getByText('25 người nhận')).toBeVisible()
  await expect(download).toBeDisabled()
})

test('gradebook never requests class results for a learner or a mismatched class', async ({
  page,
}) => {
  const state = await fixture(page, false)
  await page.goto(gradeUrl)
  await expect(page.getByRole('alert')).toContainText('không có quyền')
  state.assignment = { is_teacher: true, class_id: ids.other }
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('không có quyền')
  expect(state.calls.some((c) => c.name === 'get_assignment_results')).toBe(
    false,
  )
})

test('student name opens their submitted answers and stored item grades', async ({
  page,
}) => {
  const state = await fixture(page)
  state.grades = {
    items: [
      {
        user_id: ids.learner,
        display_name: 'Mai',
        membership_active: true,
        status: 'completed',
        attempt_count: 1,
        best_score: 5,
        duration_seconds: 20,
        finished_at: '2026-12-11T00:00:00Z',
        attempts: [{ attempt_id: ids.attempt, status: 'submitted' }],
      },
    ],
  }
  await page.goto(gradeUrl)
  await page.getByRole('link', { name: 'Mai', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Bài nộp của Mai', exact: true }),
  ).toBeVisible()
  const rows = page.locator('.review-card')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('1/1 điểm')
  await expect(rows.first().getByText('7', { exact: true })).toBeVisible()
  await expect(rows.last()).toContainText('0/1 điểm')
  await expect(rows.last().getByText('Sai', { exact: true })).toBeVisible()
  expect(
    state.calls.find((call) => call.name === 'get_assignment_submission').p,
  ).toEqual({
    p_class_id: ids.class,
    p_assignment_id: ids.assignment,
    p_attempt_id: ids.attempt,
  })
  await page.getByLabel('Nhận xét chung cho bài nộp').fill('Có tiến bộ.')
  await page.getByLabel('Nhận xét câu 2').fill('Hãy kiểm tra điều kiện.')
  await page.getByRole('button', { name: 'Lưu nhận xét', exact: true }).click()
  await expect(
    page.getByText('Đã lưu nhận xét.', { exact: true }),
  ).toBeVisible()
  expect(state.feedback).toEqual({
    revision: 1,
    general_comment: 'Có tiến bộ.',
    item_comments: { 2: 'Hãy kiểm tra điều kiện.' },
  })
  await page.reload()
  await expect(page.getByLabel('Nhận xét câu 2')).toHaveValue(
    'Hãy kiểm tra điều kiện.',
  )
  await page.getByRole('link', { name: 'Về bảng điểm', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Bảng điểm lớp' }),
  ).toBeVisible()
})

test('student opens the assigned lesson from an unread notification', async ({
  page,
}) => {
  const state = await fixture(page, false)
  state.notifications = [
    {
      id: ids.learner,
      class_id: ids.class,
      assignment_id: ids.assignment,
      attempt_id: null,
      assignment_title: 'Bài tuần 1',
      class_name: 'Lớp JavaScript',
      revision: 1,
      available_at: '2026-12-11T00:00:00Z',
      read_at: null,
    },
  ]
  await page.goto('/classes')
  await page.getByRole('link', { name: 'Thông báo, 1 chưa đọc' }).click()
  await page.getByRole('link', { name: /Bài mới được giao/ }).click()
  await expect(page).toHaveURL(
    `/classes/${ids.class}/assignments/${ids.assignment}`,
  )
  await expect(
    page.getByRole('heading', { name: 'Bài tuần 1', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Thông báo', exact: true }),
  ).toBeVisible()
  expect(
    state.calls.find((call) => call.name === 'read_student_notification').p,
  ).toEqual({
    p_notification_id: ids.learner,
    p_revision: 1,
  })
})

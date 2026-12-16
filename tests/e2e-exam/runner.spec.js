// Browser protocol fixtures, not a substitute for the SQL and live Supabase tests.
import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
const ids = {
  user: '30000000-0000-4000-8000-000000000001',
  quiz: '30000000-0000-4000-8000-000000000002',
  attempt: '30000000-0000-4000-8000-000000000003',
}
const itemId = (n) =>
  `30000000-0000-4000-8000-${String(10 + n).padStart(12, '0')}`
const optionId = (n) =>
  `30000000-0000-4000-8000-${String(20 + n).padStart(12, '0')}`
async function fixture(page, policy = 'immediate', { guest = false } = {}) {
  const state = {
    revision: 1,
    status: 'in_progress',
    saves: 0,
    starts: 0,
    detail: {},
    groups: [],
    items: [
      {
        id: itemId(0),
        type: 'single_choice',
        content: { blocks: [{ kind: 'text', text: 'Chọn JavaScript.' }] },
        options: [
          { id: optionId(0), text: 'JavaScript' },
          { id: optionId(1), text: 'Java' },
        ],
        points: 2,
        response: null,
        flagged: false,
      },
      {
        id: itemId(1),
        type: 'multiple_choice',
        content: { blocks: [{ kind: 'text', text: 'Chọn hai số chẵn.' }] },
        options: [
          { id: optionId(2), text: '2' },
          { id: optionId(3), text: '4' },
          { id: optionId(4), text: '5' },
        ],
        points: 3,
        response: null,
        flagged: false,
      },
      {
        id: itemId(2),
        type: 'true_false',
        content: {
          blocks: [{ kind: 'text', text: 'JavaScript chỉ chạy trên server.' }],
        },
        options: [],
        points: 1,
        response: null,
        flagged: false,
      },
      {
        id: itemId(3),
        type: 'fill_blank',
        content: { blocks: [{ kind: 'text', text: 'Thủ đô Việt Nam là gì?' }] },
        options: [],
        points: 4,
        response: null,
        flagged: false,
      },
    ],
  }
  const keys = [
    { option_ids: [optionId(0)] },
    { option_ids: [optionId(2), optionId(3)] },
    { value: false },
    { accepted: ['Hà Nội'], case_sensitive: false },
  ]
  const deadline = new Date(Date.now() + 600000).toISOString()
  const summary = () => ({
    attempt_id: ids.attempt,
    quiz_id: ids.quiz,
    title: 'Bài kiểm tra đa môn',
    version_no: 1,
    status: state.status,
    revision: state.revision,
    started_at: new Date(Date.now() - 10000).toISOString(),
    deadline_at: state.untimed ? null : deadline,
    server_now: new Date().toISOString(),
    review_policy: policy,
    review_release_at:
      policy === 'after_close'
        ? new Date(Date.now() + 3600000).toISOString()
        : null,
    review_available: state.status !== 'in_progress' && policy === 'immediate',
    score_10: state.status === 'in_progress' ? null : 7,
    passed: state.status !== 'in_progress',
    duration_seconds: 10,
    ...state.context,
    ...(state.status !== 'in_progress' && policy === 'immediate'
      ? { correct_count: 3, wrong_count: 1, unanswered_count: 0 }
      : {}),
  })
  if (!guest)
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
            user: { id: user, aud: 'authenticated', role: 'authenticated' },
          }),
        ),
      ids,
    )
  await page.route('http://127.0.0.1:54329/**', async (route) => {
    const request = route.request(),
      headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
      }
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 200, headers, body: '' })
    const name = new URL(request.url()).pathname.split('/').at(-1),
      params = request.postDataJSON() || {}
    let data
    if (['categories', 'subjects', 'topics'].includes(name)) data = []
    else if (name === 'get_my_profile')
      data = {
        id: ids.user,
        display_name: 'Người học fixture',
        status: 'active',
        role: 'member',
      }
    else if (name === 'get_quiz_detail')
      data = {
        id: ids.quiz,
        title: 'Bài kiểm tra đa môn',
        description: 'Nội dung tự biên soạn',
        version_no: 1,
        subject_name: 'Tổng hợp',
        difficulty: 'easy',
        question_count: 4,
        duration_seconds: 600,
        max_attempts: 1,
        review_policy: policy,
        remaining_attempts: 1,
        attempt_available: true,
        author_name: 'Tác giả fixture',
        mode: 'exam',
        passing_score: 5,
        ...state.detail,
      }
    else if (name === 'start_attempt') {
      state.starts++
      data = summary()
    } else if (name === 'get_attempt')
      data =
        state.status === 'in_progress'
          ? { ...summary(), items: state.items, groups: state.groups }
          : summary()
    else if (name === 'save_attempt_answers' || name === 'submit_attempt') {
      if (state.status === 'in_progress') {
        if (params.p_expected_revision !== state.revision)
          return route.fulfill({
            status: 400,
            headers,
            contentType: 'application/json',
            body: JSON.stringify({
              message: 'REVISION_CONFLICT',
              code: 'P0001',
            }),
          })
        const changes = params.p_changes || params.p_final_changes || []
        for (const change of changes)
          Object.assign(
            state.items.find((item) => item.id === change.attempt_item_id),
            { response: change.response, flagged: change.flagged },
          )
        state.revision++
        state.saves++
        if (name === 'submit_attempt') state.status = 'submitted'
      }
      data =
        name === 'submit_attempt'
          ? summary()
          : {
              ok: true,
              status: state.status,
              revision: state.revision,
              server_now: new Date().toISOString(),
            }
    } else if (name === 'get_attempt_result')
      data = {
        ...summary(),
        ...(policy === 'immediate' && state.status !== 'in_progress'
          ? {
              items: state.items.map((item, index) => ({
                ...item,
                answer_key: keys[index],
                explanation: [{ kind: 'text', text: 'Lời giải được công bố' }],
                is_correct: index !== 1,
                earned_points: index === 1 ? 0 : item.points,
              })),
              groups: state.groups,
            }
          : {}),
      }
    else if (name === 'get_taxonomy')
      data = { categories: [], subjects: [], topics: [] }
    else if (name === 'get_my_quiz_engagement')
      data = { favorite: false, can_review: false, my_review: null }
    else if (name === 'list_quiz_reviews')
      data = { average_rating: null, rating_count: 0, items: [] }
    else if (name === 'list_my_attempts')
      data = { items: [summary()], pending_finalization: 0 }
    else if (name === 'log_attempt_event') data = { recorded: true }
    else if (name === 'list_student_notifications')
      data = { unread_count: 0, total: 0, items: [] }
    else throw new Error(`Unexpected exam fixture RPC ${name}`)
    return route.fulfill({
      status: 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(data),
    })
  })
  return state
}
async function pendingCount(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('quizhub-pending', 1)
        open.onsuccess = () => {
          const db = open.result
          if (!db.objectStoreNames.contains('pending')) {
            db.close()
            resolve(0)
            return
          }
          const tx = db.transaction('pending', 'readonly'),
            request = tx.objectStore('pending').getAll()
          request.onsuccess = () =>
            resolve(
              request.result.reduce(
                (count, row) => count + row.changes.length,
                0,
              ),
            )
          tx.oncomplete = () => db.close()
        }
      }),
  )
}
test('start, autosave, reload, offline reconnect, recover pending and submit to result/history', async ({
  page,
  context,
}, testInfo) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const state = await fixture(page)
  await page.goto(`/quiz/${ids.quiz}`)
  await page
    .getByRole('button', { name: 'Bắt đầu làm bài', exact: true })
    .click()
  await expect(page).toHaveURL(new RegExp(`/attempt/${ids.attempt}$`))
  if (page.viewportSize().width < 800) {
    await page
      .getByRole('button', { name: 'Danh sách câu', exact: true })
      .click()
    await expect(
      page.getByRole('dialog', { name: 'Danh sách câu', exact: true }),
    ).toBeVisible()
    await page
      .getByRole('button', { name: 'Đóng danh sách câu', exact: true })
      .click()
  }
  await page.getByRole('radio', { name: 'A. JavaScript', exact: true }).check()
  await expect(
    page.getByText('Đã lưu trên server', { exact: true }),
  ).toBeVisible()
  await expect
    .poll(() => state.items[0].response?.option_ids?.[0])
    .toBe(optionId(0))
  await page.reload()
  await expect(
    page.getByRole('radio', { name: 'A. JavaScript', exact: true }),
  ).toBeChecked()
  await page.getByRole('button', { name: 'Câu tiếp', exact: true }).click()
  await page.getByRole('checkbox', { name: 'A. 2', exact: true }).check()
  await page.getByRole('button', { name: 'Câu tiếp', exact: true }).click()
  await page.getByRole('radio', { name: 'Sai', exact: true }).check()
  await page.getByRole('button', { name: 'Câu tiếp', exact: true }).click()
  await expect(
    page.getByText('Đã lưu trên server', { exact: true }),
  ).toBeVisible()
  await context.setOffline(true)
  await page
    .getByRole('textbox', { name: 'Câu trả lời', exact: true })
    .fill('Hà Nội')
  await expect(
    page.getByText('Mất mạng — chưa đồng bộ', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Mất mạng', exact: true }),
  ).toBeDisabled()
  expect(state.items[3].response).toBeNull()
  await context.setOffline(false)
  await expect.poll(() => state.items[3].response?.text).toBe('Hà Nội')
  await expect(
    page.getByText('Đã lưu trên server', { exact: true }),
  ).toBeVisible()
  // Reload before debounce fires: IndexedDB must preserve the unsent edit and request a choice.
  await page
    .getByRole('textbox', { name: 'Câu trả lời', exact: true })
    .fill('  HÀ  NỘI ')
  await expect
    .poll(() => pendingCount(page), { intervals: [20, 50, 100] })
    .toBeGreaterThan(0)
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Khôi phục bản nháp?', exact: true }),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Giữ thay đổi trên máy', exact: true })
    .click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect.poll(() => state.items[3].response?.text).toBe('  HÀ  NỘI ')
  await expect(
    page.getByText('Đã lưu trên server', { exact: true }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: testInfo.outputPath('runner.png'),
    fullPage: true,
  })
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/attempt/${ids.attempt}/result$`))
  await expect(
    page.getByRole('heading', { name: 'Xem lại bài', exact: true }),
  ).toBeVisible()
  await expect(page.getByText('Đúng: 3', { exact: true })).toBeVisible()
  await expect(page.locator('.score-ring')).toBeInViewport()
  expect(await pendingCount(page)).toBe(0)
  await page.screenshot({
    animations: 'disabled',
    path: testInfo.outputPath('result.png'),
    fullPage: true,
  })
  await page.getByRole('button', { name: 'Sai: 1' }).click()
  await expect(page.locator('.review-card')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: /Câu 2/ })).toBeVisible()
  await expect(page.getByText('Đáp án còn thiếu')).toBeVisible()
  await page.getByText('Xem lời giải').click()
  await expect(page.getByText('Lời giải được công bố')).toBeVisible()
  await page.getByRole('button', { name: 'Bỏ trống: 0' }).click()
  await page.getByRole('button', { name: 'Xem tất cả câu hỏi' }).click()
  await expect(page.locator('.review-card')).toHaveCount(4)
  await page.getByRole('link', { name: 'Lịch sử làm bài', exact: true }).click()
  await expect(page.getByText('Điểm: 7.00/10', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})
test('score-only result hides item review and counts', async ({ page }) => {
  await fixture(page, 'score_only')
  await page.goto(`/attempt/${ids.attempt}`)
  await page.getByRole('radio', { name: 'A. JavaScript', exact: true }).check()
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click()
  await page.getByRole('button', { name: 'Xác nhận', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Chỉ hiển thị điểm tổng' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Xem lại bài', exact: true }),
  ).toHaveCount(0)
  await expect(
    page.getByText('Lời giải được công bố', { exact: true }),
  ).toHaveCount(0)
  await expect(page.getByText('Đúng: 3', { exact: true })).toHaveCount(0)
})

test('flag, jump to a blank question and cancel submission without losing work', async ({
  page,
  isMobile,
}) => {
  const state = await fixture(page)
  state.untimed = true
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto(`/attempt/${ids.attempt}`)
  await expect(page.getByRole('timer')).toContainText('Không giới hạn')
  await page.getByRole('radio', { name: 'A. JavaScript' }).check()
  await page.getByRole('button', { name: 'Đánh dấu xem lại' }).click()
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1')
  if (isMobile)
    await page.getByRole('button', { name: 'Danh sách câu' }).click()
  await expect(
    page.getByRole('button', { name: 'Câu 1, đã trả lời, đánh dấu' }),
  ).toHaveAttribute('aria-current', 'step')
  await page.getByRole('button', { name: 'Câu 4, chưa trả lời' }).click()
  await page.getByRole('button', { name: 'Câu còn trống' }).click()
  await expect(page.getByText('Chọn hai số chẵn.')).toBeVisible()
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nộp và chốt bài?' })
  await expect(dialog).toContainText('Chưa trả lời 3')
  await expect(dialog).toContainText('Đánh dấu 1')
  await dialog.getByRole('button', { name: 'Hủy' }).click()
  await page.getByRole('button', { name: 'Câu trước' }).click()
  await expect(page.getByRole('radio', { name: 'A. JavaScript' })).toBeChecked()
  await expect(
    page.getByRole('button', { name: 'Bỏ đánh dấu' }),
  ).toHaveAttribute('aria-pressed', 'true')
  expect(state.status).toBe('in_progress')
  await checkAccessibility(page)
})

test('filtered answers retain their shared passage and class context', async ({
  page,
}) => {
  const state = await fixture(page)
  state.status = 'submitted'
  state.context = { assignment_id: 'assignment', class_id: 'class-1' }
  state.groups = [
    {
      id: 'passage',
      title: 'Đọc đoạn văn',
      blocks: [{ kind: 'text', text: 'Nội dung chung cho hai câu.' }],
    },
  ]
  state.items[0].group_id = 'passage'
  state.items[1].group_id = 'passage'
  state.items[0].response = { option_ids: [optionId(0)] }
  state.items[1].response = { option_ids: [optionId(4)] }
  state.items[2].response = { value: false }
  state.items[3].response = { text: 'Hà Nội' }
  await page.goto(`/attempt/${ids.attempt}/result`)
  await expect(page.getByText('Nội dung chung cho hai câu.')).toHaveCount(1)
  await page.getByRole('button', { name: 'Sai: 1' }).click()
  await expect(page.getByText('Nội dung chung cho hai câu.')).toBeVisible()
  await expect(page.getByText('Bạn chọn sai')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Về lớp học' })).toHaveAttribute(
    'href',
    '/classes/class-1',
  )
  await checkAccessibility(page)
})

test('review scheduled for later stays private after refresh', async ({
  page,
}) => {
  const state = await fixture(page, 'after_close')
  state.status = 'submitted'
  await page.goto(`/attempt/${ids.attempt}/result`)
  await expect(page.getByText(/Lời giải chỉ mở sau/)).toBeVisible()
  const refresh = page.waitForResponse(
    (response) =>
      response.url().endsWith('/get_attempt_result') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Kiểm tra lại kết quả' }).click()
  await refresh
  await expect(page.getByRole('group', { name: 'Lọc câu hỏi' })).toHaveCount(0)
  await expect(page.locator('.review-card,.review-filters')).toHaveCount(0)
})

async function checkAccessibility(page) {
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(scan.violations).toEqual([])
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
}

test('quiz preview explains the rules and resumes without starting another attempt', async ({
  page,
}) => {
  const state = await fixture(page, 'after_close')
  state.detail = {
    duration_seconds: 630,
    closes_at: '2027-12-31T12:00:00Z',
    resumable_attempt_id: ids.attempt,
    remaining_attempts: null,
  }
  await page.goto(`/quiz/${ids.quiz}`)
  await expect(page.getByText('10 phút 30 giây')).toBeVisible()
  await expect(page.getByText('5/10')).toBeVisible()
  await expect(page.getByText(/sau khi đề đóng/)).toBeVisible()
  await expect(page.getByText('Chọn JavaScript.')).toHaveCount(0)
  await expect(page.getByText('Chưa có đánh giá.')).toBeVisible()
  await checkAccessibility(page)
  await page.getByRole('button', { name: 'Tiếp tục làm bài' }).click()
  await expect(page.getByRole('radio', { name: 'A. JavaScript' })).toBeVisible()
  expect(state.starts).toBe(0)
})

test('guest can read a practice quiz and return to it after login', async ({
  page,
}) => {
  const state = await fixture(page, 'score_only', { guest: true })
  state.detail = {
    mode: 'practice',
    duration_seconds: null,
    max_attempts: null,
    remaining_attempts: null,
    attempt_available: false,
    start_error: 'AUTH_REQUIRED',
    leaderboard_enabled: false,
  }
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto(`/quiz/${ids.quiz}`)
  await expect(page.getByText('Luyện tập', { exact: false })).toBeVisible()
  await expect(page.getByText(/Chỉ hiển thị điểm tổng/)).toBeVisible()
  await expect(page.getByText('Không giới hạn', { exact: true })).toHaveCount(2)
  await expect(page.getByRole('link', { name: 'Bảng xếp hạng' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Yêu thích' })).toHaveCount(0)
  await expect(page.getByText('Chưa có đánh giá.')).toBeVisible()
  await checkAccessibility(page)
  await page.getByRole('link', { name: 'Đăng nhập để làm bài' }).click()
  expect(new URL(page.url()).searchParams.get('returnTo')).toBe(
    '/quiz/' + ids.quiz,
  )
  expect(state.starts).toBe(0)
})

test('blocked quiz refreshes availability and gives access to history at zero attempts', async ({
  page,
}) => {
  const state = await fixture(page)
  state.detail = { attempt_available: false, start_error: 'QUIZ_NOT_OPEN' }
  await page.goto(`/quiz/${ids.quiz}`)
  await expect(page.getByRole('heading', { name: 'Đề chưa mở' })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Bắt đầu làm bài' }),
  ).toHaveCount(0)
  state.detail = {
    attempt_available: false,
    start_error: 'ATTEMPT_LIMIT_REACHED',
    remaining_attempts: 0,
  }
  await page.getByRole('button', { name: 'Kiểm tra lại' }).click()
  await expect(
    page.getByRole('heading', { name: 'Đã hết lượt làm' }),
  ).toBeVisible()
  await expect(page.locator('.quiz-start dd').last()).toHaveText('0')
  await expect(
    page.getByRole('link', { name: 'Lịch sử làm bài' }),
  ).toHaveAttribute('href', '/history')
  expect(state.starts).toBe(0)
})

test('listening audio and its photo are available before submission and during review', async ({
  page,
}) => {
  const state = await fixture(page)
  state.untimed = true
  state.detail = {
    mode: 'practice',
    duration_seconds: null,
    max_attempts: null,
  }
  state.items[0].group_id = itemId(5)
  const group = {
    id: itemId(5),
    title: 'Nghe đoạn hội thoại',
    audio_path: 'pilot/example.m4a',
    photo_path: 'pilot/example.jpg',
    blocks: [{ kind: 'text', text: 'Nghe và chọn đáp án.' }],
  }
  state.groups = [group]
  await page.route('**/storage/v1/object/public/quiz-listening/*/**', (route) =>
    route.fulfill({ contentType: 'audio/mp4', body: '' }),
  )
  await page.goto(`/attempt/${ids.attempt}`)
  await expect(page.locator('audio')).toHaveAttribute(
    'src',
    /pilot\/example\.m4a$/,
  )
  const photo = page.getByRole('img', { name: 'Ảnh dùng cho câu hỏi nghe' })
  await expect(photo).toHaveAttribute('src', /pilot\/example\.jpg$/)
  await expect(page.getByText('Bản chép lời')).toHaveCount(0)
  state.status = 'submitted'
  state.groups = [{ ...group, transcript: '[00:00] Đây là phần lời thoại.' }]
  await page.goto(`/attempt/${ids.attempt}/result`)
  await expect(photo).toHaveAttribute('src', /pilot\/example\.jpg$/)
  await expect(
    page.getByText('Đây là phần lời thoại.', { exact: false }),
  ).not.toBeVisible()
  await page.getByText('Bản chép lời', { exact: true }).click()
  await expect(
    page.getByText('Đây là phần lời thoại.', { exact: false }),
  ).toBeVisible()
})

test('speaking uses real MediaRecorder, retries upload and opens the sample after saving', async ({
  page,
}) => {
  const state = await fixture(page)
  state.detail = {
    title: 'IELTS Speaking thử nghiệm',
    mode: 'speaking_practice',
    duration_seconds: null,
    max_attempts: null,
  }
  const version = itemId(9)
  let stored = false
  let writes = 0
  await page.addInitScript(() => {
    // Use an oscillator as a test microphone. The page still uses MediaRecorder.
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext()
      const oscillator = context.createOscillator()
      const destination = context.createMediaStreamDestination()
      oscillator.connect(destination)
      oscillator.start()
      await context.resume()
      return destination.stream
    }
  })
  await page.route('**/rest/v1/rpc/get_speaking_practice', (route) =>
    route.fulfill({
      headers: {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
      },
      json:
        route.request().method() === 'OPTIONS'
          ? {}
          : {
              title: 'IELTS Speaking thử nghiệm',
              version_id: version,
              review_available: stored,
              tasks: [
                {
                  position: 1,
                  part: 1,
                  prep_seconds: 0,
                  response_seconds: 35,
                  prompt: 'What place do you visit often?',
                  prompt_audio: 'pilot/speaking-example.m4a',
                  recorded: stored,
                  ...(stored
                    ? {
                        sample_answer: 'I visit my local library.',
                        guidance: 'Thêm một lý do.',
                      }
                    : {}),
                },
              ],
            },
    }),
  )
  await page.route('**/storage/v1/object/quiz-speaking/**', (route) => {
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'POST,OPTIONS',
    }
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 200, headers })
    expect(new URL(route.request().url()).pathname).toBe(
      `/storage/v1/object/quiz-speaking/${ids.user}/${version}/1`,
    )
    expect(route.request().postDataBuffer().length).toBeGreaterThan(100)
    writes++
    stored = writes > 1
    return route.fulfill({
      status: stored ? 200 : 503,
      headers,
      json: stored ? { Key: 'saved' } : { message: 'Retry' },
    })
  })
  await page.route('**/storage/v1/object/public/quiz-listening/*/**', (route) =>
    route.fulfill({ contentType: 'audio/mp4', body: '' }),
  )
  await page.goto(`/quiz/${ids.quiz}`)
  await page.getByRole('button', { name: 'Bắt đầu luyện nói' }).click()
  await expect(page).toHaveURL(/\/speaking$/)
  const review = page.getByRole('button', { name: 'Mở hướng dẫn tự đánh giá' })
  await expect(review).toBeDisabled()
  await page.getByRole('button', { name: 'Ghi âm', exact: true }).click()
  await page.getByRole('button', { name: 'Dừng ghi âm' }).click()
  await expect(page.getByLabel('Nghe lại bản ghi của bạn')).toHaveAttribute(
    'src',
    /^blob:/,
  )
  await page.getByRole('button', { name: 'Lưu bản ghi', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Chưa lưu được bản ghi')
  await page.getByRole('button', { name: 'Lưu bản ghi', exact: true }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Đã lưu 1/1' }),
  ).toBeVisible()
  await review.click()
  await page.getByText('Xem bài nói tham khảo', { exact: true }).click()
  await expect(page.getByText('I visit my local library.')).toBeVisible()
  expect(state.starts).toBe(0)
})

// Browser protocol fixtures, not a substitute for the SQL and live Supabase tests.
import { test, expect } from '@playwright/test'
const ids = {
  user: '30000000-0000-4000-8000-000000000001',
  quiz: '30000000-0000-4000-8000-000000000002',
  attempt: '30000000-0000-4000-8000-000000000003',
}
const itemId = (n) =>
  `30000000-0000-4000-8000-${String(10 + n).padStart(12, '0')}`
const optionId = (n) =>
  `30000000-0000-4000-8000-${String(20 + n).padStart(12, '0')}`
async function fixture(page, policy = 'immediate') {
  const state = {
    revision: 1,
    status: 'in_progress',
    saves: 0,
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
    deadline_at: deadline,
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
    ...(state.status !== 'in_progress' && policy === 'immediate'
      ? { correct_count: 3, wrong_count: 1, unanswered_count: 0 }
      : {}),
  })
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
      }
    else if (name === 'start_attempt') data = summary()
    else if (name === 'get_attempt')
      data =
        state.status === 'in_progress'
          ? { ...summary(), items: state.items, groups: [] }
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
              groups: [],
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
  expect(await pendingCount(page)).toBe(0)
  await page.screenshot({
    path: testInfo.outputPath('result.png'),
    fullPage: true,
  })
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

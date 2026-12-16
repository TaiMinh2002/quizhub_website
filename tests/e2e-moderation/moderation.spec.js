import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
const id = (n) => `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`
async function fixture(page, review = false) {
  const state = {
    status: 'open',
    quiz: 'visible',
    review: 'visible',
    calls: [],
    audit: [],
    detailUnavailable: false,
    holdResolution: null,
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
    id(1),
  )
  await page.route('http://127.0.0.1:54329/**', async (route) => {
    const r = route.request(),
      headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
      }
    if (r.method() === 'OPTIONS')
      return route.fulfill({ status: 200, headers, body: '' })
    const name = new URL(r.url()).pathname.split('/').at(-1),
      p = r.postDataJSON() || {}
    state.calls.push({ name, p })
    if (name === 'get_moderation_report' && state.detailUnavailable)
      return route.fulfill({
        status: 503,
        headers,
        contentType: 'application/json',
        body: JSON.stringify({
          message: 'fixture-backend-error-do-not-display',
        }),
      })
    let data
    const report = {
      id: id(3),
      quiz_id: id(2),
      target_type: review ? 'review' : 'version_item',
      reason: 'inappropriate',
      details: 'Nội dung cần xem xét',
      status: state.status,
      created_at: '2026-12-12T00:00:00Z',
    }
    if (name === 'get_my_profile')
      data = {
        id: id(1),
        display_name: 'Moderator fixture',
        role: 'moderator',
        status: 'active',
      }
    else if (name === 'get_admin_metrics')
      data = {
        open_reports: 1,
        in_review_reports: 0,
        resolved_reports: 0,
        rejected_reports: 0,
        hidden_quizzes: state.quiz === 'hidden' ? 1 : 0,
        hidden_reviews: 0,
      }
    else if (name === 'list_admin_reports')
      data = !p.p_status || p.p_status === state.status ? [report] : []
    else if (name === 'get_moderation_report')
      data = {
        ...report,
        quiz: {
          id: id(2),
          title: 'Đề bị báo cáo',
          moderation_status: state.quiz,
        },
        context: review
          ? {
              id: id(4),
              rating: 1,
              comment: '<img src=x onerror="window.injected=true">',
              status: state.review,
              deleted: false,
            }
          : {
              id: id(4),
              type: 'true_false',
              content: {
                blocks: [{ kind: 'text', text: 'Câu hỏi được báo cáo' }],
              },
              options: [],
            },
      }
    else if (name === 'moderate_quiz' || name === 'moderate_review') {
      if (name === 'moderate_quiz') state.quiz = p.p_status
      else state.review = p.p_status
      state.audit.push({
        id: id(10 + state.audit.length),
        action: name,
        actor_name: 'Moderator fixture',
        created_at: '2026-12-12T00:00:00Z',
        metadata: {
          before: p.p_expected_status,
          after: p.p_status,
          reason: p.p_reason,
        },
      })
      data = null
    } else if (name === 'resolve_report') {
      if (state.holdResolution) await state.holdResolution
      if (p.p_expected_status !== state.status)
        return route.fulfill({
          status: 409,
          headers,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'REVISION_CONFLICT' }),
        })
      state.status = p.p_status
      data = null
    } else if (name === 'list_moderation_content')
      data =
        state.quiz === p.p_status
          ? [{ id: id(2), title: 'Đề bị báo cáo', status: state.quiz }]
          : []
    else if (name === 'list_moderation_audit') data = state.audit
    else if (name === 'finalize_moderated_quiz')
      data = { finalized: 1, pending_finalization: 0 }
    else if (name === 'list_student_notifications')
      data = { unread_count: 0, total: 0, items: [] }
    else throw new Error(`Unexpected moderation RPC ${name}`)
    return route.fulfill({
      status: 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(data),
    })
  })
  return state
}
async function workspaceLink(page, name) {
  const link = page
    .getByRole('navigation', { name: 'Điều hướng không gian làm việc' })
    .getByRole('link', { name, exact: true })
  if (!(await link.isVisible()))
    await page
      .getByRole('button', { name: 'Menu kiểm duyệt', exact: true })
      .click()
  await link.click()
}
test('moderator hides, resolves, restores and audits without admin/teacher privileges', async ({
  page,
}, testInfo) => {
  const state = await fixture(page)
  await page.goto('/moderation')
  await expect(
    page.getByRole('heading', { name: 'Kiểm duyệt nội dung', exact: true }),
  ).toBeVisible()
  await page
    .getByRole('link', { name: 'Hàng đợi báo cáo', exact: true })
    .last()
    .click()
  await page.getByRole('button', { name: 'Xem báo cáo', exact: true }).click()
  await expect(
    page.getByText('Câu hỏi được báo cáo', { exact: true }),
  ).toBeVisible()
  await page.getByText('Ẩn/khôi phục toàn bộ đề', { exact: true }).click()
  await page
    .getByLabel('Lý do ẩn đề', { exact: true })
    .fill('Nội dung cần được chỉnh sửa')
  await page.getByRole('button', { name: 'Ẩn nội dung', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  expect(state.quiz).toBe('visible')
  await page.getByRole('button', { name: 'Ẩn nội dung', exact: true }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận', exact: true })
    .focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => state.quiz).toBe('hidden')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page
    .getByRole('combobox', { name: 'Trạng thái tiếp theo', exact: true })
    .selectOption('resolved')
  await page
    .getByLabel('Lý do xử lý (người báo cáo sẽ thấy)', { exact: true })
    .fill('Đã ẩn đề và yêu cầu chỉnh sửa')
  await page
    .getByRole('button', { name: 'Cập nhật báo cáo', exact: true })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận', exact: true })
    .click()
  await expect.poll(() => state.status).toBe('resolved')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await workspaceLink(page, 'Nội dung')
  await page.getByRole('button', { name: 'Xem thao tác' }).click()
  await page
    .getByLabel('Lý do khôi phục đề', { exact: true })
    .fill('Tác giả đã sửa nội dung phù hợp')
  await page
    .getByRole('button', { name: 'Khôi phục nội dung', exact: true })
    .click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận', exact: true })
    .click()
  await expect.poll(() => state.quiz).toBe('visible')
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await workspaceLink(page, 'Nhật ký kiểm duyệt')
  await expect(
    page.getByText('Tác giả đã sửa nội dung phù hợp', { exact: true }),
  ).toBeVisible()
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(accessibility.violations).toEqual([])
  await page.getByLabel('Giao diện', { exact: true }).selectOption('dark')
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations,
  ).toEqual([])
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({
    path: testInfo.outputPath('moderation.png'),
    fullPage: true,
  })
  expect(
    state.calls.some((c) =>
      [
        'get_my_quiz_editor',
        'get_assignment_results',
        'admin_list_users',
      ].includes(c.name),
    ),
  ).toBe(false)
  await page.goto('/admin/users')
  await expect(page).toHaveURL(/\/403$/)
})
test('a report changed during confirmation requires review and a second explicit confirmation', async ({
  page,
}) => {
  const state = await fixture(page)
  await page.goto('/moderation/reports')
  await page.getByRole('button', { name: 'Xem báo cáo', exact: true }).click()
  const reason = page.getByRole('textbox', {
    name: 'Lý do xử lý (người báo cáo sẽ thấy)',
    exact: true,
  })
  await reason.fill('Đã kiểm tra và xử lý báo cáo')
  await page
    .getByRole('combobox', { name: 'Trạng thái tiếp theo', exact: true })
    .selectOption('resolved')
  await page
    .getByRole('button', { name: 'Cập nhật báo cáo', exact: true })
    .click()
  state.status = 'in_review'
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(
    page.getByText('Nội dung không phù hợp · Đang xem xét', { exact: true }),
  ).toHaveCount(1)
  await expect(page.getByRole('dialog')).toContainText('Mới → Đã xử lý')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận', exact: true })
    .click()
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await expect(
    page.getByText(/Hãy xem trạng thái mới và xác nhận lại/),
  ).toBeVisible()
  await expect(reason).toHaveValue('Đã kiểm tra và xử lý báo cáo')
  expect(state.status).toBe('in_review')
  expect(
    state.calls
      .filter((c) => c.name === 'resolve_report')
      .map((c) => c.p.p_expected_status),
  ).toEqual(['open'])
  await page
    .getByRole('button', { name: 'Cập nhật báo cáo', exact: true })
    .click()
  await expect(page.getByRole('dialog')).toContainText(
    'Đang xem xét → Đã xử lý',
  )
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận', exact: true })
    .click()
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await expect.poll(() => state.status).toBe('resolved')
  expect(
    state.calls
      .filter((c) => c.name === 'resolve_report')
      .map((c) => c.p.p_expected_status),
  ).toEqual(['open', 'in_review'])
})

test('report errors can be retried and a pending confirmation cannot be cancelled or sent twice', async ({
  page,
}) => {
  const state = await fixture(page)
  state.detailUnavailable = true
  await page.goto('/moderation/reports')
  await page.getByRole('button', { name: 'Xem báo cáo', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Không tải được dữ liệu', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByText('fixture-backend-error-do-not-display'),
  ).toHaveCount(0)
  state.detailUnavailable = false
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await page
    .getByLabel('Lý do xử lý (người báo cáo sẽ thấy)', { exact: true })
    .fill('Đã xử lý nội dung báo cáo')
  await page
    .getByRole('combobox', { name: 'Trạng thái tiếp theo', exact: true })
    .selectOption('resolved')
  let release
  state.holdResolution = new Promise((resolve) => {
    release = resolve
  })
  try {
    await page
      .getByRole('button', { name: 'Cập nhật báo cáo', exact: true })
      .click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Xác nhận', exact: true }).click()
    await expect(
      dialog.getByRole('button', { name: 'Đang xử lý…', exact: true }),
    ).toBeDisabled()
    await expect(
      dialog.getByRole('button', { name: 'Hủy', exact: true }),
    ).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeVisible()
    expect(state.calls.filter((c) => c.name === 'resolve_report')).toHaveLength(
      1,
    )
    expect(state.status).toBe('open')
  } finally {
    release()
  }
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await expect(
    page.getByText('Không có báo cáo phù hợp.', { exact: true }),
  ).toBeVisible()
  expect(state.status).toBe('resolved')
})
test('reported review HTML is inert and hide requires a reason plus confirmation', async ({
  page,
}) => {
  const state = await fixture(page, true)
  await page.goto('/moderation/reports')
  await page.getByRole('button', { name: 'Xem báo cáo', exact: true }).click()
  await expect(
    page.getByText('<img src=x onerror="window.injected=true">', {
      exact: true,
    }),
  ).toBeVisible()
  expect(await page.evaluate(() => window.injected)).toBeUndefined()
  await expect(
    page.getByRole('button', { name: 'Ẩn nội dung', exact: true }).first(),
  ).toBeDisabled()
  await page
    .getByLabel('Lý do ẩn đánh giá', { exact: true })
    .fill('Đánh giá chứa nội dung không phù hợp')
  await page
    .getByRole('button', { name: 'Ẩn nội dung', exact: true })
    .first()
    .click()
  expect(state.review).toBe('visible')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Xác nhận', exact: true })
    .click()
  await expect.poll(() => state.review).toBe('hidden')
  expect(state.calls.find((c) => c.name === 'moderate_review').p).toMatchObject(
    { p_review_id: id(4), p_expected_status: 'visible', p_status: 'hidden' },
  )
})

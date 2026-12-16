import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

// Only the local HTTP fixture origin is intercepted. No hosted users or data.
const headings = {
  dashboard: 'Xin chào, Minh Anh!',
  profile: 'Hồ sơ của bạn',
  history: 'Lịch sử làm bài',
  classes: 'Lớp học',
  review: 'Ôn câu từng làm sai',
  favorites: 'Đề yêu thích',
  reports: 'Báo cáo của tôi',
  creator: 'Không gian tác giả',
  'creator/banks': 'Ngân hàng câu hỏi',
  'creator/quizzes': 'Đề thi của tôi',
}
const routes = Object.keys(headings)
const profile = {
  id: '40000000-0000-4000-8000-000000000001',
  display_name: 'Minh Anh',
  role: 'member',
  status: 'active',
  leaderboard_opt_in: false,
}
const titles = [
  'Tiếng Anh · Thì hiện tại đơn',
  'Đại số và phương trình',
  'JavaScript cơ bản',
]
const attempts = titles.map((title, i) => ({
  attempt_id: 'attempt-' + i,
  title,
  status: i === 0 ? 'in_progress' : 'submitted',
  started_at: `2026-12-${12 - i}T02:00:00Z`,
  score_10: [null, 0, 9][i],
}))
const summary = {
  attempt_count: 16,
  completed_count: 15,
  in_progress_count: 1,
  average_score: 7.8,
  best_score: 9.5,
  timeline: [6, 8, 7, 8.5, 7.5, 9.5, 9].map((average_score, i) => ({
    day: `2026-12-${String(2 * i + 1).padStart(2, '0')}`,
    count: i === 0 ? 3 : 2,
    average_score,
  })),
  subjects: ['Tiếng Anh', 'Toán học', 'JavaScript'].map((name, i) => ({
    subject_id: String(i),
    name,
    count: 5,
    average_score: [8.5, 6.9, 8][i],
  })),
  topics: [
    { topic_id: '1', name: 'Ngữ pháp', accuracy: 85, sample_count: 20 },
    { topic_id: '2', name: 'Đại số', accuracy: null, sample_count: 4 },
  ],
  recent: attempts,
}
const empty = {
  attempt_count: 0,
  completed_count: 0,
  in_progress_count: 0,
  average_score: null,
  best_score: null,
  timeline: [],
  subjects: [],
  topics: [],
  recent: [],
}
const lists = {
  list_my_classes: [
    {
      id: '1',
      name: 'Tiếng Anh nâng cao',
      teacher_name: 'Nguyễn Minh',
      status: 'active',
      description: 'Ôn tập ngữ pháp và từ vựng.',
    },
  ],
  list_my_favorites: titles.map((title, i) => ({
    id: String(i),
    title,
    author_name: 'Thanh Hà',
    subject_name: summary.subjects[i].name,
    difficulty: 'medium',
    question_count: 15,
    duration_seconds: 900,
  })),
  list_my_reports: [
    {
      id: 'report',
      target_type: 'quiz',
      status: 'resolved',
      created_at: attempts[0].started_at,
      reason: 'wrong_answer',
      details: 'Kiểm tra lại đáp án câu 3.',
      resolution: 'Đã kiểm tra nội dung.',
    },
  ],
  list_my_question_banks: titles.map((title, i) => ({
    id: String(i),
    title,
    subject_id: String(i),
  })),
  list_my_quizzes: titles.map((title, i) => ({
    id: String(i),
    title,
    lifecycle: i ? 'published' : 'draft',
    current_version_id: i || null,
    visibility: i ? 'public' : 'private',
    revision: i + 1,
  })),
}

async function fixture(page, { populated }) {
  await page.addInitScript(
    (id) =>
      localStorage.setItem(
        'sb-127-auth-token',
        JSON.stringify({
          access_token: 'fixture-token',
          refresh_token: 'fixture-refresh',
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          token_type: 'bearer',
          user: { id, aud: 'authenticated', role: 'authenticated' },
        }),
      ),
    profile.id,
  )
  await page.route('http://127.0.0.1:54329/**', (route) => {
    const req = route.request()
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
    }
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const name = new URL(req.url()).pathname.split('/').at(-1)
    const responses = {
      get_my_profile: profile,
      get_my_dashboard:
        populated && req.postDataJSON()?.p_days !== 7 ? summary : empty,
      list_my_attempts: { items: populated ? attempts : [] },
      list_my_attempt_history: { items: [] },
      subjects: summary.subjects.map((row) => ({
        id: row.subject_id,
        name: row.name,
      })),
      ...(populated ? lists : {}),
    }
    return route.fulfill({ headers, json: responses[name] || [] })
  })
}

async function checkAccessibility(page) {
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(scan.violations).toEqual([])
}

test('learning navigation, dashboard scores and personal settings', async ({
  page,
  isMobile,
}, testInfo) => {
  await fixture(page, { populated: true })
  await page.goto('/dashboard')
  await expect(page.getByText('7.8', { exact: false })).toBeVisible()
  await expect(page.getByText('0/10', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Tiếng Anh · Thì hiện tại đơn/ }),
  ).toHaveAttribute('href', '/attempt/attempt-0')
  await expect(page.locator('.score-chart svg').first()).toBeVisible()
  await checkAccessibility(page)
  await page.getByLabel('Khoảng thống kê').selectOption('7')
  await expect(
    page.getByRole('heading', { name: 'Bắt đầu từ đâu?' }),
  ).toBeVisible()
  await page.getByLabel('Khoảng thống kê').selectOption('30')
  await expect(page.locator('.score-chart svg').first()).toBeVisible()
  for (const path of routes) {
    if (path !== 'dashboard') {
      if (isMobile)
        await page.getByRole('button', { name: 'Menu học tập' }).click()
      await page.locator(`.workspace-nav a[href="/${path}"]`).click()
    }
    await expect(page).toHaveURL(new RegExp('/' + path + '$'))
    await expect(page.locator('.workspace h1')).toHaveText(headings[path])
    await expect(page.locator('.skeleton')).toHaveCount(0)
    await expect(page.locator('.workspace-nav a.active')).toHaveCount(1)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      path,
    ).toBe(true)
    await page.screenshot({
      path: testInfo.outputPath(path.replace('/', '-') + '.png'),
      fullPage: true,
      scale: 'css',
      animations: 'disabled',
    })
    if (path === 'profile') {
      await page.getByRole('radio', { name: 'Tối' }).check()
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
      await page.getByRole('radio', { name: 'Sáng' }).check()
    }
    if (path === 'history') {
      await page
        .getByRole('combobox', { name: 'Trạng thái', exact: true })
        .selectOption('submitted')
      await page.getByRole('button', { name: 'Xóa bộ lọc' }).click()
      await expect(page.getByText('Điểm: 0.00/10')).toBeVisible()
    }
  }
})

test('new account has actionable empty states and no inactive pagination', async ({
  page,
}, testInfo) => {
  await fixture(page, { populated: false })
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  for (const path of routes.filter(
    (path) => !['creator', 'profile'].includes(path),
  )) {
    await page.goto('/' + path)
    await expect(page.locator('.first-steps, .study-empty')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Trang sau' })).toHaveCount(0)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      path,
    ).toBe(true)
    if (path === 'dashboard' || path === 'favorites') {
      await checkAccessibility(page)
    }
    await page.screenshot({
      path: testInfo.outputPath(path.replace('/', '-') + '-empty.png'),
      fullPage: true,
      scale: 'css',
    })
  }
})

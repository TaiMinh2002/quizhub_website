import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'

const quizId = '40000000-0000-4000-8000-000000000008'
const url = `/quiz/${quizId}/leaderboard`
const names = [
  'Trần Minh Anh',
  'Nguyễn Đức Huy',
  'Phạm Gia Hân',
  'Lê Khánh Linh',
  'Hoàng Tuấn Kiệt',
  'Đỗ Quang Minh',
  'Võ Bảo Ngọc',
  'Vũ Hà My',
]
function entries(length) {
  return Array.from({ length }, (_, i) => ({
    rank: i + 1,
    display_name: names[i] || `Người học ${i + 1}`,
    score_10: i === 0 ? 10 : 10 - Math.ceil(i / 2) * 0.5,
    duration_seconds: i === 0 ? 586 : 600 + i * 29,
    finished_at: new Date(Date.UTC(2026, 11, 14, 1, i, 24)).toISOString(),
  }))
}

// Guest access through the same local HTTP protocol as the other browser fixtures.
async function rankingFixture(page) {
  const state = {
    requests: [],
    title: 'Tiếng Anh · Ngữ pháp cơ bản',
    version: 2,
    rows: entries(8),
  }
  await page.route('http://127.0.0.1:54329/**', (route) => {
    const request = route.request()
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
    }
    if (request.method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 })
    const name = new URL(request.url()).pathname.split('/').at(-1)
    if (name === 'get_quiz_detail')
      return route.fulfill({
        headers,
        json: { id: quizId, title: state.title, version_no: state.version },
      })
    if (name !== 'get_leaderboard') throw Error('Unexpected RPC ' + name)
    const params = request.postDataJSON()
    state.requests.push(params)
    return route.fulfill({
      headers,
      json: state.reason
        ? { available: false, reason: state.reason, items: [] }
        : {
            available: true,
            version_no: 2,
            items: state.rows.slice(
              params.p_offset,
              params.p_offset + params.p_limit,
            ),
          },
    })
  })
  return state
}

async function checkLayout(page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(scan.violations).toEqual([])
}

test('public podium and full ranking keep server order and handle page boundaries', async ({
  page,
}) => {
  const state = await rankingFixture(page)
  state.rows = entries(25)
  state.rows[24].display_name = names[0]
  state.rows[24].score_10 = 0
  state.rows[24].duration_seconds = 3663
  await page.goto(url)
  await expect(
    page.getByRole('heading', { name: 'Bảng xếp hạng' }),
  ).toBeVisible()
  await expect(page.getByText(state.title)).toBeVisible()
  await expect(page.locator('.rank-podium li')).toHaveCount(3)
  await expect(page.locator('.rank-podium li').first()).toContainText(names[0])
  await expect(page.locator('tbody tr')).toHaveCount(24)
  await expect(page.locator('tbody tr').nth(1)).toContainText(names[1])
  await expect(
    page.getByRole('cell', { name: names[0], exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Thông tin đề' }),
  ).toHaveAttribute('href', `/quiz/${quizId}`)
  const rules = page.getByRole('button', { name: 'Cách xếp hạng' })
  await rules.click()
  await expect(rules).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText(/Nếu bằng điểm/)).toBeVisible()
  await checkLayout(page)
  await page.getByRole('button', { name: 'Trang sau' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('01:01:03')
  await expect(page.locator('tbody tr')).toContainText('0.00')
  await expect(page.locator('.rank-podium')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Trang sau' })).toBeDisabled()
  expect(state.requests.at(-1)).toEqual({
    p_quiz_id: quizId,
    p_limit: 25,
    p_offset: 24,
  })
  state.rows = entries(24)
  await page.getByRole('button', { name: 'Trang trước' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(24)
  await expect(page.getByRole('button', { name: 'Trang sau' })).toHaveCount(0)
})

test('unreleased, disabled, empty and small leaderboards refresh without retaining hidden rows', async ({
  page,
}) => {
  const state = await rankingFixture(page)
  state.version = 1
  state.rows = entries(2)
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await page.goto(url)
  await expect(page.locator('tbody tr')).toHaveCount(2)
  await expect(page.getByText(state.title)).toHaveCount(0)
  await expect(page.locator('.rank-podium')).toHaveCount(0)
  const refresh = page.getByRole('button', { name: 'Làm mới' })
  state.reason = 'LEADERBOARD_NOT_RELEASED'
  await refresh.click()
  await expect(page.getByText('Chưa đến giờ công bố xếp hạng.')).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText(names[0])).toHaveCount(0)
  state.reason = 'LEADERBOARD_DISABLED'
  await refresh.click()
  await expect(page.getByText('Tác giả chưa bật bảng xếp hạng.')).toBeVisible()
  state.reason = null
  state.rows = []
  await refresh.click()
  await expect(
    page.getByText('Chưa có kết quả tham gia xếp hạng.'),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Xem đề thi' })).toHaveAttribute(
    'href',
    `/quiz/${quizId}`,
  )
  await checkLayout(page)
})

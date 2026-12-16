import ExcelJS from 'exceljs'
import { Buffer } from 'node:buffer'
import { test, expect } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
test('built SPA boots under CSP, deep links and failed OAuth recover without external requests', async ({
  page,
}) => {
  const errors = [],
    violations = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() =>
    document.addEventListener('securitypolicyviolation', (e) => {
      window.cspFailures = (window.cspFailures || []).concat({
        directive: e.violatedDirective,
        blocked: e.blockedURI,
        source: e.sourceFile,
        line: e.lineNumber,
        sample: e.sample,
      })
    }),
  )
  await page.route('http://127.0.0.1:54329/**', (route) => route.abort())
  const response = await page.goto('/')
  expect(response.headers()['content-security-policy']).toContain(
    "script-src 'self'",
  )
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kiến thức mở',
  )
  expect(
    await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .map((r) => r.name)
        .filter((n) => /workbook|MathBlock|CodeBlock|CartesianChart/.test(n)),
    ),
  ).toEqual([])
  violations.push(
    ...(
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
    ).violations,
  )
  await page.goto('/attempt/60000000-0000-4000-8000-000000000001')
  await expect(page).toHaveURL(/\/login\?returnTo=/)
  await page.goto('/auth/callback?error=access_denied&code=not-a-real-code')
  await expect(
    page.getByRole('heading', { name: 'Đăng nhập chưa hoàn tất' }),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/callback$/)
  expect(errors).toEqual([])
  expect(await page.evaluate(() => window.cspFailures || [])).toEqual([])
  expect(violations).toEqual([])
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})

test('production CSP permits lazy math/code and local workbook Worker without eval', async ({
  page,
}) => {
  const id = '60000000-0000-4000-8000-000000000005',
    errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript((user) => {
    localStorage.setItem(
      'sb-127-auth-token',
      JSON.stringify({
        access_token: 'fixture-token',
        refresh_token: 'fixture-refresh',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        token_type: 'bearer',
        user: { id: user, aud: 'authenticated', role: 'authenticated' },
      }),
    )
    document.addEventListener('securitypolicyviolation', (e) => {
      window.cspFailures = (window.cspFailures || []).concat({
        directive: e.violatedDirective,
        blocked: e.blockedURI,
        source: e.sourceFile,
        line: e.lineNumber,
        sample: e.sample,
      })
    })
  }, id)
  await page.route('http://127.0.0.1:54329/**', async (route) => {
    const name = new URL(route.request().url()).pathname.split('/').at(-1),
      headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET,POST,OPTIONS',
      }
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({ status: 200, headers, body: '' })
    let data
    if (name === 'get_my_profile')
      data = {
        id,
        display_name: 'Fixture author',
        role: 'member',
        status: 'active',
      }
    else if (['categories', 'subjects', 'topics'].includes(name)) data = []
    else if (name === 'get_my_question_bank')
      data = {
        bank: {
          id,
          title: 'Original bank',
          description: '',
          subject_id: id,
          revision: 1,
        },
        groups: [],
      }
    else if (name === 'list_my_questions')
      data = [
        {
          id,
          type: 'true_false',
          points: 1,
          difficulty: 'easy',
          content: {
            blocks: [
              { kind: 'math', text: 'x^2 + 1' },
              { kind: 'code', language: 'javascript', text: 'const safe = 1' },
            ],
          },
        },
      ]
    else if (name === 'import_questions')
      data = { inserted_count: 1, replayed: false }
    else if (name === 'list_student_notifications')
      data = { unread_count: 0, total: 0, items: [] }
    else throw new Error(`Unexpected production smoke ${name}`)
    return route.fulfill({
      status: 200,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(data),
    })
  })
  await page.goto(`/creator/banks/${id}`)
  await expect(page.locator('.katex')).toBeVisible()
  await expect(page.locator('.hljs')).toContainText('const safe = 1')
  expect(await page.evaluate(() => window.cspFailures || [])).toEqual([])
  await page.getByRole('link', { name: 'Nhập Excel' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Tải template .xlsx' }).click()
  expect((await download).suggestedFilename()).toBe('quizhub-template.xlsx')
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
    'Original CSP test',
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
  await page.getByLabel('Chọn workbook').setInputFiles({
    name: 'questions.xlsx',
    mimeType:
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from(await book.xlsx.writeBuffer()),
  })
  await expect(page.getByText('1 dòng hợp lệ · 0 dòng lỗi')).toBeVisible()
  expect(errors).toEqual([])
  expect(await page.evaluate(() => window.cspFailures || [])).toEqual([])
})

test('failed lazy route presents a recoverable network error under the built SPA', async ({
  page,
}) => {
  await page.route('**/assets/ExplorePage-*.js', (route) => route.abort())
  await page.goto('/')
  await page.getByRole('link', { name: 'Khám phá đề thi', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(
    'Không tải được giao diện. Kiểm tra kết nối rồi tải lại trang.',
  )
  await expect(
    page.getByRole('button', { name: 'Thử lại', exact: true }),
  ).toBeVisible()
})

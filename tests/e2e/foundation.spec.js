import { test, expect } from '@playwright/test'
test('navigation, persisted theme and responsive layout', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Kiến thức mở',
  )
  await page.getByLabel('Giao diện', { exact: true }).selectOption('dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('link', { name: 'Khám phá đề thi', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Khám phá kiến thức' }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true)
  await page.goto('/missing')
  await expect(
    page.getByRole('heading', { name: 'Không tìm thấy trang' }),
  ).toBeVisible()
})

test('private routes restore destination through login and failed callback is recoverable', async ({
  page,
}) => {
  await page.goto('/admin/users')
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fadmin%2Fusers/)
  await expect(
    page.getByRole('button', { name: 'Đăng nhập bằng email' }),
  ).toBeDisabled()
  await page.goto('/auth/callback?error=access_denied&code=must-not-stay')
  await expect(
    page.getByRole('heading', { name: 'Đăng nhập chưa hoàn tất' }),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/auth\/callback$/)
  await page.getByRole('link', { name: 'Đăng nhập lại' }).click()
  await expect(
    page.getByRole('heading', { name: 'Góc học tập của riêng bạn.' }),
  ).toBeVisible()
})

test('a guest can submit and retry the public demo with no backend', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Làm bài thử' }).click()
  await expect(page).toHaveURL(/\/demo$/)
  const submit = page.getByRole('button', { name: 'Nộp bài thử' })
  await expect(submit).toBeDisabled()
  const cards = page.getByRole('article')
  await expect(cards).toHaveCount(4)
  await cards.nth(0).getByRole('radio', { name: 'B. 60.000 đồng' }).check()
  await cards.nth(1).getByRole('radio', { name: 'A. go', exact: true }).check()
  await cards.nth(3).getByRole('checkbox', { name: 'A. 0' }).check()
  await cards.nth(3).getByRole('checkbox', { name: 'B. 1' }).check()
  await submit.click()
  await expect(page.getByRole('status')).toContainText('2/4 câu đúng')
  await expect(cards.nth(2)).toContainText('Bỏ trống')
  await expect(cards.nth(1)).toContainText('Đáp án là “goes”')
  await expect(cards.nth(0).getByRole('radio').first()).toBeDisabled()
  await page.getByRole('button', { name: 'Làm lại' }).click()
  await expect(submit).toBeDisabled()
  await expect(page.getByRole('status')).toContainText('0/4')
  await expect(cards.nth(1)).not.toContainText('Đáp án là “goes”')
})

test('English navigation persists after reloading', async ({ page }) => {
  await page.goto('/')
  await page
    .getByRole('combobox', { name: 'Ngôn ngữ điều hướng', exact: true })
    .selectOption('en')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Open knowledge.',
  )
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  const menu = page.getByRole('button', { name: 'Main menu' })
  if (await menu.isVisible()) await menu.click()
  await expect(
    page
      .getByRole('navigation', { name: 'Main navigation' })
      .getByRole('link', { name: 'Explore', exact: true }),
  ).toBeAttached()
})

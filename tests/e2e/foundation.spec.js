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

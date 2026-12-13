import { test, expect } from '@playwright/test'
import { withLocalSupabase } from '../helpers/local-supabase.mjs'

test('email login rejects a wrong password, restores destination, persists reload and logs out', async ({
  page,
}) => {
  await withLocalSupabase(async ({ account }) => {
    const user = await account()
    await page.goto('/profile')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fprofile/)
    await expect(page.getByRole('button', { name: /Google/ })).toHaveCount(0)
    await page.getByLabel('Email', { exact: true }).fill(user.email)
    await page
      .getByLabel('Mật khẩu', { exact: true })
      .fill('Incorrect-test-password!')
    await page
      .getByRole('button', { name: 'Đăng nhập bằng email', exact: true })
      .click()
    await expect(page.getByRole('alert')).toHaveText(
      'Email hoặc mật khẩu không đúng.',
    )
    await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveValue('')
    await page.getByLabel('Mật khẩu', { exact: true }).fill(user.password)
    await page
      .getByRole('button', { name: 'Đăng nhập bằng email', exact: true })
      .click()
    await expect(page).toHaveURL(/\/profile$/)
    await expect(
      page.getByRole('button', { name: 'Đăng xuất', exact: true }),
    ).toBeVisible()
    await page.reload()
    await expect(
      page.getByRole('button', { name: 'Đăng xuất', exact: true }),
    ).toBeVisible()
    await page.goto('/admin/users')
    await expect(page).toHaveURL(/\/403$/)
    await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
    await page.goto('/profile')
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fprofile/)
  })
})

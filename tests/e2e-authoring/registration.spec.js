// HTTP fixtures test SDK/UI behavior; they do not prove hosted Auth or email delivery.
import { test, expect } from '@playwright/test'
const user = {
  id: '11000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'member@example.test',
}
for (const immediate of [false, true]) {
  test(`self-registration ${immediate ? 'with immediate session' : 'awaits email confirmation'}`, async ({
    page,
  }) => {
    let calls = 0
    await page.route('http://127.0.0.1:54329/**', async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      if (request.method() === 'OPTIONS')
        return route.fulfill({
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-headers': '*',
          },
        })
      const headers = { 'access-control-allow-origin': '*' }
      if (url.pathname === '/auth/v1/signup') {
        calls++
        const body = request.postDataJSON()
        expect(body.email).toBe(user.email)
        expect(body.data).toEqual({ full_name: 'Member' })
        expect(body.password).toBe('long-password')
        const redirect = new URL(url.searchParams.get('redirect_to'))
        expect(redirect.pathname).toBe('/auth/callback')
        expect(redirect.searchParams.get('returnTo')).toBe('/profile')
        const json = immediate
          ? {
              user,
              access_token: 'fixture-access-token',
              refresh_token: 'fixture-refresh-token',
              expires_in: 3600,
              token_type: 'bearer',
            }
          : user
        return route.fulfill({ json, headers })
      }
      if (url.pathname === '/rest/v1/rpc/get_my_profile')
        return route.fulfill({
          headers,
          json: {
            id: user.id,
            display_name: 'Member',
            role: 'member',
            status: 'active',
            leaderboard_opt_in: false,
          },
        })
      if (url.pathname === '/auth/v1/user')
        return route.fulfill({ headers, json: user })
      return route.fulfill({ headers, json: [] })
    })
    await page.goto('/login?returnTo=%2Fprofile')
    await page.getByRole('link', { name: 'Đăng ký', exact: true }).click()
    await page.getByLabel('Tên hiển thị', { exact: true }).fill('Member')
    await page.getByLabel('Email', { exact: true }).fill(user.email)
    await page.getByLabel('Mật khẩu', { exact: true }).fill('long-password')
    await page
      .getByLabel('Xác nhận mật khẩu', { exact: true })
      .fill('long-password')
    await page
      .getByRole('button', { name: 'Tạo tài khoản', exact: true })
      .click()
    if (immediate) {
      await expect(page).toHaveURL(/\/profile$/)
      await expect(
        page.getByRole('heading', { name: 'Hồ sơ của bạn' }),
      ).toBeVisible()
      await page.goto('/admin/users')
      await expect(page).toHaveURL(/\/403$/)
    } else {
      await expect(page.getByRole('status')).toContainText(
        'Nếu cần xác nhận email',
      )
      await page
        .getByRole('link', { name: 'Đến trang đăng nhập', exact: true })
        .click()
      await expect(page).toHaveURL(/\/login\?returnTo=%2Fprofile$/)
    }
    expect(calls).toBe(1)
  })
}

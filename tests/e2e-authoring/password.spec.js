import { expect, test } from '@playwright/test'

const user = {
  id: '11000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'member@example.test',
}
const session = {
  user,
  access_token: 'fixture-access-token',
  refresh_token: 'fixture-refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
}
const profile = {
  id: user.id,
  display_name: 'Member',
  role: 'member',
  status: 'active',
  leaderboard_opt_in: false,
}

async function mockAuth(page, handle) {
  await page.route('http://127.0.0.1:54329/**', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers':
        request.headers()['access-control-request-headers'] ?? '*',
      'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
      'access-control-expose-headers': 'x-supabase-api-version',
      'x-supabase-api-version': '2024-01-01',
    }
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const reply = (json, status = 200) =>
      route.fulfill({ json, status, headers })
    if (url.pathname === '/rest/v1/rpc/get_my_profile') return reply(profile)
    return handle({ url, request, reply }) ?? reply([])
  })
}

async function fillNewPassword(page, confirmation = 'new-password') {
  await page.getByLabel('Mật khẩu mới', { exact: true }).fill('new-password')
  await page
    .getByLabel('Xác nhận mật khẩu mới', { exact: true })
    .fill(confirmation)
}

test('password recovery exchanges a PKCE code and updates only after a verified callback', async ({
  page,
}) => {
  let callback
  let recoveryRequest
  let exchanges = 0
  let updates = 0
  await mockAuth(page, ({ url, request, reply }) => {
    if (url.pathname === '/auth/v1/recover') {
      recoveryRequest = request.postDataJSON()
      callback = new URL(url.searchParams.get('redirect_to'))
      return reply({})
    }
    if (url.pathname === '/auth/v1/token') {
      exchanges++
      expect(url.searchParams.get('grant_type')).toBe('pkce')
      expect(request.postDataJSON()).toMatchObject({
        auth_code: 'fixture-code',
        code_verifier: expect.any(String),
      })
      return reply(session)
    }
    if (url.pathname === '/auth/v1/user' && request.method() === 'PUT') {
      updates++
      expect(request.headers().authorization).toBe(
        'Bearer fixture-access-token',
      )
      expect(request.postDataJSON()).toMatchObject({ password: 'new-password' })
      expect(request.postDataJSON()).not.toHaveProperty('current_password')
      return reply(user)
    }
  })

  await page.goto('/login?returnTo=%2Fprofile')
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click()
  await expect(
    page.getByRole('heading', { name: 'Quên mật khẩu', exact: true }),
  ).toBeVisible()
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page
    .getByRole('button', { name: 'Gửi liên kết đặt lại mật khẩu' })
    .click()
  await expect(page.getByRole('status')).toContainText(
    'Nếu email thuộc một tài khoản',
  )
  expect(recoveryRequest).toMatchObject({
    email: user.email,
    code_challenge_method: 's256',
  })
  expect(callback.pathname).toBe('/auth/callback')
  expect(callback.searchParams.get('returnTo')).toBe('/profile')
  expect(callback.searchParams.get('flow')).toBe('recovery')
  callback.searchParams.set('code', 'fixture-code')
  await page.goto(callback.href)
  await expect(
    page.getByRole('heading', { name: 'Đặt lại mật khẩu', exact: true }),
  ).toBeVisible()
  await expect(page).not.toHaveURL(/code=/)
  const save = page.getByRole('button', { name: 'Lưu mật khẩu mới' })
  await fillNewPassword(page, 'different-password')
  await save.click()
  await expect(page.getByRole('alert')).toContainText(
    'Mật khẩu xác nhận chưa khớp',
  )
  expect(updates).toBe(0)
  await fillNewPassword(page)
  await save.click()
  await expect(page.getByRole('status')).toContainText('Đã cập nhật mật khẩu')
  await page.getByRole('link', { name: 'Tiếp tục', exact: true }).click()
  await expect(page).toHaveURL(/\/profile$/)
  expect(exchanges).toBe(1)
  expect(updates).toBe(1)
})

test('recovery keeps unknown accounts private and offers a new request when a link expires', async ({
  page,
}) => {
  await mockAuth(page, ({ url, reply }) => {
    if (url.pathname === '/auth/v1/recover')
      return reply(
        { code: 'user_not_found', msg: 'Fixture unknown account' },
        404,
      )
  })
  await page.goto(
    '/auth/callback?flow=recovery&error=access_denied&code=expired-code',
  )
  await expect(page.getByRole('alert')).toContainText('Không mở được liên kết')
  await expect(page.getByLabel('Mật khẩu mới', { exact: true })).toHaveCount(0)
  await expect(page).not.toHaveURL(/code=/)
  await page.getByRole('link', { name: 'Yêu cầu liên kết mới' }).click()
  await page.getByLabel('Email', { exact: true }).fill('unknown@example.test')
  await page
    .getByRole('button', { name: 'Gửi liên kết đặt lại mật khẩu' })
    .click()
  await expect(page.getByRole('status')).toContainText(
    'Nếu email thuộc một tài khoản',
  )
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('signed-in password change verifies the current password and supports an email code', async ({
  page,
}) => {
  let updates = 0
  let codes = 0
  await mockAuth(page, ({ url, request, reply }) => {
    if (url.pathname === '/auth/v1/token') return reply(session)
    if (url.pathname === '/auth/v1/reauthenticate') {
      codes++
      return reply({})
    }
    if (url.pathname === '/auth/v1/user' && request.method() === 'PUT') {
      updates++
      const body = request.postDataJSON()
      expect(body.password).toBe('new-password')
      if (updates === 1) {
        expect(body.current_password).toBe('wrong-password')
        return reply(
          { code: 'invalid_credentials', msg: 'Fixture invalid password' },
          400,
        )
      }
      expect(body.current_password).toBe('current-password')
      if (updates === 2)
        return reply(
          { code: 'reauthentication_needed', msg: 'Fixture requires a code' },
          400,
        )
      expect(body.nonce).toBe('123456')
      return reply(user)
    }
  })

  await page.goto('/login?returnTo=%2Fprofile')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Mật khẩu', { exact: true }).fill('current-password')
  await page.getByRole('button', { name: 'Đăng nhập bằng email' }).click()
  await expect(page).toHaveURL(/\/profile$/)
  const current = page.getByLabel('Mật khẩu hiện tại', { exact: true })
  const save = page.getByRole('button', { name: 'Lưu mật khẩu mới' })
  await current.fill('wrong-password')
  await fillNewPassword(page)
  await save.click()
  await expect(page.getByRole('alert')).toContainText(
    'Mật khẩu hiện tại không đúng',
  )
  await expect(current).toHaveValue('')
  await current.fill('current-password')
  await fillNewPassword(page)
  await save.click()
  await page
    .getByRole('button', { name: 'Gửi mã xác minh', exact: true })
    .click()
  await expect(
    page.getByText('Đã yêu cầu gửi mã xác minh.', { exact: false }),
  ).toBeVisible()
  await current.fill('current-password')
  await fillNewPassword(page)
  await page.getByLabel('Mã xác minh qua email', { exact: true }).fill('123456')
  await save.click()
  await expect(
    page.getByText('Đã cập nhật mật khẩu.', { exact: true }),
  ).toBeVisible()
  await expect(current).toHaveValue('')
  expect(updates).toBe(3)
  expect(codes).toBe(1)
})

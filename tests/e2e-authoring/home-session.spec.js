import { expect, test } from '@playwright/test'

test('home shows categories and latest quizzes on first load with a saved session', async ({
  page,
}) => {
  const profile = { id: 'user-1', role: 'member', status: 'active' }
  await page.addInitScript((id) => {
    localStorage.setItem(
      'sb-127-auth-token',
      JSON.stringify({
        access_token: 'fixture-access-token',
        refresh_token: 'fixture-refresh-token',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id, aud: 'authenticated', role: 'authenticated' },
      }),
    )
  }, profile.id)

  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
  }
  const responses = {
    get_my_profile: profile,
    categories: [{ id: 'c1', name: 'Ngoại ngữ', slug: 'ngoai-ngu' }],
    subjects: [{ id: 's1', category_id: 'c1', name: 'Tiếng Anh' }],
    topics: [],
    list_public_quizzes: [],
  }
  await page.route('http://127.0.0.1:54329/**', (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const name = new URL(request.url()).pathname.split('/').at(-1)
    return route.fulfill({ headers, json: responses[name] })
  })

  const profileLoaded = page.waitForResponse(
    (response) =>
      response.url().endsWith('/get_my_profile') &&
      response.request().method() === 'POST',
  )
  await page.goto('/')
  await profileLoaded
  await expect(
    page.getByRole('link', { name: 'Ngoại ngữ 1 môn học' }),
  ).toBeVisible()
  await expect(page.getByText(/Chưa có đề thi công khai/)).toBeVisible()
})

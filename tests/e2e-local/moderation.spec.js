import { test, expect } from '@playwright/test'
import { withLocalSupabase } from '../helpers/local-supabase.mjs'
async function authenticate(context, client, url) {
  const { data, error } = await client.auth.getSession()
  expect(error).toBeNull()
  expect(data.session).toBeTruthy()
  await context.addInitScript(
    ({ session, storageKey }) => {
      localStorage.setItem(storageKey, JSON.stringify(session))
    },
    {
      session: data.session,
      storageKey: `sb-${new URL(url).hostname.split('.')[0]}-auth-token`,
    },
  )
}

test('real learner autosave and staff hide/resolve/unhide preserve the committed score and revoke the old attempt', async ({
  page,
  browser,
  baseURL,
}) => {
  await withLocalSupabase(async ({ account, quiz, rpc, sql, url }) => {
    const author = await account(),
      learner = await account(),
      staff = await account('moderator')
    const q = await quiz(author.client, 1, {
      max_attempts: 2,
      review_policy: 'immediate',
    })
    const report = await rpc(learner.client, 'create_report', {
      p_quiz_id: q.id,
      p_reason: 'inappropriate',
      p_details: 'Original live browser moderation fixture',
    })
    await authenticate(page.context(), learner.client, url)
    await page.goto(`/quiz/${q.id}`)
    await page
      .getByRole('button', { name: 'Bắt đầu làm bài', exact: true })
      .click()
    await expect(page).toHaveURL(/\/attempt\/[\da-f-]+$/)
    const attemptId = new URL(page.url()).pathname.split('/').at(-1)
    await page.getByRole('radio', { name: 'Sai', exact: true }).check()
    await expect
      .poll(
        async () =>
          (
            await sql.query(
              'select revision from private.quiz_attempts where id=$1',
              [attemptId],
            )
          ).rows[0].revision,
      )
      .toBeGreaterThan(1)
    await expect(
      page.getByText('Đã lưu trên server', { exact: true }),
    ).toBeVisible()
    const staffContext = await browser.newContext({
      baseURL,
      viewport: page.viewportSize(),
    })
    try {
      await authenticate(staffContext, staff.client, url)
      const modPage = await staffContext.newPage()
      await modPage.goto('/moderation/reports')
      await modPage
        .getByRole('button', { name: 'Xem báo cáo', exact: true })
        .click()
      await modPage
        .getByText('Ẩn/khôi phục toàn bộ đề', { exact: true })
        .click()
      await modPage
        .getByRole('textbox', { name: 'Lý do ẩn đề', exact: true })
        .fill('Original live browser moderation reason')
      await modPage
        .getByRole('button', { name: 'Ẩn nội dung', exact: true })
        .click()
      await modPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Xác nhận', exact: true })
        .click()
      await expect(modPage.getByRole('dialog')).not.toBeVisible()
      await expect
        .poll(
          async () =>
            (
              await sql.query(
                'select moderation_status from public.quizzes where id=$1',
                [q.id],
              )
            ).rows[0].moderation_status,
        )
        .toBe('hidden')
      await page.reload()
      await expect(page).toHaveURL(new RegExp(`/attempt/${attemptId}/result$`))
      const finalized = await rpc(learner.client, 'get_attempt_result', {
        p_attempt_id: attemptId,
      })
      expect(finalized.status).toBe('expired')
      expect(finalized.score_10).toBe(10)
      expect(finalized.review_available).toBe(false)
      expect(finalized.items).toBeUndefined()
      await modPage
        .getByRole('combobox', { name: 'Trạng thái tiếp theo', exact: true })
        .selectOption('resolved')
      await modPage
        .getByRole('textbox', {
          name: 'Lý do xử lý (người báo cáo sẽ thấy)',
          exact: true,
        })
        .fill('Original live browser report resolution')
      await modPage
        .getByRole('button', { name: 'Cập nhật báo cáo', exact: true })
        .click()
      await modPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Xác nhận', exact: true })
        .click()
      await expect(modPage.getByRole('dialog')).not.toBeVisible()
      expect(
        (await rpc(learner.client, 'list_my_reports')).find(
          (r) => r.id === report,
        ).status,
      ).toBe('resolved')
      await modPage
        .getByRole('textbox', { name: 'Lý do khôi phục đề', exact: true })
        .fill('Original live browser accepted correction')
      await modPage
        .getByRole('button', { name: 'Khôi phục nội dung', exact: true })
        .click()
      await modPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Xác nhận', exact: true })
        .click()
      await expect(modPage.getByRole('dialog')).not.toBeVisible()
      await page.goto(`/quiz/${q.id}`)
      await expect(
        page.getByRole('button', { name: 'Bắt đầu làm bài', exact: true }),
      ).toBeVisible()
      await expect(
        page.getByRole('button', { name: 'Tiếp tục làm bài', exact: true }),
      ).toHaveCount(0)
      expect(
        (
          await rpc(learner.client, 'get_attempt_result', {
            p_attempt_id: attemptId,
          })
        ).status,
      ).toBe('expired')
      await modPage.goto('/admin/users')
      await expect(modPage).toHaveURL(/\/403$/)
    } finally {
      await staffContext.close()
    }
    // Close the authenticated page before test identities are removed.
    await page.close()
  })
})

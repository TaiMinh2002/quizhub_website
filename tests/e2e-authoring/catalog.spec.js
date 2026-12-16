import { test, expect } from '@playwright/test'

test('home uses live catalog fields, supports keyboard search and reduced motion', async ({
  page,
  isMobile,
}) => {
  const category = {
    id: 'c1',
    icon_key: 'new-icon',
    name: 'Lĩnh vực mới',
    slug: 'linh-vuc-moi',
  }
  const subject = {
    id: 's1',
    name: 'Môn học mới',
    category_id: category.id,
    slug: 'mon-moi',
  }
  const quiz = {
    id: 'q1',
    title: 'Đề công khai',
    difficulty: 'easy',
    subject_name: subject.name,
    question_count: 5,
    author_name: 'Tác giả',
  }
  const requests = []
  await page.route('http://127.0.0.1:54329/**', (route) => {
    const request = route.request()
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
    }
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const path = new URL(request.url()).pathname
    if (path.endsWith('/list_public_quizzes')) {
      const args = request.postDataJSON()
      requests.push(args)
      return route.fulfill({ headers, json: args.p_search ? [] : [quiz] })
    }
    return route.fulfill({
      headers,
      json: path.endsWith('/categories')
        ? [category]
        : path.endsWith('/subjects')
          ? [subject]
          : [],
    })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('link', { name: quiz.title })).toHaveAttribute(
    'href',
    '/quiz/q1',
  )
  await expect(page.getByRole('link', { name: 'Tạo đề thi' })).toHaveAttribute(
    'href',
    '/creator/quizzes/new',
  )
  expect(
    await page
      .locator('.hero')
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0)
  if (isMobile) {
    const toggle = page.getByRole('button', { name: 'Menu chính' })
    await toggle.click()
    await expect(page.getByRole('link', { name: 'Đăng ký' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  }
  await page.getByRole('link', { name: 'Lĩnh vực mới 1 môn học' }).click()
  await page.getByRole('link', { name: subject.name }).click()
  await expect.poll(() => requests.at(-1)?.p_subject_id).toBe(subject.id)
  await page.getByRole('button', { name: 'Tìm kiếm đề thi' }).click()
  const input = page.getByRole('dialog').getByRole('searchbox')
  await expect(input).toBeFocused()
  await input.fill('  Đại số & hình học  ')
  await input.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'Chưa có đề phù hợp' }),
  ).toBeVisible()
  expect(requests.at(-1)).toMatchObject({
    p_search: 'Đại số & hình học',
    p_subject_id: null,
  })
  await page.getByRole('searchbox').fill('')
  await page.getByRole('button', { name: 'Tìm đề', exact: true }).click()
  await expect(page).toHaveURL(/\/explore$/)
  await expect(page.getByRole('link', { name: quiz.title })).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})

test('browse additional fields, find Vietnamese subjects and filter by topic', async ({
  page,
}) => {
  const categories = Array.from({ length: 7 }, (_, index) => ({
    id: String(index),
    name: 'Nhóm ' + index,
    slug: 'nhom-' + index,
    icon_key: 'book',
  }))
  categories.push({
    id: '8',
    name: 'Kỹ năng sống',
    slug: 'ky-nang-song',
    icon_key: 'book',
  })
  const data = {
    categories,
    subjects: [
      { id: 's1', category_id: '0', name: 'Địa lý', slug: 'dia-ly' },
      {
        id: 's2',
        category_id: '8',
        name: 'Hướng nghiệp',
        slug: 'huong-nghiep',
      },
      {
        id: 's3',
        category_id: '8',
        name: 'Làm việc nhóm',
        slug: 'lam-viec-nhom',
      },
    ],
    topics: [
      { id: 't1', subject_id: 's2', name: 'Nhóm nghề', slug: 'nhom-nghe' },
    ],
  }
  const requests = []
  await page.route('http://127.0.0.1:54329/**', (route) => {
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
    }
    const request = route.request()
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const name = new URL(request.url()).pathname.split('/').at(-1)
    if (name === 'list_public_quizzes') requests.push(request.postDataJSON())
    return route.fulfill({ headers, json: data[name] || [] })
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Kỹ năng sống 2 môn học' }).click()
  await expect(page.getByRole('link', { name: 'Địa lý' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Hướng nghiệp' }).click()
  await expect(
    page.getByText('Nhóm nghề', { exact: true }).first(),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Tất cả lĩnh vực' }).click()
  const search = page.getByRole('searchbox', { name: 'Tìm môn học' })
  await search.fill('  DIA LY  ')
  await expect(page.getByRole('link', { name: 'Địa lý' })).toHaveAttribute(
    'href',
    '/subjects/dia-ly',
  )
  await search.fill('xyz')
  await expect(page.getByText('Không tìm thấy môn học phù hợp.')).toBeVisible()
  await search.clear()
  const subject = page.getByRole('combobox', { name: 'Môn học' })
  await expect(
    subject.locator('optgroup[label="Kỹ năng sống"] option'),
  ).toHaveCount(2)
  await subject.selectOption('s2')
  await page.getByRole('combobox', { name: 'Chủ đề' }).selectOption('t1')
  await expect
    .poll(() => requests.at(-1))
    .toMatchObject({ p_subject_id: 's2', p_topic_id: 't1' })
  await page.reload()
  await expect(subject).toHaveValue('s2')
  await expect(page.getByRole('combobox', { name: 'Chủ đề' })).toHaveValue('t1')
  await page.getByRole('combobox', { name: 'Lĩnh vực' }).selectOption('0')
  await expect(subject).toHaveValue('')
  await expect(
    subject.getByRole('option', { name: 'Hướng nghiệp' }),
  ).toHaveCount(0)
  await expect
    .poll(() => requests.at(-1))
    .toMatchObject({ p_subject_id: null, p_topic_id: null, p_category_id: '0' })
})

test('study paths drill down by level, section and topic without losing search or leaking filters', async ({
  page,
}) => {
  const topic = {
    id: 't1',
    subject_id: 'jp',
    name: 'Gia đình',
    slug: 'gia-dinh',
    section: 'Từ vựng',
  }
  const grammar = {
    id: 't2',
    subject_id: 'jp',
    name: 'Trợ từ',
    slug: 'tro-tu',
    section: 'Ngữ pháp',
  }
  const data = {
    categories: [{ id: 'c', name: 'Ngoại ngữ', slug: 'ngoai-ngu' }],
    subjects: [
      { id: 'jp', name: 'Tiếng Nhật', slug: 'tieng-nhat', category_id: 'c' },
    ],
    topics: [topic, grammar],
    get_study_paths: [
      {
        id: 'p5',
        name: 'N5',
        track: 'JLPT',
        slug: 'n5',
        topics: [topic, grammar],
      },
      { id: 'p4', name: 'N4', track: 'JLPT', slug: 'n4', topics: [grammar] },
    ],
  }
  const requests = []
  await page.route('http://127.0.0.1:54329/**', (route) => {
    const request = route.request()
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
    }
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    const url = new URL(request.url())
    const name = url.pathname.split('/').at(-1)
    if (name === 'topics')
      expect(url.searchParams.get('subject_id')).toBe('eq.jp')
    if (name.startsWith('list_'))
      requests.push({ name, ...request.postDataJSON() })
    return route.fulfill({ headers, json: data[name] || [] })
  })
  await page.goto('/subjects/tieng-nhat?q=JLPT')
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  await click('N5')
  await click('Từ vựng')
  await expect(page.getByRole('button', { name: 'Trợ từ' })).toHaveCount(0)
  await click('Gia đình')
  await expect
    .poll(() => requests.at(-1))
    .toMatchObject({
      name: 'list_study_quizzes',
      p_subject_id: 'jp',
      p_path_id: 'p5',
      p_section: 'Từ vựng',
      p_topic_id: 't1',
      p_search: 'JLPT',
    })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Gia đình' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await click('N4')
  await expect
    .poll(() => requests.at(-1))
    .toMatchObject({ p_path_id: 'p4', p_section: null, p_topic_id: null })
  await click('Bỏ chọn')
  await expect(page).toHaveURL(/tieng-nhat\?q=JLPT$/)
  await expect(
    page.getByRole('heading', { name: 'Chưa có đề phù hợp' }),
  ).toBeVisible()
  expect(
    requests
      .filter((r) => r.name === 'list_public_quizzes')
      .every((r) => !('p_path_id' in r)),
  ).toBe(true)
})

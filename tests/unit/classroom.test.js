import { beforeEach, expect, it } from 'vitest'
import {
  resultParams,
  gradeColumns,
  gradeRow,
} from '../../src/features/classroom/api'
import {
  startRequestId,
  clearStartRequest,
} from '../../src/features/exam/startRequest'
import { exportWorkbook } from '../../src/features/tools/workbook'
import ExcelJS from 'exceljs'
beforeEach(() => sessionStorage.clear())
it('isolates retry request IDs by user, quiz and assignment context', () => {
  const free = startRequestId('user', 'quiz'),
    a = startRequestId('user', 'quiz', 'a'),
    b = startRequestId('user', 'quiz', 'b')
  expect(new Set([free, a, b, startRequestId('other', 'quiz', 'a')]).size).toBe(
    4,
  )
  expect(startRequestId('user', 'quiz', 'a')).toBe(a)
  clearStartRequest('user', 'quiz', 'a')
  expect(startRequestId('user', 'quiz', 'a')).not.toBe(a)
  expect(startRequestId('user', 'quiz')).toBe(free)
  expect(startRequestId('user', 'quiz', 'b')).toBe(b)
})
it('passes status/name/membership filters and resets paging through explicit params', () => {
  expect(
    resultParams(
      'a',
      { status: 'completed', search: 'Mai', includeRemoved: true },
      24,
      50,
    ),
  ).toEqual({
    p_assignment_id: 'a',
    p_status: 'completed',
    p_search: 'Mai',
    p_include_removed: true,
    p_offset: 24,
    p_limit: 50,
  })
  expect(resultParams('a', {})).toMatchObject({
    p_status: null,
    p_search: '',
    p_include_removed: false,
    p_offset: 0,
    p_limit: 24,
  })
})
it('exports an authorized roster without UID/email and distinguishes no result from zero', async () => {
  const base = {
    membership_active: true,
    attempt_count: 0,
    best_score: null,
    status: 'not_started',
    duration_seconds: null,
    finished_at: null,
  }
  const rows = [
    {
      ...base,
      user_id: 'secret1',
      email: 'private@example.test',
      display_name: '=Untrusted',
    },
    {
      ...base,
      user_id: 'secret2',
      display_name: 'Zero',
      attempt_count: 1,
      best_score: 0,
      status: 'completed',
      duration_seconds: 0,
      finished_at: '2026-12-11T00:00:00Z',
    },
  ]
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(
    await exportWorkbook(gradeColumns, rows.map(gradeRow), 'Gradebook'),
  )
  const sheet = book.worksheets[0]
  expect(sheet.getRow(2).values.slice(1)).toEqual([
    "'=Untrusted",
    'Còn hiệu lực',
    'Chưa làm',
    0,
    '',
    '',
    '',
  ])
  expect(sheet.getCell('E3').value).toBe(0)
  expect(sheet.getCell('F3').value).toBe(0)
  expect(JSON.stringify(sheet.getSheetValues())).not.toContain('secret')
  expect(JSON.stringify(sheet.getSheetValues())).not.toContain(
    'private@example.test',
  )
})

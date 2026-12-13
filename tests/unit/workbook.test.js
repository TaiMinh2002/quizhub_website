import { describe, it, expect } from 'vitest'
import ExcelJS from 'exceljs'
import {
  headers,
  createTemplate,
  parseWorkbook,
  exportWorkbook,
  safeExportText,
  inspectZip,
} from '../../src/features/tools/workbook'
import {
  compileRow,
  splitAccepted,
  makeBatches,
} from '../../src/features/tools/importRows'
import { drillCorrect } from '../../src/features/tools/drill'
async function bufferWith(rows) {
  const book = new ExcelJS.Workbook(),
    sheet = book.addWorksheet('Questions')
  sheet.addRow(headers)
  rows.forEach((row) => sheet.addRow(row))
  return book.xlsx.writeBuffer()
}
const raw = (values = {}) => ({
  number: 2,
  parseErrors: [],
  raw: Object.fromEntries(
    headers.map((key) => [
      key,
      {
        type: 'single_choice',
        difficulty: 'easy',
        points: '1',
        question: 'Question',
        option_a: 'a',
        option_b: 'b',
        correct_answer: 'B',
        ...values,
      }[key] || '',
    ]),
  ),
})
describe('Excel import and safe export', () => {
  it('roundtrips the template and validates its example', async () => {
    const rows = await parseWorkbook(await createTemplate())
    expect(rows).toHaveLength(1)
    expect(compileRow(rows[0], []).errors).toEqual([])
  })
  it('supports four question types and escaped fill separators', () => {
    expect(splitAccepted('a\\|b|c\\\\d')).toEqual(['a|b', 'c\\d'])
    expect(
      compileRow(
        raw({ type: 'multiple_choice', option_c: 'c', correct_answer: 'A,C' }),
        [],
      ).errors,
    ).toEqual([])
    expect(
      compileRow(
        raw({
          type: 'true_false',
          option_a: '',
          option_b: '',
          correct_answer: 'FALSE',
        }),
        [],
      ).payload.answer_key.value,
    ).toBe(false)
    expect(
      compileRow(
        raw({
          type: 'fill_blank',
          option_a: '',
          option_b: '',
          correct_answer: 'Đà Nẵng|Danang',
        }),
        [],
      ).payload.answer_key.accepted,
    ).toEqual(['Đà Nẵng', 'Danang'])
  })
  it('rejects unknown topics, duplicate answers, bad option shape and invalid points', () => {
    for (const values of [
      { topic_slug: 'unknown' },
      { correct_answer: 'A,A' },
      { option_b: '', option_c: 'c' },
      { points: '0' },
      { type: 'true_false', correct_answer: 'yes' },
    ])
      expect(compileRow(raw(values), []).errors.length).toBeGreaterThan(0)
  })
  it('reports formula and hyperlink cells without trusting cached results', async () => {
    const buffer = await bufferWith([
      [
        'single_choice',
        '',
        'easy',
        1,
        { formula: '1+1', result: 2 },
        'a',
        'b',
        '',
        '',
        '',
        '',
        '',
        '',
        'A',
      ],
      [
        'single_choice',
        '',
        'easy',
        1,
        { text: 'link', hyperlink: 'https://example.com' },
      ],
    ])
    const rows = await parseWorkbook(buffer)
    expect(rows[0].parseErrors[0]).toContain('question:')
    expect(rows[1].parseErrors[0]).toContain('question:')
    expect(compileRow(rows[0], []).payload).toBeNull()
  })
  it('bounds row count, invalid headers, ZIP inflation and file size', async () => {
    await expect(
      parseWorkbook(
        await bufferWith(Array.from({ length: 501 }, () => ['fill_blank'])),
      ),
    ).rejects.toThrow('500')
    const book = new ExcelJS.Workbook()
    book.addWorksheet('Questions').addRow(['wrong'])
    await expect(parseWorkbook(await book.xlsx.writeBuffer())).rejects.toThrow(
      'Header',
    )
    expect(() => inspectZip(new ArrayBuffer(3 * 1024 * 1024))).toThrow('2 MB')
    const data = new Uint8Array(await createTemplate()),
      view = new DataView(data.buffer, data.byteOffset, data.byteLength)
    for (let i = 0; i < data.length - 46; i++)
      if (view.getUint32(i, true) === 0x02014b50) {
        view.setUint32(i + 24, 21 * 1024 * 1024, true)
        break
      }
    expect(() => inspectZip(data)).toThrow('giải nén')
  })
  it('batches at 50 with stable request identities and payload UUIDs', () => {
    const rows = Array.from({ length: 101 }, () => compileRow(raw(), [])),
      batches = makeBatches(rows)
    expect(batches.map((b) => b.rows.length)).toEqual([50, 50, 1])
    expect(new Set(batches.map((b) => b.id)).size).toBe(3)
    expect(batches[0].rows[0]).toBe(rows[0].payload)
    expect(batches[0].id).toBe(batches[0].id)
  })
  it('exports untrusted strings as text and preserves numeric zero', async () => {
    expect(safeExportText(' \t=HYPERLINK("bad")')).toBe(
      '\' \t=HYPERLINK("bad")',
    )
    for (const text of ['+cmd', '-cmd', '@SUM(1)'])
      expect(safeExportText(text).startsWith("'")).toBe(true)
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(await exportWorkbook(['Name', 'Score'], [['=bad', 0]]))
    expect(book.worksheets[0].getCell('A2').value).toBe("'=bad")
    expect(book.worksheets[0].getCell('B2').value).toBe(0)
  })
})
describe('released drill feedback only', () => {
  it('requires the exact multiple set and handles false and accent-preserving normalization', () => {
    expect(
      drillCorrect(
        { type: 'multiple_choice', answer_key: { option_ids: ['a', 'b'] } },
        { option_ids: ['b', 'a'] },
      ),
    ).toBe(true)
    expect(
      drillCorrect(
        { type: 'multiple_choice', answer_key: { option_ids: ['a', 'b'] } },
        { option_ids: ['a'] },
      ),
    ).toBe(false)
    expect(
      drillCorrect(
        { type: 'true_false', answer_key: { value: false } },
        { value: false },
      ),
    ).toBe(true)
    const item = {
      type: 'fill_blank',
      answer_key: { accepted: ['Đà Nẵng'], case_sensitive: false },
    }
    expect(drillCorrect(item, { text: '  ĐÀ   NẴNG ' })).toBe(true)
    expect(drillCorrect(item, { text: 'Da Nang' })).toBe(false)
  })
})

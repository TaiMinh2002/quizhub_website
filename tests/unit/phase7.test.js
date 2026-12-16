import { expect, it } from 'vitest'
import { headers } from '../../src/features/tools/importFormat'
import { parseCsv } from '../../src/features/tools/parseCsv'
import {
  safePendingRecord,
  sameChange,
} from '../../src/features/exam/examStore'

it('reads UTF-8 CSV with quotes, commas and line breaks as text', () => {
  const cells = Object.fromEntries(headers.map((name) => [name, '']))
  cells.type = 'true_false'
  cells.question = 'Hà Nội, Việt Nam\nMột "trích dẫn"'
  cells.correct_answer = 'TRUE'
  const row = headers
    .map((name) => '"' + cells[name].replaceAll('"', '""') + '"')
    .join(',')
  const input = '\ufeff' + headers.join(',') + '\r\n' + row + '\r\n'
  expect(parseCsv(input)).toEqual([{ number: 2, raw: cells, parseErrors: [] }])
  expect(() => parseCsv(headers.join(',') + '\n"missing')).toThrow()
  expect(() =>
    parseCsv(headers.join(',') + '\n' + (row + '\n').repeat(501)),
  ).toThrow()
})
it('keeps an offline matching response and compares its pairs independently of storage field order', () => {
  const item = {
    id: 'q',
    type: 'matching',
    options: [
      { id: 'a', side: 'left' },
      { id: 'b', side: 'left' },
      { id: 'x', side: 'right' },
      { id: 'y', side: 'right' },
    ],
  }
  const response = { pairs: { a: 'x', b: 'y' } }
  const change = { attempt_item_id: item.id, response, flagged: false }
  const record = { writer: 'fixture', key: ['fixture'], changes: [change] }
  expect(safePendingRecord(record, { items: [item] }).changes).toEqual([change])
  expect(
    sameChange(change, {
      response: { pairs: { b: 'y', a: 'x' } },
      flagged: false,
    }),
  ).toBe(true)
  expect(
    safePendingRecord(
      {
        ...record,
        changes: [{ ...change, response: { pairs: { a: 'x', b: 'x' } } }],
      },
      { items: [item] },
    ).changes,
  ).toEqual([])
})

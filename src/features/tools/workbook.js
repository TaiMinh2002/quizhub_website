import ExcelJS from 'exceljs'
export const headers = [
  'type',
  'topic_slug',
  'difficulty',
  'points',
  'question',
  ...'abcdefgh'.split('').map((c) => `option_${c}`),
  'correct_answer',
  'explanation',
  'case_sensitive',
]
export const MAX_FILE = 2 * 1024 * 1024
// Bound the ZIP before ExcelJS inflates it. No macros, external packages, or ZIP64.
export function inspectZip(buffer) {
  const bytes = new Uint8Array(buffer),
    view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length > MAX_FILE || bytes.length < 22)
    throw new Error('File phải là .xlsx, tối đa 2 MB.')
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end < 0 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true))
    throw new Error('ZIP không được hỗ trợ.')
  const count = view.getUint16(end + 10, true),
    offset = view.getUint32(end + 16, true)
  if (
    !count ||
    count > 500 ||
    offset >= end ||
    view.getUint32(end + 12, true) + offset !== end
  )
    throw new Error('Cấu trúc ZIP không hợp lệ.')
  let cursor = offset,
    total = 0
  const names = new Set()
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || view.getUint32(cursor, true) !== 0x02014b50)
      throw new Error('ZIP bị hỏng.')
    const size = view.getUint32(cursor + 24, true),
      nameLength = view.getUint16(cursor + 28, true)
    const next =
      cursor +
      46 +
      nameLength +
      view.getUint16(cursor + 30, true) +
      view.getUint16(cursor + 32, true)
    if (
      next > end ||
      view.getUint16(cursor + 8, true) & 1 ||
      size === 0xffffffff
    )
      throw new Error('ZIP mã hóa/ZIP64 không được hỗ trợ.')
    total += size
    const name = new TextDecoder()
      .decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength))
      .toLowerCase()
    if (
      total > 20 * 1024 * 1024 ||
      name.includes('..') ||
      name.startsWith('/') ||
      name.includes('\\') ||
      names.has(name) ||
      /vbaproject|macrosheets|activex|externallinks|embeddings/.test(name)
    )
      throw new Error(
        'File quá lớn sau giải nén hoặc chứa thành phần không được phép.',
      )
    names.add(name)
    cursor = next
  }
  if (cursor !== end || !names.has('[content_types].xml'))
    throw new Error('Không phải workbook .xlsx hợp lệ.')
}
export function cellText(cell) {
  const value = cell.value
  if (value == null) return ''
  if (typeof value === 'object')
    throw new Error(
      'Không nhận formula, hyperlink hoặc cell object; hãy dán dưới dạng giá trị văn bản.',
    )
  return String(value)
}
export async function parseWorkbook(buffer) {
  inspectZip(buffer)
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(buffer)
  const sheet = book.getWorksheet('Questions')
  if (!sheet || sheet.rowCount > 501 || sheet.columnCount > headers.length)
    throw new Error(
      'Cần sheet Questions, tối đa 500 dòng dữ liệu và đúng các cột template.',
    )
  const actual = headers.map((_, i) =>
    cellText(sheet.getRow(1).getCell(i + 1)).trim(),
  )
  if (
    headers.slice(0, -1).some((h, i) => actual[i] !== h) ||
    (actual.at(-1) && actual.at(-1) !== 'case_sensitive')
  )
    throw new Error('Header không đúng template Questions.')
  const rows = []
  for (let n = 2; n <= sheet.rowCount; n++) {
    const raw = {},
      errors = []
    headers.forEach((key, i) => {
      try {
        raw[key] = cellText(sheet.getRow(n).getCell(i + 1))
      } catch (e) {
        raw[key] = ''
        errors.push(`${key}: ${e.message}`)
      }
    })
    if (errors.length || Object.values(raw).some((v) => v.trim()))
      rows.push({ number: n, raw, parseErrors: errors })
  }
  return rows
}
export function safeExportText(value) {
  const text = String(value ?? '')
  // eslint-disable-next-line no-control-regex -- Excel formula protection includes leading controls.
  return /^[\s\u0000-\u001f]*[=+@-]/u.test(text) ? `'${text}` : text
}
export async function createTemplate() {
  const book = new ExcelJS.Workbook(),
    sheet = book.addWorksheet('Questions')
  sheet.addRow(headers)
  sheet.addRow([
    'single_choice',
    '',
    'easy',
    1,
    '2 + 2 = ?',
    '3',
    '4',
    '',
    '',
    '',
    '',
    '',
    '',
    'B',
    '2 + 2 = 4',
    'FALSE',
  ])
  sheet.getRow(1).font = { bold: true }
  sheet.columns.forEach((column) => {
    column.width = 22
  })
  sheet.views = [{ state: 'frozen', ySplit: 1 }]
  const help = book.addWorksheet('Instructions')
  ;[
    'Tối đa 2 MB / 500 dòng. Chỉ .xlsx; không formula/macro/hyperlink. Xóa dòng ví dụ trước khi nhập.',
    'type: single_choice, multiple_choice, true_false, fill_blank. difficulty: easy, medium, hard. points: số nguyên 1–100.',
    'topic_slug: slug chủ đề thuộc môn của ngân hàng; để trống nếu chưa phân loại.',
    'correct_answer: B (single); A,C (multiple); TRUE/FALSE; fill dùng | giữa các đáp án chấp nhận.',
    'Fill chứa dấu |: dùng \\|; dấu \\: dùng \\\\. case_sensitive: TRUE/FALSE, mặc định FALSE.',
    'Single 2–6 phương án; multiple 3–8 với >=2 đáp án đúng và >=1 sai. Không bỏ trống giữa các option.',
    'Import văn bản thuần. Có thể sửa các dòng lỗi trong preview hoặc xác nhận bỏ qua. Mỗi batch 50 dòng, retry giữ nguyên batch ID.',
  ].forEach((line) => help.addRow([line]))
  help.getColumn(1).width = 120
  return book.xlsx.writeBuffer()
}
export async function exportWorkbook(columns, rows, title = 'Results') {
  return exportWorkbookSheets([{ columns, rows, title }])
}
export async function exportWorkbookSheets(sheets) {
  const book = new ExcelJS.Workbook()
  for (const {
    title,
    columns,
    rows,
    headerRows = [1],
    columnFormats = {},
  } of sheets) {
    const sheet = book.addWorksheet(title)
    sheet.addRow(columns)
    rows.forEach((row) =>
      sheet.addRow(
        row.map((value) =>
          typeof value === 'number' ? value : safeExportText(value),
        ),
      ),
    )
    sheet.columns.forEach((column) => {
      column.width = 24
    })
    for (const rowNumber of headerRows) {
      sheet.getRow(rowNumber).font = { bold: true }
    }
    for (const [column, format] of Object.entries(columnFormats)) {
      sheet.getColumn(Number(column)).numFmt = format
    }
  }
  return book.xlsx.writeBuffer()
}
export function downloadWorkbook(buffer, filename) {
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

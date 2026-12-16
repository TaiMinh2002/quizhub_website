import { headers } from './importFormat'

export function parseCsv(source) {
  const text = source.replace(/^\uFEFF/, '')
  const records = []
  let cells = []
  let cell = ''
  let inside = false
  let closed = false

  function pushCell() {
    cells.push(cell)
    if (cells.length > headers.length)
      throw new Error('Tệp CSV có quá nhiều cột.')
    cell = ''
    closed = false
  }

  function pushRow() {
    pushCell()
    records.push(cells)
    if (records.length > 501)
      throw new Error('Chỉ nhận tối đa 500 dòng dữ liệu.')
    cells = []
  }

  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (inside) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') {
        inside = false
        closed = true
      } else cell += char
    } else if (char === ',') {
      pushCell()
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++
      pushRow()
    } else if (char === '"' && !cell && !closed) {
      inside = true
    } else {
      if (closed || char === '"')
        throw new Error('Dấu ngoặc kép trong CSV chưa hợp lệ.')
      cell += char
    }
  }
  if (inside) throw new Error('Dấu ngoặc kép trong CSV chưa được đóng.')
  if (cell || cells.length || closed) pushRow()
  const columns = records.shift()?.map((cell) => cell.trim()) ?? []
  if (
    headers.slice(0, -1).some((name, index) => columns[index] !== name) ||
    (columns[headers.length - 1] &&
      columns[headers.length - 1] !== 'case_sensitive')
  )
    throw new Error('Header CSV cần khớp với các cột trong template Questions.')
  return records.flatMap((row, index) =>
    row.some((value) => value.trim())
      ? [
          {
            number: index + 2,
            raw: Object.fromEntries(
              headers.map((name, column) => [name, row[column] ?? '']),
            ),
            parseErrors: [],
          },
        ]
      : [],
  )
}

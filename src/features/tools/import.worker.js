import { parseWorkbook } from './workbook'
self.onmessage = async (event) => {
  try {
    self.postMessage({ rows: await parseWorkbook(event.data) })
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}

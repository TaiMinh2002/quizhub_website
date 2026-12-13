import { rpc } from '../../lib/rpc'
export const classroomRpc = (name, params) => rpc(name, params)
export const resultParams = (id, filters, offset = 0, limit = 24) => ({
  p_assignment_id: id,
  p_offset: offset,
  p_limit: limit,
  p_status: filters.status || null,
  p_search: filters.search || '',
  p_include_removed: Boolean(filters.includeRemoved),
})
export const gradeColumns = [
  'Tên hiển thị',
  'Thành viên',
  'Trạng thái',
  'Số lượt',
  'Điểm cao nhất /10',
  'Thời gian (giây)',
  'Ngày kết thúc',
]
export const gradeRow = (row) => [
  row.display_name,
  row.membership_active ? 'Còn hiệu lực' : 'Đã loại',
  gradeStatuses[row.status] || row.status,
  Number(row.attempt_count),
  row.best_score == null ? '' : Number(row.best_score),
  row.duration_seconds ?? '',
  row.finished_at || '',
]
export const gradeStatuses = {
  not_started: 'Chưa làm',
  in_progress: 'Đang làm',
  pending_finalization: 'Hết hạn chưa chốt',
  completed: 'Đã hoàn thành',
}

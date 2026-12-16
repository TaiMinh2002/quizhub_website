import { SubjectOptions } from '../catalog/SubjectOptions'
import { difficulties } from './schemas'
function localDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}
export function QuizConfigFields({
  config,
  onChange,
  taxonomy,
  settings = false,
  lockSubject = false,
  showVisibility = true,
}) {
  const field = (name, value) => onChange({ ...config, [name]: value })
  if (!settings)
    return (
      <>
        <label>
          Tên đề
          <input
            required
            minLength={2}
            maxLength={150}
            value={config.title}
            onChange={(event) => field('title', event.target.value)}
          />
        </label>
        <label>
          Mô tả
          <textarea
            maxLength={2000}
            value={config.description}
            onChange={(event) => field('description', event.target.value)}
          />
        </label>
        <label>
          Môn học
          <select
            required
            disabled={lockSubject}
            value={config.subject_id}
            onChange={(event) => field('subject_id', event.target.value)}
          >
            <option value="">Chọn môn học</option>
            <SubjectOptions taxonomy={taxonomy} />
          </select>
        </label>
        <label>
          Độ khó
          <select
            value={config.difficulty}
            onChange={(event) => field('difficulty', event.target.value)}
          >
            {Object.entries(difficulties).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </>
    )
  return (
    <>
      <label>
        Chế độ
        <select
          value={config.mode}
          onChange={(event) =>
            onChange({
              ...config,
              mode: event.target.value,
              duration_seconds:
                event.target.value === 'exam'
                  ? config.duration_seconds || 1800
                  : config.duration_seconds,
            })
          }
        >
          <option value="practice">Luyện tập</option>
          <option value="exam">Thi có thời gian</option>
        </select>
      </label>
      {showVisibility && (
        <QuizVisibility
          value={config.visibility}
          onChange={(value) => field('visibility', value)}
        />
      )}
      <label>
        Thời lượng (giây; để trống nếu luyện tập không giới hạn)
        <input
          type="number"
          min={60}
          max={10800}
          value={config.duration_seconds ?? ''}
          onChange={(event) =>
            field(
              'duration_seconds',
              event.target.value ? Number(event.target.value) : null,
            )
          }
        />
      </label>
      <label>
        Số câu rút ngẫu nhiên mỗi lượt
        <input
          type="number"
          min={1}
          max={100}
          value={config.random_question_count ?? ''}
          onChange={(event) =>
            field(
              'random_question_count',
              event.target.value ? Number(event.target.value) : null,
            )
          }
        />
        <small>
          Để trống để dùng toàn bộ câu. Đề rút câu cần dùng câu độc lập.
        </small>
      </label>
      <label>
        Số lượt tối đa (để trống nếu không giới hạn)
        <input
          type="number"
          min={1}
          max={20}
          value={config.max_attempts ?? ''}
          onChange={(event) =>
            field(
              'max_attempts',
              event.target.value ? Number(event.target.value) : null,
            )
          }
        />
      </label>
      {[
        ['opens_at', 'Mở lúc'],
        ['closes_at', 'Đóng lúc'],
      ].map(([name, label]) => (
        <label key={name}>
          {label} (giờ thiết bị)
          <input
            type="datetime-local"
            value={localDateTime(config[name])}
            onChange={(event) => {
              if (!event.target.value) field(name, null)
              else {
                const date = new Date(event.target.value)
                if (!Number.isNaN(date.getTime()))
                  field(name, date.toISOString())
              }
            }}
          />
        </label>
      ))}
      <label>
        Công bố lời giải
        <select
          value={config.review_policy}
          onChange={(event) => field('review_policy', event.target.value)}
        >
          <option value="immediate">Sau khi nộp</option>
          <option value="after_close">Sau thời điểm đóng chung</option>
          <option value="score_only">Chỉ điểm tổng</option>
        </select>
      </label>
      <label>
        Điểm đạt (/10)
        <input
          type="number"
          min={0}
          max={10}
          step={0.01}
          value={config.passing_score}
          onChange={(event) =>
            field('passing_score', Number(event.target.value))
          }
        />
      </label>
      {[
        ['shuffle_questions', 'Xáo trộn câu/nhóm khi thi'],
        ['shuffle_options', 'Xáo trộn phương án'],
        [
          'leaderboard_enabled',
          'Cho phép bảng xếp hạng opt-in khi chức năng được mở',
        ],
        ['allow_report', 'Cho phép báo cáo nội dung khi chức năng được mở'],
      ].map(([name, label]) => (
        <label className="checkbox-label" key={name}>
          <input
            type="checkbox"
            checked={config[name]}
            onChange={(event) => field(name, event.target.checked)}
          />
          {label}
        </label>
      ))}
    </>
  )
}

export function QuizVisibility({ value, onChange }) {
  return (
    <label>
      Quyền truy cập
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="private">Riêng tư</option>
        <option value="unlisted">Chia sẻ bằng mã</option>
        <option value="public">Công khai</option>
      </select>
    </label>
  )
}

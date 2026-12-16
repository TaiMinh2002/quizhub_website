import { QueryState } from '../community/QueryState'
import { useCreatorQuery } from './useCreator'

const formatNumber = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 2,
})
const score = (value) =>
  value == null ? '—' : `${formatNumber.format(value)}/10`

export function CodeSubmissionStats({ quizId, filters }) {
  const query = useCreatorQuery(
    ['code-submission-stats', quizId, filters],
    'get_code_submission_stats',
    { p_quiz_id: quizId, ...filters },
  )
  return (
    <section
      className="study-panel submission-stats"
      aria-labelledby="submission-stats-title"
    >
      <h2 id="submission-stats-title">Thống kê bài nộp</h2>
      <QueryState query={query}>
        {(data) => (
          <>
            <dl className="submission-stats-metrics">
              <div>
                <dt>Số lượt nộp</dt>
                <dd>{formatNumber.format(data.submission_count)}</dd>
              </div>
              <div>
                <dt>Điểm trung bình</dt>
                <dd>{score(data.average_score)}</dd>
              </div>
              <div>
                <dt>Điểm cao nhất</dt>
                <dd>{score(data.max_score)}</dd>
              </div>
              <div>
                <dt>Điểm thấp nhất</dt>
                <dd>{score(data.min_score)}</dd>
              </div>
            </dl>
            <h3>Tỷ lệ đúng từng câu</h3>
            {data.versions.length ? (
              <>
                <p>
                  Số lượt trả lời đúng chia cho số lượt nhận được câu đó. Câu bỏ
                  trống cũng tính vào tổng lượt nộp.
                </p>
                {data.versions.map((version, index) => (
                  <details key={version.version_no} open={index === 0}>
                    <summary>
                      Phiên bản {version.version_no} ·{' '}
                      {formatNumber.format(version.submission_count)} lượt nộp
                    </summary>
                    <table
                      aria-label={`Tỷ lệ đúng theo câu, phiên bản ${version.version_no}`}
                    >
                      <thead>
                        <tr>
                          <th scope="col">Câu hỏi</th>
                          <th scope="col">Số lượt đúng</th>
                          <th scope="col">Tỷ lệ đúng</th>
                        </tr>
                      </thead>
                      <tbody>
                        {version.questions.map((question) => (
                          <tr key={question.position}>
                            <th scope="row">Câu {question.position}</th>
                            <td>
                              {formatNumber.format(question.correct_count)} /{' '}
                              {formatNumber.format(
                                question.shown_count ??
                                  version.submission_count,
                              )}
                            </td>
                            <td>
                              {question.correct_percent === null
                                ? '—'
                                : formatNumber.format(
                                    question.correct_percent,
                                  ) + '%'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                ))}
              </>
            ) : (
              <p>Chưa có lượt nộp để tính tỷ lệ đúng.</p>
            )}
          </>
        )}
      </QueryState>
    </section>
  )
}

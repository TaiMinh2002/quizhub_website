import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useCommunityQuery } from '../community/useCommunity'
import { QueryState, Pager } from '../community/QueryState'
import { getTaxonomy } from '../catalog/api'
import { QuestionPreview } from '../../components/quiz/QuestionPreview'
import { AnswerInput } from '../exam/AnswerInput'
import { drillCorrect } from './drill'
import { ReportForm } from '../community/ReportForm'
function DrillCard({ item, index }) {
  const [response, setResponse] = useState(null),
    [checked, setChecked] = useState(false)
  return (
    <article className="list-card">
      <p>
        {item.quiz_title} · {item.topic_label || 'Chưa gán chủ đề'}
      </p>
      <QuestionPreview
        question={item}
        group={item.group}
        index={index}
        showAnswer={checked}
        answerLabel="Đáp án đã được công bố và lời giải"
      />
      <AnswerInput
        item={item}
        value={{ response }}
        onChange={(value) => {
          setResponse(value)
          setChecked(false)
        }}
      />
      <button
        className="button button-secondary"
        onClick={() => setChecked(true)}
      >
        Kiểm tra luyện tập
      </button>
      {checked && (
        <p role="status">
          {drillCorrect(item, response) ? 'Đúng' : 'Chưa đúng'} · Phản hồi luyện
          tập, không ghi điểm chính thức.
        </p>
      )}
      <ReportForm quizId={item.quiz_id} itemId={item.id} />
    </article>
  )
}
export default function DrillPage() {
  const [page, setPage] = useState(0),
    [subject, setSubject] = useState(''),
    [topic, setTopic] = useState('')
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const query = useCommunityQuery('list_wrong_questions', {
    p_offset: page * 24,
    p_limit: 24,
    p_subject_id: subject || null,
    p_topic_id: topic || null,
  })
  return (
    <section>
      <h1>Ôn câu từng làm sai</h1>
      <p>
        Chỉ gồm nội dung đã được phép công bố từ lịch sử của bạn, gộp trùng theo
        câu trong version. Luyện tập tại đây không tạo lượt thi và không thay
        đổi kết quả cũ.
      </p>
      <div className="field-grid">
        <label>
          Môn học
          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value)
              setTopic('')
              setPage(0)
            }}
          >
            <option value="">Tất cả môn</option>
            {taxonomy.data?.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Chủ đề
          <select
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả chủ đề</option>
            {taxonomy.data?.topics
              .filter((t) => !subject || t.subject_id === subject)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      {taxonomy.isError && (
        <p role="alert">
          Không tải được bộ lọc.{' '}
          <button onClick={() => taxonomy.refetch()}>Thử lại</button>
        </p>
      )}
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && <p>Chưa có câu sai đã công bố phù hợp bộ lọc.</p>}
            {data.map((item, i) => (
              <DrillCard key={item.id} item={item} index={page * 24 + i} />
            ))}
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}

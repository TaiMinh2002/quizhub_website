import { SubjectOptions } from '../catalog/SubjectOptions'
import { StudyHeader, StudyEmpty } from '../../components/layout/StudyUI'
import { Link } from 'react-router-dom'
import { Brain, CheckCheck, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useCommunityQuery } from '../community/useCommunity'
import { QueryState, Pager } from '../community/QueryState'
import { getTaxonomy, useTopics } from '../catalog/api'
import { QuestionPreview } from '../../components/quiz/QuestionPreview'
import { AnswerInput } from '../exam/AnswerInput'
import { drillCorrect } from './drill'
import { ReportForm } from '../community/ReportForm'
function DrillCard({ item, index }) {
  const [response, setResponse] = useState(null),
    [checked, setChecked] = useState(false)
  return (
    <article className="study-panel drill-card">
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
      <button className="button" onClick={() => setChecked(true)}>
        <CheckCheck size={18} /> Kiểm tra luyện tập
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
  const topics = useTopics(subject)
  const query = useCommunityQuery('list_wrong_questions', {
    p_offset: page * 24,
    p_limit: 24,
    p_subject_id: subject || null,
    p_topic_id: topic || null,
  })
  return (
    <section>
      <StudyHeader
        art="review"
        title="Ôn câu từng làm sai"
        description="Luyện lại các câu đã công bố đáp án. Kết quả cũ và số lượt thi của bạn được giữ nguyên."
      />
      <div className="study-panel field-grid drill-filters">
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
            <SubjectOptions taxonomy={taxonomy.data} />
          </select>
        </label>
        <label>
          Chủ đề
          <select
            disabled={!subject}
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả chủ đề</option>
            {topics.data?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {(topic || subject) && (
          <button
            className="reset-link"
            onClick={() => {
              setPage(0)
              setSubject('')
              setTopic('')
            }}
          >
            <RotateCcw size={15} />
            Xóa bộ lọc
          </button>
        )}
      </div>
      {(taxonomy.isError || topics.isError) && (
        <p role="alert">
          Không tải được bộ lọc.{' '}
          <button
            onClick={() => (taxonomy.isError ? taxonomy : topics).refetch()}
          >
            Thử lại
          </button>
        </p>
      )}
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && (
              <StudyEmpty icon={Brain} title="Chưa có câu cần ôn">
                <p>
                  {topic || subject
                    ? 'Chưa có câu sai đã công bố phù hợp bộ lọc.'
                    : 'Các câu bạn làm sai sẽ xuất hiện ở đây sau khi đáp án được công bố.'}
                </p>
                <Link className="button button-secondary" to="/history">
                  Xem lịch sử làm bài
                </Link>
              </StudyEmpty>
            )}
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

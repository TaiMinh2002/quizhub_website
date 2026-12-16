import { StudyHeader, StudyEmpty } from '../../components/layout/StudyUI'
import { Pager } from '../community/QueryState'
import {
  BarChart3,
  ClipboardList,
  ExternalLink,
  FilePenLine,
  Plus,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../../lib/errors'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { useCreatorQuery } from './useCreator'

const phases = {
  draft: 'Bản nháp',
  published: 'Đã xuất bản',
  archived: 'Đã lưu trữ',
}
const access = {
  private: 'Riêng tư',
  public: 'Công khai',
  unlisted: 'Chia sẻ bằng mã',
}

export default function QuizzesPage() {
  const [page, setPage] = useState(0)
  const query = useCreatorQuery(['quizzes', page], 'list_my_quizzes', {
    p_offset: page * 24,
    p_limit: 24,
  })
  return (
    <section>
      <StudyHeader
        art="quizzes"
        title="Đề thi của tôi"
        description="Quản lý bản nháp, đề đã xuất bản và kết quả làm bài."
      >
        <Link className="button" to="/creator/quizzes/new">
          <Plus size={18} />
          Tạo đề mới
        </Link>
      </StudyHeader>
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
        />
      ) : !query.data.length ? (
        <StudyEmpty icon={ClipboardList} title="Chưa có đề thi">
          <p>Bắt đầu bằng cách soạn hoặc nhập câu hỏi cho môn học của bạn.</p>
          <Link className="button button-secondary" to="/creator/banks">
            Mở ngân hàng câu hỏi
          </Link>
        </StudyEmpty>
      ) : (
        query.data.map((quiz) => (
          <article className="study-panel quiz-row" key={quiz.id}>
            <span className="study-icon">
              <FilePenLine />
            </span>
            <div>
              <h2>
                <Link to={`/creator/quizzes/${quiz.id}/edit`}>
                  {quiz.title}
                </Link>
              </h2>
              <p>
                <span
                  className="study-tag"
                  data-tone={quiz.lifecycle === 'published' ? 'green' : 'blue'}
                >
                  {phases[quiz.lifecycle]}
                </span>{' '}
                {access[quiz.visibility]} · Lần sửa {quiz.revision}
              </p>
            </div>
            <div className="quiz-links">
              <Link to={`/creator/quizzes/${quiz.id}/results`}>
                <BarChart3 size={16} /> Thống kê và xuất dữ liệu
              </Link>
              {quiz.current_version_id && (
                <Link to={`/creator/quizzes/${quiz.id}/submissions`}>
                  Bài nộp qua mã đề
                </Link>
              )}
              {quiz.current_version_id && quiz.lifecycle === 'published' && (
                <Link to={`/quiz/${quiz.id}`}>
                  <ExternalLink size={16} /> Xem thông tin đã xuất bản
                </Link>
              )}
            </div>
          </article>
        ))
      )}
      <Pager page={page} setPage={setPage} count={query.data?.length ?? 0} />
    </section>
  )
}

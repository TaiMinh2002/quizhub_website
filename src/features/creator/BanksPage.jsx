import { SubjectOptions } from '../catalog/SubjectOptions'
import { StudyHeader, StudyEmpty } from '../../components/layout/StudyUI'
import { Pager } from '../community/QueryState'
import { ChevronRight, FolderOpen, Library, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getTaxonomy } from '../catalog/api'
import { rpc } from '../../lib/rpc'
import { Button } from '../../components/ui/Button'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { errorMessage } from '../../lib/errors'
import { useCreatorQuery, useCreatorAction } from './useCreator'
export default function BanksPage() {
  const [page, setPage] = useState(0),
    [archived, setArchived] = useState(false)
  const [title, setTitle] = useState(''),
    [description, setDescription] = useState(''),
    [subject, setSubject] = useState('')
  const query = useCreatorQuery(
    ['banks', page, archived],
    'list_my_question_banks',
    { p_offset: page * 24, p_limit: 24, p_archived: archived },
  )
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const action = useCreatorAction()
  async function create(event) {
    event.preventDefault()
    const result = await action.run(() =>
      rpc('create_question_bank', {
        p_title: title,
        p_description: description,
        p_subject_id: subject,
      }),
    )
    if (result.ok) {
      setTitle('')
      setDescription('')
      setPage(0)
      setArchived(false)
      action.setMessage('Đã tạo ngân hàng.')
    }
  }
  return (
    <section>
      <StudyHeader
        art="banks"
        title="Ngân hàng câu hỏi"
        description="Sắp xếp câu hỏi theo môn học để dùng lại trong nhiều đề thi."
      />
      <div className="banks-grid">
        <form className="study-panel bank-form" onSubmit={create}>
          <h2>
            <Library />
            Tạo ngân hàng
          </h2>
          {taxonomy.isError && (
            <ErrorState
              message={errorMessage(taxonomy.error)}
              onRetry={() => taxonomy.refetch()}
            />
          )}
          <label>
            Tên ngân hàng
            <input
              required
              minLength={2}
              maxLength={150}
              placeholder="Ví dụ: Đại số lớp 10"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            Môn học
            <select
              required
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            >
              <option value="">Chọn môn học</option>
              <SubjectOptions taxonomy={taxonomy.data} />
            </select>
          </label>
          <label>
            Mô tả
            <textarea
              maxLength={1000}
              placeholder="Nội dung hoặc mục tiêu ôn tập"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <Button disabled={action.busy || !taxonomy.data}>
            <Plus size={17} /> Tạo ngân hàng
          </Button>
          <p role="status">{action.message}</p>
        </form>
        <div className="bank-list">
          <h2>Kho của bạn</h2>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={archived}
              onChange={(event) => {
                setArchived(event.target.checked)
                setPage(0)
              }}
            />
            Xem ngân hàng đã lưu trữ
          </label>
          {query.isPending ? (
            <Skeleton />
          ) : query.isError ? (
            <ErrorState
              message={errorMessage(query.error)}
              onRetry={() => query.refetch()}
            />
          ) : !query.data.length ? (
            <StudyEmpty
              icon={FolderOpen}
              title={
                archived ? 'Chưa có ngân hàng đã lưu trữ' : 'Chưa có ngân hàng'
              }
            >
              {!archived && (
                <p>Tạo ngân hàng đầu tiên để bắt đầu soạn câu hỏi.</p>
              )}
            </StudyEmpty>
          ) : (
            query.data.map((bank) => (
              <article className="study-panel bank-row" key={bank.id}>
                <span className="study-icon">
                  <FolderOpen size={22} />
                </span>
                <div>
                  <h2>
                    <Link to={`/creator/banks/${bank.id}`}>{bank.title}</Link>
                  </h2>
                  <p>{bank.description}</p>
                  <span>
                    {
                      taxonomy.data?.subjects.find(
                        (subject) => subject.id === bank.subject_id,
                      )?.name
                    }
                  </span>
                </div>
                <ChevronRight size={18} />
              </article>
            ))
          )}
          <Pager
            page={page}
            setPage={setPage}
            count={query.data?.length ?? 0}
          />
        </div>
      </div>
    </section>
  )
}

import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useTopics } from '../catalog/api'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'
import { useCreatorAction, useCreatorQuery } from './useCreator'
import { QuestionEditor } from './QuestionEditor'
import { GroupEditor } from './GroupEditor'
import { questionTypes, difficulties } from './schemas'
import { ContentBlocks } from '../../components/quiz/ContentBlocks'
function BankSettings({ bank, onSave, busy }) {
  const [title, setTitle] = useState(bank.title),
    [description, setDescription] = useState(bank.description)
  return (
    <details>
      <summary>Sửa thông tin ngân hàng</summary>
      <form
        className="form-panel"
        onSubmit={(event) => {
          event.preventDefault()
          void onSave(title, description)
        }}
      >
        <label>
          Tên ngân hàng
          <input
            required
            minLength={2}
            maxLength={150}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label>
          Mô tả
          <textarea
            maxLength={1000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>
        <Button disabled={busy}>Lưu thông tin</Button>
      </form>
    </details>
  )
}
export default function BankPage() {
  const { id } = useParams()
  const bank = useCreatorQuery(['bank', id], 'get_my_question_bank', {
    p_bank_id: id,
  })
  const [page, setPage] = useState(0),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState(''),
    [type, setType] = useState(''),
    [difficulty, setDifficulty] = useState(''),
    [topic, setTopic] = useState('')
  const questions = useCreatorQuery(
    ['questions', id, page, filter, type, difficulty, topic],
    'list_my_questions',
    {
      p_bank_id: id,
      p_offset: page * 24,
      p_limit: 24,
      p_search: filter,
      p_type: type || null,
      p_difficulty: difficulty || null,
      p_topic_id: topic || null,
    },
  )
  const topicQuery = useTopics(bank.data?.bank.subject_id)
  const [editing, setEditing] = useState(null),
    [editingGroup, setEditingGroup] = useState(null),
    [confirm, setConfirm] = useState(null)
  const action = useCreatorAction()
  if (bank.isPending) return <Skeleton />
  if (bank.isError)
    return (
      <ErrorState
        message={errorMessage(bank.error)}
        onRetry={() => bank.refetch()}
      />
    )
  const { bank: details, groups } = bank.data
  const topics = topicQuery.data || []
  async function saveQuestion(payload) {
    const result = await action.run(() =>
      rpc('save_question', {
        p_bank_id: id,
        p_question_id: editing.id || null,
        p_payload: payload,
        p_expected_revision: editing.revision || null,
      }),
    )
    if (result.ok) {
      setEditing(null)
      action.setMessage('Đã lưu câu hỏi.')
    }
  }
  async function saveGroup(title, blocks) {
    const result = await action.run(() =>
      rpc('save_question_group', {
        p_bank_id: id,
        p_group_id: editingGroup.id || null,
        p_title: title,
        p_blocks: blocks,
        p_expected_revision: editingGroup.revision || null,
      }),
    )
    if (result.ok) {
      setEditingGroup(null)
      action.setMessage('Đã lưu nhóm đọc hiểu.')
    }
  }
  async function archive() {
    if (action.busy) return
    const result = await action.run(() =>
      rpc(
        confirm.kind === 'bank'
          ? 'archive_question_bank'
          : confirm.kind === 'group'
            ? 'archive_question_group'
            : 'archive_question',
        {
          [confirm.kind === 'bank'
            ? 'p_bank_id'
            : confirm.kind === 'group'
              ? 'p_group_id'
              : 'p_question_id']: confirm.id,
        },
      ),
    )
    if (result.ok) {
      setConfirm(null)
      setEditing(null)
      setEditingGroup(null)
      action.setMessage(
        'Đã lưu trữ nguồn. Các version đã xuất bản vẫn được giữ.',
      )
    }
  }
  return (
    <section>
      <Link to="/creator/banks">← Ngân hàng của tôi</Link>
      <h1>{details.title}</h1>
      <p>{details.description}</p>
      {details.archived_at ? (
        <EmptyState title="Ngân hàng đã lưu trữ">
          Bạn có thể xem nội dung; không thể thêm hoặc sửa nguồn này.
        </EmptyState>
      ) : (
        <>
          <BankSettings
            key={details.revision}
            bank={details}
            busy={action.busy}
            onSave={(title, description) =>
              action.run(() =>
                rpc('update_question_bank', {
                  p_bank_id: id,
                  p_title: title,
                  p_description: description,
                  p_expected_revision: details.revision,
                }),
              )
            }
          />
          <div className="hero-actions">
            <Link
              className="button button-secondary"
              to={`/creator/banks/${id}/import`}
            >
              Nhập Excel
            </Link>
            <Button onClick={() => setEditing({})}>Thêm câu hỏi</Button>
            <Button variant="secondary" onClick={() => setEditingGroup({})}>
              Tạo nhóm đọc hiểu
            </Button>
            <Button
              variant="secondary"
              onClick={() => setConfirm({ kind: 'bank', id })}
            >
              Lưu trữ ngân hàng
            </Button>
          </div>
        </>
      )}
      <p role="status">{action.message}</p>
      {topicQuery.isError && (
        <ErrorState
          message="Chưa tải được danh sách chủ đề."
          onRetry={() => topicQuery.refetch()}
        />
      )}
      {editing && !details.archived_at && (
        <QuestionEditor
          key={editing.id || 'new'}
          question={editing.id ? editing : null}
          topics={topics}
          groups={groups}
          onSave={saveQuestion}
          onCancel={() => setEditing(null)}
          busy={action.busy}
        />
      )}
      {editingGroup && !details.archived_at && (
        <GroupEditor
          key={editingGroup.id || 'new'}
          group={editingGroup.id ? editingGroup : null}
          onSave={saveGroup}
          onCancel={() => setEditingGroup(null)}
          busy={action.busy}
        />
      )}
      <details className="list-card">
        <summary>Nhóm đọc hiểu ({groups.length})</summary>
        {groups.map((group) => (
          <article className="list-card" key={group.id}>
            <h3>{group.title}</h3>
            <ContentBlocks blocks={group.passage_blocks} />
            {!details.archived_at && (
              <div className="hero-actions">
                <Button
                  variant="secondary"
                  onClick={() => setEditingGroup(group)}
                >
                  Sửa nhóm
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setConfirm({ kind: 'group', id: group.id })}
                >
                  Lưu trữ nhóm
                </Button>
              </div>
            )}
          </article>
        ))}
      </details>
      <form
        className="search-row"
        onSubmit={(event) => {
          event.preventDefault()
          setPage(0)
          setFilter(search)
        }}
      >
        <label>
          Tìm câu hỏi
          <input
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <Button>Tìm</Button>
      </form>
      <div className="field-grid">
        <label>
          Lọc loại câu
          <select
            value={type}
            onChange={(event) => {
              setType(event.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả loại</option>
            {Object.entries(questionTypes).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Lọc độ khó
          <select
            value={difficulty}
            onChange={(event) => {
              setDifficulty(event.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả</option>
            {Object.entries(difficulties).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Lọc chủ đề
          <select
            value={topic}
            onChange={(event) => {
              setTopic(event.target.value)
              setPage(0)
            }}
          >
            <option value="">Tất cả chủ đề</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {questions.isPending ? (
        <Skeleton />
      ) : questions.isError ? (
        <ErrorState
          message={errorMessage(questions.error)}
          onRetry={() => questions.refetch()}
        />
      ) : questions.data.length ? (
        questions.data.map((question) => (
          <article className="list-card" key={question.id}>
            <p>
              {questionTypes[question.type]} ·{' '}
              {difficulties[question.difficulty]} · {question.points} điểm
            </p>
            <ContentBlocks blocks={question.content.blocks} />
            {!details.archived_at && (
              <div className="hero-actions">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setEditing(question)
                    action.setMessage('')
                  }}
                >
                  Sửa câu hỏi
                </Button>
                <Button
                  variant="secondary"
                  onClick={() =>
                    setConfirm({ kind: 'question', id: question.id })
                  }
                >
                  Lưu trữ câu hỏi
                </Button>
              </div>
            )}
          </article>
        ))
      ) : (
        <EmptyState title="Chưa có câu hỏi phù hợp">
          Thêm câu hỏi hoặc thay đổi bộ lọc.
        </EmptyState>
      )}
      <div className="hero-actions">
        <Button
          variant="secondary"
          disabled={!page}
          onClick={() => setPage(page - 1)}
        >
          Trang trước
        </Button>
        <Button
          variant="secondary"
          disabled={!questions.data || questions.data.length < 24}
          onClick={() => setPage(page + 1)}
        >
          Trang sau
        </Button>
      </div>
      <ConfirmDialog
        open={Boolean(confirm)}
        title="Lưu trữ nguồn này?"
        onCancel={() => {
          if (!action.busy) setConfirm(null)
        }}
        onConfirm={archive}
      >
        <p>
          Nguồn sẽ không được dùng để xuất bản mới. Version và lịch sử cũ được
          giữ lại.
        </p>
      </ConfirmDialog>
    </section>
  )
}

import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getTaxonomy, useTopics } from '../catalog/api'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { ErrorState, Skeleton } from '../../components/feedback/States'
import { QuestionPreview } from '../../components/quiz/QuestionPreview'
import { ContentBlocks } from '../../components/quiz/ContentBlocks'
import { useCreatorAction, useCreatorQuery } from './useCreator'
import { QuizConfigFields } from './QuizConfigFields'
import { configSchema, moveQuestionBlock, dropQuestionBlock } from './schemas'
import { GeneratorPanel } from '../tools/GeneratorPanel'
import { PublishedQuizAssignment } from '../classroom/PublishedQuizAssignment'
import { ShareCode } from './ShareCode'
function Editor({ initial, onReload }) {
  const quizId = initial.quiz.id
  const [config, setConfig] = useState(initial.config),
    [items, setItems] = useState(initial.items),
    [groups, setGroups] = useState(initial.groups),
    [revision, setRevision] = useState(initial.revision)
  const [step, setStep] = useState(1),
    [bankId, setBankId] = useState(''),
    [page, setPage] = useState(0),
    [issues, setIssues] = useState([]),
    [confirm, setConfirm] = useState(null)
  const [signature, setSignature] = useState(
    JSON.stringify({
      config: initial.config,
      items: initial.items.map((item) => ({
        question_id: item.id,
        points_override: item.points_override ?? null,
      })),
    }),
  )
  const action = useCreatorAction()
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const topics = useTopics(step === 2 ? config.subject_id : null)
  const banks = useCreatorQuery(['banks-picker'], 'list_my_question_banks', {
    p_limit: 50,
  })
  const bank = useCreatorQuery(
    ['picker-bank', bankId],
    'get_my_question_bank',
    { p_bank_id: bankId },
    Boolean(bankId),
  )
  const questions = useCreatorQuery(
    ['picker-questions', bankId, page],
    'list_my_questions',
    { p_bank_id: bankId, p_offset: page * 24, p_limit: 24 },
    Boolean(bankId),
  )
  const serializedItems = items.map((item) => ({
    question_id: item.id,
    points_override: item.points_override ?? null,
  }))
  const dirty = signature !== JSON.stringify({ config, items: serializedItems })
  const archived =
    initial.quiz.lifecycle === 'archived' ||
    initial.quiz.moderation_status === 'hidden'
  function validate() {
    const result = configSchema.safeParse(config)
    const errors = result.success
      ? []
      : result.error.issues.map((issue) => issue.message)
    if (items.some((item) => item.archived))
      errors.push(
        'Có nguồn đã lưu trữ; hãy loại khỏi draft trước khi xuất bản.',
      )
    setIssues(errors)
    return !errors.length
  }
  async function save(publish = false) {
    if (!validate()) return
    const result = await action.run(async () => {
      const next = await rpc('save_quiz_draft', {
        p_quiz_id: quizId,
        p_config: config,
        p_items: serializedItems,
        p_expected_revision: revision,
      })
      setRevision(next)
      setSignature(JSON.stringify({ config, items: serializedItems }))
      if (publish)
        return rpc('publish_quiz', {
          p_quiz_id: quizId,
          p_expected_revision: next,
        })
      return { revision: next }
    })
    if (result.ok) {
      setRevision(result.data.revision)
      action.setMessage(
        publish
          ? result.data.unchanged
            ? 'Nội dung không đổi; giữ version hiện tại.'
            : 'Đã xuất bản version mới. Mã chia sẻ cũ đã bị thu hồi.'
          : 'Đã lưu draft.',
      )
      setConfirm(null)
    }
  }
  function add(question) {
    if (items.some((item) => item.id === question.id) || items.length >= 100)
      return
    const next = { ...question, points_override: null }
    setItems((previous) => {
      const after = question.group_id
        ? previous.findLastIndex((item) => item.group_id === question.group_id)
        : -1
      if (after < 0) return [...previous, next]
      return [
        ...previous.slice(0, after + 1),
        next,
        ...previous.slice(after + 1),
      ]
    })
    if (bank.data)
      setGroups((previous) => [
        ...previous,
        ...bank.data.groups.filter(
          (group) => !previous.some((old) => old.id === group.id),
        ),
      ])
  }
  async function reload() {
    const latest = await onReload()
    if (latest) {
      setConfig(latest.config)
      setItems(latest.items)
      setGroups(latest.groups)
      setRevision(latest.revision)
      setSignature(
        JSON.stringify({
          config: latest.config,
          items: latest.items.map((item) => ({
            question_id: item.id,
            points_override: item.points_override ?? null,
          })),
        }),
      )
      setConfirm(null)
      setIssues([])
      action.setMessage('Đã tải lại trạng thái server.')
    }
  }
  async function archive() {
    if (action.busy) return
    const result = await action.run(() =>
      rpc('archive_quiz', { p_quiz_id: quizId }),
    )
    if (result.ok) {
      setConfirm(null)
      action.setMessage('Đã lưu trữ đề.')
    }
  }
  return (
    <section>
      <Link to="/creator/quizzes">← Đề của tôi</Link>
      <h1>Trình tạo đề</h1>
      <Link to={`/creator/quizzes/${quizId}/results`}>
        Thống kê và xuất dữ liệu
      </Link>
      <p>
        Revision {revision} ·{' '}
        {dirty ? 'Có thay đổi chưa lưu' : 'Đã đồng bộ draft'} · {items.length}
        /100 câu
      </p>
      <nav className="wizard-steps" aria-label="Các bước tạo đề">
        {['Thông tin', 'Chọn câu hỏi', 'Cấu hình', 'Xem trước'].map(
          (label, index) => (
            <Button
              type="button"
              key={label}
              variant={step === index + 1 ? 'primary' : 'secondary'}
              aria-current={step === index + 1 ? 'step' : undefined}
              onClick={() => setStep(index + 1)}
            >
              {index + 1}. {label}
            </Button>
          ),
        )}
      </nav>
      {archived && (
        <p role="status">
          Đề đã lưu trữ/ẩn. Chỉ có thể xem, không thể chỉnh sửa.
        </p>
      )}
      <fieldset disabled={archived || action.busy} className="wizard-body">
        {step === 1 && (
          <div className="form-panel">
            <QuizConfigFields
              config={config}
              onChange={setConfig}
              taxonomy={taxonomy.data}
              lockSubject={items.length > 0}
            />
            {taxonomy.isError && (
              <ErrorState
                message={errorMessage(taxonomy.error)}
                onRetry={() => taxonomy.refetch()}
              />
            )}
            <p>Muốn đổi môn học, hãy bỏ toàn bộ câu hỏi đang chọn.</p>
          </div>
        )}
        {step === 2 && (
          <div className="taxonomy-grid">
            <div>
              <label>
                Chọn ngân hàng
                <select
                  value={bankId}
                  onChange={(event) => {
                    setBankId(event.target.value)
                    setPage(0)
                  }}
                >
                  <option value="">Chọn ngân hàng cùng môn</option>
                  {banks.data
                    ?.filter((bank) => bank.subject_id === config.subject_id)
                    .map((bank) => (
                      <option value={bank.id} key={bank.id}>
                        {bank.title}
                      </option>
                    ))}
                </select>
              </label>
              <Link
                to="/creator/banks"
                target="_blank"
                rel="noopener noreferrer"
              >
                Quản lý / tạo câu hỏi trong thẻ mới
              </Link>
              {banks.isError && (
                <ErrorState
                  message={errorMessage(banks.error)}
                  onRetry={() => banks.refetch()}
                />
              )}
              {topics.isError && (
                <ErrorState
                  message="Chưa tải được danh sách chủ đề."
                  onRetry={() => topics.refetch()}
                />
              )}
              <GeneratorPanel
                key={bankId}
                quizId={quizId}
                bankId={bankId}
                revision={revision}
                dirty={dirty}
                topics={topics.data || []}
                onReload={reload}
              />
              {bankId &&
                (questions.isPending ? (
                  <Skeleton />
                ) : questions.isError ? (
                  <ErrorState
                    message={errorMessage(questions.error)}
                    onRetry={() => questions.refetch()}
                  />
                ) : (
                  questions.data.map((question) => (
                    <article className="list-card" key={question.id}>
                      <ContentBlocks blocks={question.content.blocks} />
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={
                          items.length >= 100 ||
                          items.some((item) => item.id === question.id) ||
                          (Boolean(question.group_id) &&
                            !bank.data?.groups.some(
                              (group) => group.id === question.group_id,
                            ))
                        }
                        onClick={() => add(question)}
                      >
                        Thêm vào đề
                      </Button>
                    </article>
                  ))
                ))}
              {bank.isError && (
                <ErrorState
                  message={errorMessage(bank.error)}
                  onRetry={() => bank.refetch()}
                />
              )}
              {bankId && (
                <div className="hero-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!page}
                    onClick={() => setPage(page - 1)}
                  >
                    Trang trước
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!questions.data || questions.data.length < 24}
                    onClick={() => setPage(page + 1)}
                  >
                    Trang sau
                  </Button>
                </div>
              )}
            </div>
            <div>
              <h2>Câu đã chọn</h2>
              <p>
                Nhóm đọc hiểu được di chuyển thành một khối. Kéo thả để sắp xếp,
                hoặc dùng nút lên/xuống bằng bàn phím.
              </p>
              {items.map((item, index) => (
                <article
                  className="list-card"
                  key={item.id}
                  onDragOver={(event) => {
                    event.preventDefault()
                    event.dataTransfer.dropEffect = 'move'
                  }}
                  onDrop={(event) => {
                    event.preventDefault()
                    if (archived || action.busy) return
                    const rect = event.currentTarget.getBoundingClientRect()
                    setItems(
                      dropQuestionBlock(
                        items,
                        event.dataTransfer.getData('text/plain'),
                        item.id,
                        event.clientY > rect.top + rect.height / 2,
                      ),
                    )
                  }}
                >
                  <Button
                    type="button"
                    variant="secondary"
                    draggable={!archived && !action.busy}
                    aria-label={`Kéo để sắp xếp câu hoặc nhóm ${index + 1}`}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', item.id)
                      event.dataTransfer.effectAllowed = 'move'
                    }}
                  >
                    ↕ Kéo để sắp xếp
                  </Button>
                  <p>
                    Câu {index + 1}
                    {item.group_id ? ' · Nhóm đọc hiểu' : ''}
                    {item.archived ? ' · Nguồn đã lưu trữ' : ''}
                  </p>
                  <ContentBlocks blocks={item.content.blocks} />
                  <label>
                    Điểm riêng (để trống dùng {item.points} điểm nguồn)
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={item.points_override ?? ''}
                      onChange={(event) =>
                        setItems(
                          items.map((entry, i) =>
                            i === index
                              ? {
                                  ...entry,
                                  points_override: event.target.value
                                    ? Number(event.target.value)
                                    : null,
                                }
                              : entry,
                          ),
                        )
                      }
                    />
                  </label>
                  <div className="hero-actions">
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={!index}
                      onClick={() =>
                        setItems(moveQuestionBlock(items, index, -1))
                      }
                    >
                      Lên
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={index === items.length - 1}
                      onClick={() =>
                        setItems(moveQuestionBlock(items, index, 1))
                      }
                    >
                      Xuống
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        setItems(items.filter((entry) => entry.id !== item.id))
                      }
                    >
                      Bỏ câu
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="form-panel">
            <QuizConfigFields settings config={config} onChange={setConfig} />
          </div>
        )}
        {step === 4 && (
          <>
            <h2>{config.title || 'Đề chưa đặt tên'}</h2>
            <p>{config.description}</p>
            <p>
              {items.length} câu · Tổng{' '}
              {items.reduce(
                (total, item) => total + (item.points_override ?? item.points),
                0,
              )}{' '}
              điểm nguồn
            </p>
            <p>
              Preview của tác giả có đáp án; không tạo lượt thi hoặc gửi điểm.
            </p>
            {items.map((item, index) => (
              <QuestionPreview
                key={item.id}
                question={item}
                index={index}
                showAnswer
                group={
                  item.group_id && items[index - 1]?.group_id !== item.group_id
                    ? groups.find((group) => group.id === item.group_id)
                    : null
                }
              />
            ))}
            {!items.length && (
              <p>Chưa có câu hỏi. Thêm câu ở bước 2 trước khi xuất bản.</p>
            )}
          </>
        )}
      </fieldset>
      {issues.length > 0 && (
        <ul role="alert">
          {issues.map((issue, index) => (
            <li key={index}>{issue}</li>
          ))}
        </ul>
      )}
      <p role="status">{action.message}</p>
      <div className="hero-actions">
        <Button
          type="button"
          disabled={action.busy || archived}
          onClick={() => save()}
        >
          Lưu draft
        </Button>
        <Button
          type="button"
          disabled={action.busy || archived || !items.length}
          onClick={() => {
            if (validate()) setConfirm('publish')
          }}
        >
          Xuất bản version
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={action.busy}
          onClick={() => setConfirm('reload')}
        >
          Tải lại từ server
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={action.busy || archived}
          onClick={() => setConfirm('archive')}
        >
          Lưu trữ đề
        </Button>
      </div>
      {initial.quiz.current_version_id && !archived && (
        <>
          <p>
            <Link to={`/quiz/${quizId}`}>Xem thông tin đề đã xuất bản</Link>
          </p>
          <PublishedQuizAssignment
            key={'assign-' + initial.quiz.current_version_id}
            quizId={quizId}
            versionId={initial.quiz.current_version_id}
          />
          {initial.published_visibility === 'unlisted' && (
            <ShareCode key={initial.quiz.current_version_id} quizId={quizId} />
          )}
        </>
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={
          confirm === 'publish'
            ? 'Xuất bản version bất biến?'
            : confirm === 'reload'
              ? 'Bỏ thay đổi local và tải lại?'
              : 'Lưu trữ đề thi?'
        }
        onCancel={() => {
          if (!action.busy) setConfirm(null)
        }}
        onConfirm={() =>
          confirm === 'publish'
            ? save(true)
            : confirm === 'reload'
              ? reload()
              : archive()
        }
      >
        <p>
          {confirm === 'publish'
            ? 'Đề sẽ sao chép câu hỏi, đáp án, passage và cấu hình. Mọi sửa đổi sau đó cần publish version mới.'
            : confirm === 'reload'
              ? 'Nội dung chưa lưu trên máy sẽ bị bỏ; các xung đột revision được giải quyết bằng cách tải dữ liệu mới từ server.'
              : 'Đề ngừng xuất hiện trong catalog; snapshot cũ được giữ.'}
        </p>
      </ConfirmDialog>
    </section>
  )
}
export default function QuizEditorPage() {
  const { id } = useParams()
  const query = useCreatorQuery(['editor', id], 'get_my_quiz_editor', {
    p_quiz_id: id,
  })
  if (query.isPending) return <Skeleton />
  if (query.isError)
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    )
  return (
    <Editor
      key={id}
      initial={query.data}
      onReload={async () => {
        const result = await query.refetch()
        return result.data
      }}
    />
  )
}

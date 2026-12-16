import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { StudyHeader } from '../../components/layout/StudyUI'
import { ErrorState } from '../../components/feedback/States'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { ContentBlocks } from '../../components/quiz/ContentBlocks'
import { QuestionPreview } from '../../components/quiz/QuestionPreview'
import { Button } from '../../components/ui/Button'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'
import { getTaxonomy, useTopics } from '../catalog/api'
import { PublishedQuizAssignment } from '../classroom/PublishedQuizAssignment'
import { QuestionEditor } from './QuestionEditor'
import { QuizConfigFields, QuizVisibility } from './QuizConfigFields'
import { configSchema, defaultConfig } from './schemas'
import { ShareCode } from './ShareCode'
import { useCreatorAction } from './useCreator'

const accessLabels = {
  private: 'Riêng tư',
  unlisted: 'Chia sẻ bằng mã',
  public: 'Công khai',
}

export default function NewQuizPage() {
  const navigate = useNavigate()
  const taxonomy = useQuery({ queryKey: ['taxonomy'], queryFn: getTaxonomy })
  const action = useCreatorAction()
  const [config, setConfig] = useState(defaultConfig)
  const [questions, setQuestions] = useState([])
  const [editing, setEditing] = useState(null)
  const [preview, setPreview] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [published, setPublished] = useState(null)
  const [issues, setIssues] = useState([])
  const requests = useRef(new Map())
  const previewHeading = useRef(null)
  const topics = useTopics(editing === null ? null : config.subject_id)
  const question = questions[editing]
  useEffect(() => {
    if (preview) previewHeading.current?.focus()
  }, [preview])

  function validate() {
    const result = configSchema.safeParse(config)
    setIssues(
      result.success ? [] : result.error.issues.map((issue) => issue.message),
    )
    return result.success ? result.data : null
  }

  function saveQuestion(data) {
    const entry = { id: question?.id ?? crypto.randomUUID(), data }
    setQuestions((current) =>
      question
        ? current.map((item) => (item.id === entry.id ? entry : item))
        : [...current, entry],
    )
    setEditing(null)
  }

  async function save(publish) {
    if (editing !== null) return
    const validated = validate()
    if (!validated) {
      setConfirm(false)
      setPreview(false)
      return
    }
    const items = questions.map((item) => item.data)
    const result = await action.run(() => {
      if (!items.length) {
        return rpc('create_quiz_draft', { p_config: validated })
      }
      const key = JSON.stringify([validated, items, publish])
      if (!requests.current.has(key)) {
        requests.current.set(key, crypto.randomUUID())
      }
      return rpc('create_quiz_with_questions', {
        p_request_id: requests.current.get(key),
        p_config: validated,
        p_questions: items,
        p_publish: publish,
      })
    })
    setConfirm(false)
    if (result.ok) {
      if (publish) setPublished(result.data)
      else navigate(`/creator/quizzes/${result.data}/edit`)
    }
  }

  return (
    <section className="new-quiz">
      <StudyHeader
        art="quizzes"
        title={published ? 'Đã xuất bản đề' : 'Tạo đề mới'}
      >
        <Link to="/creator/quizzes">
          <ArrowLeft size={16} /> Đề của tôi
        </Link>
      </StudyHeader>
      {published ? (
        <section className="study-panel quick-quiz-panel">
          <h2>{config.title}</h2>
          <p>
            {questions.length} câu · {accessLabels[config.visibility]}
          </p>
          <div className="hero-actions">
            <Link className="button" to={`/quiz/${published}`}>
              Mở đề đã xuất bản
            </Link>
            <Link
              className="button button-secondary"
              to={`/creator/quizzes/${published}/edit`}
            >
              Chỉnh sửa đề
            </Link>
          </div>
          <PublishedQuizAssignment quizId={published} />
          {config.visibility === 'unlisted' && <ShareCode quizId={published} />}
        </section>
      ) : (
        <>
          {preview ? (
            <section
              className="study-panel quick-quiz-panel"
              aria-labelledby="quiz-preview-title"
            >
              <h2 id="quiz-preview-title" ref={previewHeading} tabIndex={-1}>
                Xem trước đề
              </h2>
              <h3>{config.title}</h3>
              {config.description && <p>{config.description}</p>}
              <p>
                {questions.length} câu · {accessLabels[config.visibility]}
              </p>
              {questions.map(({ id, data }, index) => (
                <QuestionPreview
                  key={id}
                  question={data}
                  index={index}
                  showAnswer
                />
              ))}
            </section>
          ) : (
            <>
              <fieldset
                className="study-panel quick-quiz-panel"
                disabled={action.busy}
              >
                <legend>Thông tin đề</legend>
                {taxonomy.isError && (
                  <ErrorState
                    message={errorMessage(taxonomy.error)}
                    onRetry={() => taxonomy.refetch()}
                  />
                )}
                <div className="quick-quiz-fields">
                  <QuizConfigFields
                    config={config}
                    onChange={setConfig}
                    taxonomy={taxonomy.data}
                  />
                  <QuizVisibility
                    value={config.visibility}
                    onChange={(visibility) =>
                      setConfig({ ...config, visibility })
                    }
                  />
                </div>
                <details>
                  <summary>Cài đặt bài làm</summary>
                  <div className="form-panel">
                    <QuizConfigFields
                      settings
                      showVisibility={false}
                      config={config}
                      onChange={setConfig}
                    />
                  </div>
                </details>
              </fieldset>
              <section
                className="study-panel quick-quiz-panel"
                aria-labelledby="quick-questions"
              >
                <h2 id="quick-questions">Câu hỏi và đáp án</h2>
                {questions.map(({ id, data }, index) => (
                  <article className="list-card" key={id}>
                    <h3>Câu {index + 1}</h3>
                    <ContentBlocks blocks={data.content.blocks} />
                    <div className="hero-actions">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={action.busy || editing !== null}
                        onClick={() => setEditing(index)}
                      >
                        Sửa câu {index + 1}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={action.busy || editing !== null}
                        onClick={() =>
                          setQuestions((current) =>
                            current.filter((item) => item.id !== id),
                          )
                        }
                      >
                        Bỏ câu {index + 1}
                      </Button>
                    </div>
                  </article>
                ))}
                {editing === null ? (
                  <div className="hero-actions">
                    <Button
                      type="button"
                      disabled={action.busy || questions.length >= 100}
                      onClick={() => setEditing(questions.length)}
                    >
                      Thêm câu hỏi
                    </Button>
                  </div>
                ) : (
                  <QuestionEditor
                    key={question?.id ?? 'new'}
                    question={question && { id: question.id, ...question.data }}
                    topics={topics.data ?? []}
                    groups={[]}
                    busy={action.busy}
                    onCancel={() => setEditing(null)}
                    onSave={saveQuestion}
                    expandedOptions={false}
                    submitLabel={question ? 'Cập nhật câu hỏi' : 'Thêm vào đề'}
                  />
                )}
              </section>
            </>
          )}
          {issues.length > 0 && (
            <ul role="alert">
              {issues.map((issue, index) => (
                <li key={index}>{issue}</li>
              ))}
            </ul>
          )}
          {action.message && <p role="alert">{action.message}</p>}
          <div className="hero-actions quick-quiz-actions">
            {preview ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={action.busy}
                  onClick={() => setPreview(false)}
                >
                  Quay lại chỉnh sửa
                </Button>
                <Button
                  type="button"
                  disabled={action.busy}
                  onClick={() => setConfirm(true)}
                >
                  Xuất bản đề
                </Button>
              </>
            ) : (
              <Button
                type="button"
                disabled={action.busy || editing !== null || !questions.length}
                onClick={() => {
                  if (validate()) setPreview(true)
                }}
              >
                Xem trước đề
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={action.busy || editing !== null || !taxonomy.data}
              onClick={() => save(false)}
            >
              {questions.length ? 'Lưu bản nháp' : 'Tạo draft và chọn câu hỏi'}
            </Button>
          </div>
          <ConfirmDialog
            open={confirm}
            title="Xuất bản đề?"
            busy={action.busy}
            onCancel={() => {
              if (!action.busy) setConfirm(false)
            }}
            onConfirm={() => save(true)}
          >
            <p>
              {questions.length} câu · Quyền truy cập{' '}
              {accessLabels[config.visibility]}.
            </p>
          </ConfirmDialog>
        </>
      )}
    </section>
  )
}

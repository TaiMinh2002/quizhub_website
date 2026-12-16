import { useTranslation } from '../language/useLanguage'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../auth/authContext'
import { QueryState } from '../community/QueryState'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'

export default function LiveLobbyPage() {
  const t = useTranslation()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [code, setCode] = useState('')
  const [quiz, setQuiz] = useState('')
  const [seconds, setSeconds] = useState('30')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const rooms = useQuery({
    queryKey: ['live-rooms', profile.id],
    queryFn: () => rpc('list_my_live_rooms'),
  })
  const quizzes = useQuery({
    queryKey: ['live-own-quizzes', profile.id],
    queryFn: () => rpc('list_live_source_quizzes'),
  })
  const action = useMutation({
    mutationFn: async (kind) => {
      if (kind === 'create')
        return rpc('create_live_room', {
          p_quiz_id: quiz,
          p_round_seconds: Number(seconds),
          p_request_id: requestId,
        })
      const joined = await rpc('join_live_room', { p_code: code })
      if (joined.error) throw new Error(joined.error)
      return joined.room_id
    },
    onSuccess: (id) => {
      void client.invalidateQueries({ queryKey: ['live-rooms', profile.id] })
      navigate('/live/' + id)
    },
  })
  return (
    <section className="page-section">
      <h1>Live Quiz</h1>
      <p>Thi cùng phòng, trả lời từng câu theo nhịp của người chủ trì.</p>
      <div className="profile-grid">
        <form
          className="form-panel"
          onSubmit={(e) => {
            e.preventDefault()
            action.mutate('join')
          }}
        >
          <h2>{t('Tham gia phòng')}</h2>
          <label>
            {t('Mã phòng')}
            <input
              autoComplete="off"
              autoCapitalize="characters"
              value={code}
              maxLength={12}
              required
              onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
            />
          </label>
          <Button disabled={action.isPending}>{t('Vào phòng')}</Button>
        </form>
        <QueryState query={quizzes}>
          {(items) => (
            <form
              className="form-panel"
              onSubmit={(e) => {
                e.preventDefault()
                action.mutate('create')
              }}
            >
              <h2>{t('Tạo phòng')}</h2>
              <label>
                Đề đã xuất bản
                <select
                  value={quiz}
                  required
                  onChange={(e) => {
                    setQuiz(e.target.value)
                    setRequestId(crypto.randomUUID())
                  }}
                >
                  <option value="">{t('Chọn đề của bạn')}</option>
                  {items.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.title}
                    </option>
                  ))}
                </select>
              </label>
              {!items.length && (
                <Link to="/creator/quizzes">{t('Quản lý đề của tôi')}</Link>
              )}
              <label>
                Số giây mỗi câu
                <input
                  type="number"
                  required
                  min={10}
                  max={120}
                  value={seconds}
                  onChange={(e) => {
                    setSeconds(e.target.value)
                    setRequestId(crypto.randomUUID())
                  }}
                />
              </label>
              <Button disabled={!quiz || action.isPending}>
                {t('Mở phòng chờ')}
              </Button>
            </form>
          )}
        </QueryState>
      </div>
      {action.isError && <p role="alert">{errorMessage(action.error)}</p>}
      <h2>{t('Phòng của bạn')}</h2>
      <QueryState query={rooms}>
        {(items) =>
          items.length ? (
            <ul>
              {items.map((r) => (
                <li key={r.id}>
                  <Link to={'/live/' + r.id}>{r.title}</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t('Chưa có phòng đang lưu.')}</p>
          )
        }
      </QueryState>
    </section>
  )
}

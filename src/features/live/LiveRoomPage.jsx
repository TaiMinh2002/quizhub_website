import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { AnswerInput } from '../exam/AnswerInput'
import { remainingSeconds } from '../exam/examStore'
import { ContentBlocks } from '../../components/quiz/ContentBlocks'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/feedback/ConfirmDialog'
import { useAuth } from '../auth/authContext'
import { QueryState } from '../community/QueryState'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'
import { supabase } from '../../lib/supabase'
import { submitLiveAnswer } from './submitLiveAnswer'

function withServerClock(room) {
  return {
    ...room,
    anchor: {
      monotonicMs: performance.now(),
      serverMs: Date.parse(room.server_now),
    },
  }
}

function withRanking(room, snapshot) {
  return {
    ...room,
    phase: snapshot.phase,
    position: snapshot.position,
    revision: snapshot.revision,
    server_now: snapshot.server_now,
    deadline: null,
    code: null,
    item: null,
    ranking: snapshot.ranking.map((row, index) => ({
      ...row,
      you: index === snapshot.you_index,
    })),
  }
}

function Round({ room, mutate, busy }) {
  const [response, setResponse] = useState(null)
  const [clock, setClock] = useState(() => performance.now())
  const time = remainingSeconds(room.deadline, room.anchor, clock)
  const submitted = room.item.response != null
  useEffect(() => {
    const interval = setInterval(() => setClock(performance.now()), 250)
    return () => clearInterval(interval)
  }, [])
  return (
    <article className="review-card">
      <h2>
        Câu {room.position}/{room.count}
      </h2>
      <p role="timer" aria-label="Thời gian còn lại">
        {time} giây
      </p>
      {room.item.passage?.length > 0 && (
        <aside className="passage">
          <h3>{room.item.group_title}</h3>
          <ContentBlocks blocks={room.item.passage} />
        </aside>
      )}
      <ContentBlocks blocks={room.item.content.blocks} />
      {!room.is_host && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            mutate({ response, position: room.position })
          }}
        >
          <AnswerInput
            item={room.item}
            value={{ response: room.item.response ?? response }}
            onChange={setResponse}
            disabled={submitted || time === 0 || busy}
          />
          <Button disabled={submitted || !response || time === 0 || busy}>
            Gửi trả lời
          </Button>
          {submitted && <p role="status">Đã nhận câu trả lời.</p>}
        </form>
      )}
      {time === 0 && <p>Hết giờ trả lời. Chờ chủ phòng đóng câu.</p>}
    </article>
  )
}

export default function LiveRoomPage() {
  const { roomId } = useParams()
  const { profile } = useAuth()
  const client = useQueryClient()
  const [connectedRoom, setConnectedRoom] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const queryKey = ['live-room', profile.id, roomId]
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const room = await rpc('get_live_room', { p_room_id: roomId })
      const current = client.getQueryData(queryKey)
      return current?.revision > room.revision ? current : withServerClock(room)
    },
    retry: false,
    refetchInterval: (query) =>
      query.state.error || query.state.data?.phase === 'finished'
        ? false
        : connectedRoom === roomId
          ? 15000
          : 3500,
  })
  const visible = query.isSuccess && query.data.phase !== 'finished'
  const isHost = query.data?.is_host
  useEffect(() => {
    if (!visible || !supabase) return
    let active = true
    let personalReady = false
    let latestSignal = 0
    let fallbackTimer
    const key = ['live-room', profile.id, roomId]
    const refresh = () => {
      if (active) void client.invalidateQueries({ queryKey: key })
    }
    // The personal message is authorized and built by the database. Wait
    // briefly for it before falling back to a normal room read.
    const onRoomChange = ({ payload }) => {
      const revision = payload?.revision
      if (!active || !Number.isInteger(revision) || revision < latestSignal)
        return
      latestSignal = revision
      clearTimeout(fallbackTimer)
      const current = client.getQueryData(key)
      if (current?.revision >= revision) return
      if (
        personalReady &&
        (payload.ranking || (payload.opening && current?.phase === 'lobby'))
      ) {
        fallbackTimer = setTimeout(refresh, 1400)
        return
      }
      refresh()
    }
    const personal = isHost
      ? null
      : supabase
          .channel('live-opening:' + roomId + ':' + profile.id, {
            config: { private: true },
          })
          .on('broadcast', { event: 'first_question' }, ({ payload }) => {
            const { revision, deadline, server_now, item } = payload ?? {}
            const current = client.getQueryData(key)
            if (
              !active ||
              current?.phase !== 'lobby' ||
              !Number.isInteger(revision) ||
              revision <= current.revision ||
              revision < latestSignal ||
              !item?.content?.blocks ||
              !Number.isFinite(Date.parse(deadline))
            )
              return
            latestSignal = revision
            clearTimeout(fallbackTimer)
            client.setQueryData(key, {
              ...current,
              phase: 'question',
              position: 1,
              revision,
              deadline,
              server_now,
              item,
              ranking: null,
            })
          })
          .on('broadcast', { event: 'round_ranking' }, ({ payload }) => {
            const { revision, phase, ranking } = payload ?? {}
            const current = client.getQueryData(key)
            if (
              !active ||
              !current ||
              !Number.isInteger(revision) ||
              revision <= current.revision ||
              revision < latestSignal ||
              !['between', 'finished'].includes(phase) ||
              !Array.isArray(ranking)
            )
              return
            latestSignal = revision
            clearTimeout(fallbackTimer)
            client.setQueryData(key, withRanking(current, payload))
          })
          .subscribe((status) => {
            if (!active) return
            personalReady = status === 'SUBSCRIBED'
            if (!personalReady && fallbackTimer) {
              clearTimeout(fallbackTimer)
              refresh()
            }
          })
    const channel = supabase
      .channel('live-room:v2:' + roomId, { config: { private: true } })
      .on('broadcast', { event: 'room_changed' }, onRoomChange)
      .subscribe((status) => {
        if (!active) return
        setConnectedRoom(status === 'SUBSCRIBED' ? roomId : null)
        if (status === 'SUBSCRIBED') refresh()
      })
    return () => {
      active = false
      clearTimeout(fallbackTimer)
      if (personal) void supabase.removeChannel(personal)
      void supabase.removeChannel(channel)
    }
  }, [visible, isHost, client, profile.id, roomId])
  const action = useMutation({
    mutationFn: ({ command, position, response }) => {
      if (command === 'next' && query.data.phase === 'lobby')
        return rpc('open_live_first_question', {
          p_room_id: roomId,
          p_revision: query.data.revision,
        })
      if (command === 'close' || command === 'finish')
        return rpc('publish_live_ranking', {
          p_room_id: roomId,
          p_revision: query.data.revision,
          p_action: command,
        })
      return command
        ? rpc('change_live_round', {
            p_room_id: roomId,
            p_revision: query.data.revision,
            p_action: command,
          })
        : submitLiveAnswer({
            p_room_id: roomId,
            p_position: position,
            p_response: response,
          })
    },
    onSuccess: (result, { position, response }) => {
      if (result?.phase === 'between' || result?.phase === 'finished') {
        client.setQueryData(queryKey, (current) =>
          !current || current.revision > result.revision
            ? current
            : withRanking(current, result),
        )
        return
      }
      if (result?.phase === 'question') {
        client.setQueryData(queryKey, (current) =>
          current?.revision > result.revision
            ? current
            : withServerClock(result),
        )
        return
      }
      if (!result?.accepted) return
      client.setQueryData(queryKey, (current) =>
        current?.phase === 'question' && current.position === position
          ? { ...current, item: { ...current.item, response } }
          : current,
      )
    },
    onSettled: (result) => {
      if (!result?.phase) return client.invalidateQueries({ queryKey })
    },
  })
  return (
    <section className="page-section">
      <Link to="/live">Quay lại Live Quiz</Link>
      <QueryState query={query}>
        {(room) => (
          <>
            <h1>{room.title}</h1>
            {room.phase === 'lobby' && (
              <div className="study-panel">
                <h2>Phòng chờ</h2>
                <p role="status">{room.member_count}/30 người chơi</p>
                {room.code && (
                  <p>
                    Mã phòng <strong>{room.code}</strong>
                  </p>
                )}
              </div>
            )}
            {room.phase === 'question' && (
              <Round
                key={room.position}
                room={room}
                busy={action.isPending}
                mutate={action.mutate}
              />
            )}
            {room.ranking && (
              <section aria-label="Bảng xếp hạng">
                <h2>
                  {room.phase === 'finished'
                    ? 'Kết quả cuối cùng'
                    : 'Bảng xếp hạng'}
                </h2>
                <ol>
                  {room.ranking.map((row, index) => (
                    <li key={index}>
                      {row.name}
                      {row.you ? ' (bạn)' : ''} · {row.score} điểm
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {room.is_host && room.phase !== 'finished' && (
              <div className="hero-actions">
                {room.phase === 'question' ? (
                  <Button
                    disabled={action.isPending}
                    onClick={() => action.mutate({ command: 'close' })}
                  >
                    Đóng câu
                  </Button>
                ) : (
                  <Button
                    disabled={action.isPending || !room.member_count}
                    onClick={() => action.mutate({ command: 'next' })}
                  >
                    {room.phase === 'lobby' ? 'Bắt đầu' : 'Câu tiếp theo'}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  disabled={action.isPending}
                  onClick={() => setConfirm(true)}
                >
                  Kết thúc phòng
                </Button>
              </div>
            )}
          </>
        )}
      </QueryState>
      {action.isError && <p role="alert">{errorMessage(action.error)}</p>}
      <ConfirmDialog
        open={confirm}
        title="Kết thúc phòng?"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false)
          action.mutate({ command: 'finish' })
        }}
      >
        Phòng sẽ dừng nhận câu trả lời và công bố kết quả hiện có.
      </ConfirmDialog>
    </section>
  )
}

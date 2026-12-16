import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  CircleHelp,
  Clock3,
  Crown,
  FileStack,
  Hourglass,
  ListOrdered,
  LockKeyhole,
  RefreshCw,
  Sparkle,
  Trophy,
  UserRoundCog,
  UsersRound,
} from 'lucide-react'
import { elapsed } from '../../lib/elapsed'
import { useAuth } from '../auth/authContext'
import { useCommunityQuery } from './useCommunity'
import { Pager, QueryState } from './QueryState'

const pageSize = 24
const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function Initials({ name }) {
  const words = name.trim().split(/\s+/)
  const pair = words.length === 1 ? words : [words[0], words.at(-1)]
  return (
    <span className="rank-initials" aria-hidden="true">
      {pair
        .map((word) => Array.from(word)[0])
        .join('')
        .toLocaleUpperCase('vi')}
    </span>
  )
}

function Podium({ rows }) {
  return (
    <ol className="rank-podium" aria-label="Ba người dẫn đầu">
      {rows.map((row) => (
        <li key={row.rank} data-place={row.rank}>
          <div className="rank-portrait">
            {row.rank === 1 && (
              <Crown className="rank-crown" size={30} fill="currentColor" />
            )}
            <Sparkle size={14} fill="currentColor" />
            <Initials name={row.display_name} />
            <span className="rank-medal">
              <span className="sr-only">Hạng </span>
              {row.rank}
            </span>
            <Sparkle size={10} fill="currentColor" />
          </div>
          <strong title={row.display_name}>{row.display_name}</strong>
          <div className="podium-score">
            <span>
              {row.score_10.toFixed(2)}
              <small> /10</small>
            </span>
            <span>
              <Clock3 size={15} />
              {elapsed(row.duration_seconds)}
            </span>
          </div>
        </li>
      ))}
    </ol>
  )
}

function RankHeading() {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="rank-heading">
      <h2>
        <ListOrdered size={22} />
        Bảng thành tích
      </h2>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <CircleHelp size={17} />
        Cách xếp hạng
      </button>
      <p id={id} hidden={!open}>
        Mỗi người được xếp hạng theo điểm cao nhất. Nếu bằng điểm, người có thời
        gian làm bài ngắn hơn xếp trên. Nếu vẫn bằng nhau, người hoàn thành sớm
        hơn xếp trên.
      </p>
    </div>
  )
}

function RankTable({ rows }) {
  return (
    <table className="rank-table">
      <caption className="sr-only">
        Thứ hạng theo kết quả tốt nhất của mỗi người
      </caption>
      <thead>
        <tr>
          <th scope="col">Hạng</th>
          <th scope="col">Người học</th>
          <th scope="col">Điểm /10</th>
          <th scope="col">Thời gian làm</th>
          <th scope="col">Hoàn thành</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.rank} data-place={row.rank}>
            <td>
              <span className="rank-medal">{row.rank}</span>
            </td>
            <td>
              <div className="rank-name">
                <Initials name={row.display_name} />
                {row.display_name}
              </div>
            </td>
            <td>
              <strong>{row.score_10.toFixed(2)}</strong>
            </td>
            <td>
              <span className="rank-time">
                <Clock3 size={15} />
                {elapsed(row.duration_seconds)}
              </span>
            </td>
            <td>
              {row.finished_at ? (
                <time dateTime={row.finished_at}>
                  {dateFormat.format(new Date(row.finished_at))}
                </time>
              ) : (
                '—'
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function RankNotice({ data, page, goBack, quizLink }) {
  const pending = data.reason === 'LEADERBOARD_NOT_RELEASED'
  const Icon = pending ? Hourglass : !data.available ? LockKeyhole : Trophy
  let title = 'Chưa có kết quả tham gia xếp hạng.'
  let hint =
    'Để tham gia, hãy hoàn thành bài và bật “Hiện trên bảng xếp hạng” trong hồ sơ.'
  if (!data.available) {
    title = pending
      ? 'Chưa đến giờ công bố xếp hạng.'
      : 'Tác giả chưa bật bảng xếp hạng.'
    hint = pending
      ? 'Bạn có thể quay lại sau khi đề đóng.'
      : 'Đề này hiện không công khai thứ hạng.'
  } else if (page) {
    title = 'Không còn kết quả ở trang này.'
    hint = 'Danh sách xếp hạng đã thay đổi.'
  }
  return (
    <div className="rank-notice">
      <span>
        <Icon size={30} />
      </span>
      <strong>{title}</strong>
      <p>{hint}</p>
      {data.available && !page && quizLink && (
        <Link className="button" to={quizLink}>
          Xem đề thi
        </Link>
      )}
      {data.available && page > 0 && (
        <button className="button button-secondary" onClick={goBack}>
          Về trang đầu
        </button>
      )}
    </div>
  )
}

function Participation({ inClass }) {
  const { profile } = useAuth()
  return (
    <div className="rank-sharing">
      <UsersRound size={20} />
      <p>
        {inClass
          ? 'Chỉ xếp hạng những người được giao bài và đồng ý hiển thị tên.'
          : 'Bảng chỉ gồm những người tự luyện đã đồng ý hiển thị tên.'}
      </p>
      {profile?.status === 'active' && (
        <Link to="/profile">
          <UserRoundCog size={17} />
          Cài đặt hiển thị
        </Link>
      )}
    </div>
  )
}

export function RankingBoard({ quizId, quiz, assignmentId }) {
  const [page, setPage] = useState(0)
  const board = useRef(null)
  const inClass = Boolean(assignmentId)
  // Request one extra row to avoid offering an empty next page for exact multiples.
  const query = useCommunityQuery('get_leaderboard', {
    p_quiz_id: quizId,
    ...(inClass ? { p_assignment_id: assignmentId } : {}),
    p_offset: page * pageSize,
    p_limit: pageSize + 1,
  })
  const version = query.data?.version_no
  const title = quiz?.version_no === version || !version ? quiz?.title : null
  function changePage(next) {
    setPage(next)
    board.current.focus({ preventScroll: true })
    board.current.scrollIntoView({ block: 'start' })
  }
  return (
    <section
      ref={board}
      tabIndex={-1}
      className={inClass ? 'ranking ranking-class' : 'page-width ranking'}
      aria-label={inClass ? 'Thứ hạng trong lớp' : 'Thứ hạng tự luyện'}
    >
      <div className="rank-toolbar">
        {inClass ? (
          <h2>
            <Trophy size={21} />
            Xếp hạng trong bài được giao
          </h2>
        ) : (
          <Link to={`/quiz/${quizId}`}>
            <ArrowLeft size={17} />
            Thông tin đề
          </Link>
        )}
        <button
          type="button"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <RefreshCw size={16} /> {query.isFetching ? 'Đang tải…' : 'Làm mới'}
        </button>
      </div>
      {!inClass && (
        <header className="rank-banner">
          <div>
            <div className="rank-meta">
              <span>
                <Trophy size={16} />
                Tự luyện
              </span>
              {version != null && (
                <span>
                  <FileStack size={16} />
                  Phiên bản {version}
                </span>
              )}
            </div>
            <h1>Bảng xếp hạng</h1>
            {title && <p>{title}</p>}
          </div>
        </header>
      )}
      <QueryState query={query}>
        {(data) => {
          const rows = data.available ? data.items.slice(0, pageSize) : []
          const leaders = rows.filter((row) => row.rank <= 3)
          return (
            <>
              {leaders.length === 3 && <Podium rows={leaders} />}
              <section className="rank-panel">
                {rows.length ? (
                  <>
                    <RankHeading />
                    <RankTable rows={rows} />
                    <Pager
                      page={page}
                      setPage={changePage}
                      count={data.items.length}
                      limit={pageSize + 1}
                    />
                  </>
                ) : (
                  <RankNotice
                    data={data}
                    page={page}
                    quizLink={inClass ? null : `/quiz/${quizId}`}
                    goBack={() => changePage(0)}
                  />
                )}
                {data.available && <Participation inClass={inClass} />}
              </section>
              <p className="sr-only" role="status">
                {rows.length
                  ? `Trang ${page + 1}, hạng ${rows[0].rank} đến ${rows.at(-1).rank}`
                  : ''}
              </p>
            </>
          )
        }}
      </QueryState>
    </section>
  )
}

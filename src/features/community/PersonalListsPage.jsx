import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCommunityQuery, useCommunityAction } from './useCommunity'
import { QueryState, Pager } from './QueryState'
import { reasons } from './reasons'
export default function PersonalListsPage({ reports = false }) {
  const [page, setPage] = useState(0)
  const query = useCommunityQuery(
    reports ? 'list_my_reports' : 'list_my_favorites',
    { p_offset: page * 24, p_limit: 24 },
  )
  const action = useCommunityAction()
  return (
    <section>
      <h1>{reports ? 'Báo cáo của tôi' : 'Đề yêu thích'}</h1>
      <p role="status">{action.message}</p>
      <QueryState query={query}>
        {(data) => (
          <>
            {!data.length && (
              <p>
                Chưa có nội dung phù hợp. Đề không còn quyền truy cập được ẩn
                khỏi danh sách yêu thích.
              </p>
            )}
            {data.map((row) => (
              <article className="list-card" key={row.id || row.quiz_id}>
                {reports ? (
                  <>
                    <h2>{reasons[row.reason]}</h2>
                    <p>
                      {row.target_type} · {row.status} ·{' '}
                      {new Date(row.created_at).toLocaleString('vi-VN')}
                    </p>
                    <p>{row.details}</p>
                    {row.resolution && <p>Phản hồi: {row.resolution}</p>}
                  </>
                ) : (
                  <>
                    <h2>
                      <Link to={`/quiz/${row.quiz_id || row.id}`}>
                        {row.title}
                      </Link>
                    </h2>
                    <button
                      className="button button-secondary"
                      disabled={action.busy}
                      onClick={() =>
                        action.run('toggle_favorite', {
                          p_quiz_id: row.quiz_id || row.id,
                          p_favorite: false,
                        })
                      }
                    >
                      Bỏ yêu thích
                    </button>
                  </>
                )}
              </article>
            ))}
            <Pager page={page} setPage={setPage} count={data.length} />
          </>
        )}
      </QueryState>
    </section>
  )
}

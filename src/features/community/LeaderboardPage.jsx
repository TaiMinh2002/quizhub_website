import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useCommunityQuery } from './useCommunity'
import { QueryState, Pager } from './QueryState'
export default function LeaderboardPage() {
  const { id } = useParams(),
    [page, setPage] = useState(0)
  const query = useCommunityQuery('get_leaderboard', {
    p_quiz_id: id,
    p_offset: page * 24,
    p_limit: 24,
  })
  return (
    <section className="page-width page-section">
      <Link to={`/quiz/${id}`}>← Thông tin đề</Link>
      <h1>Bảng xếp hạng</h1>
      <p>
        Chỉ version hiện tại và lượt tự luyện; mỗi người một kết quả tốt nhất.
        Tham gia tự nguyện trong hồ sơ.
      </p>
      <QueryState query={query}>
        {(data) =>
          data.available ? (
            <>
              <p>Version {data.version_no}</p>
              {!data.items.length && <p>Chưa có kết quả tham gia xếp hạng.</p>}
              <div className="table-scroll">
                <table>
                  <caption>
                    Điểm giảm dần, thời gian làm tăng dần, ngày hoàn thành tăng
                    dần
                  </caption>
                  <thead>
                    <tr>
                      <th>Hạng</th>
                      <th>Tên hiển thị</th>
                      <th>Điểm /10</th>
                      <th>Giây</th>
                      <th>Hoàn thành</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((row) => (
                      <tr key={row.rank}>
                        <td>{row.rank}</td>
                        <td>{row.display_name}</td>
                        <td>{row.score_10}</td>
                        <td>{row.duration_seconds}</td>
                        <td>
                          {new Date(row.finished_at).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={page} setPage={setPage} count={data.items.length} />
            </>
          ) : (
            <p>
              {data.reason === 'LEADERBOARD_NOT_RELEASED'
                ? 'Bảng xếp hạng chưa đến thời điểm công bố.'
                : 'Tác giả chưa bật bảng xếp hạng.'}
            </p>
          )
        }
      </QueryState>
    </section>
  )
}

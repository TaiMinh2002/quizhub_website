import { ErrorState, Skeleton } from '../../components/feedback/States'
import { errorMessage } from '../../lib/errors'
export function QueryState({ query, children }) {
  if (query.isPending) return <Skeleton />
  if (query.isError)
    return (
      <ErrorState
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    )
  return children(query.data)
}
export function Pager({ page, setPage, count, limit = 24 }) {
  if (!page && count < limit) return null
  return (
    <div className="hero-actions study-pager">
      <button
        className="button button-secondary"
        disabled={!page}
        onClick={() => setPage(page - 1)}
      >
        Trang trước
      </button>
      <span>Trang {page + 1}</span>
      <button
        className="button button-secondary"
        disabled={count < limit}
        onClick={() => setPage(page + 1)}
      >
        Trang sau
      </button>
    </div>
  )
}

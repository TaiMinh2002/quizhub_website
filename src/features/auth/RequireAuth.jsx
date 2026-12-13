import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './authContext'
import { errorMessage } from '../../lib/errors'
import {
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/feedback/States'
export function RequireAuth({ roles }) {
  const auth = useAuth()
  const location = useLocation()
  if (auth.loading) return <Skeleton />
  if (!auth.session)
    return (
      <Navigate
        replace
        to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`}
      />
    )
  if (auth.error)
    return (
      <ErrorState
        message={errorMessage(auth.error)}
        onRetry={auth.refreshProfile}
      />
    )
  if (auth.profile?.status !== 'active')
    return (
      <EmptyState title="Tài khoản bị tạm khóa">
        Bạn vẫn có thể xem các danh mục công khai hoặc đăng xuất.
      </EmptyState>
    )
  if (roles && !roles.includes(auth.profile?.role))
    return <Navigate replace to="/403" />
  return <Outlet />
}

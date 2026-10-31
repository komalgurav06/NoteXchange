import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import FullPageLoader from './FullPageLoader'

export default function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <FullPageLoader />
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return children
}

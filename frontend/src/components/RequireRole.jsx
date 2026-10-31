import { Navigate, useLocation } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import FullPageLoader from './FullPageLoader'

export default function RequireRole({ role, children }) {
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

  if (user.role !== role) {
    return <Navigate to={landingPathFor(user)} replace />
  }

  return children
}

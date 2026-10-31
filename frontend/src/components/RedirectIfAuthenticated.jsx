import { Navigate } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import FullPageLoader from './FullPageLoader'

export default function RedirectIfAuthenticated({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <FullPageLoader />
  }

  if (user) {
    return <Navigate to={landingPathFor(user)} replace />
  }

  return children
}

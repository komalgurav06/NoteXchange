import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchMe, loginRequest, logoutRequest } from '../api/auth'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authNotice, setAuthNotice] = useState('')

  const clearAuthNotice = useCallback(() => {
    setAuthNotice('')
  }, [])

  useEffect(() => {
    function handleAuthLost() {
      setUser(null)
    }

    function handleAccountSuspended(event) {
      setUser(null)
      setAuthNotice(event.detail?.message || 'Your account is not active.')
    }

    window.addEventListener('notexchange:auth-lost', handleAuthLost)
    window.addEventListener('notexchange:account-suspended', handleAccountSuspended)

    return () => {
      window.removeEventListener('notexchange:auth-lost', handleAuthLost)
      window.removeEventListener('notexchange:account-suspended', handleAccountSuspended)
    }
  }, [])

  useEffect(() => {
    let active = true

    async function loadUser() {
      try {
        const response = await fetchMe()

        if (active) {
          setUser(response?.user ?? null)
        }
      } catch {
        if (active) {
          setUser(null)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadUser()

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email, password) => {
    const response = await loginRequest(email, password)
    setUser(response.user)
    setAuthNotice('')

    return response.user
  }, [])

  const logout = useCallback(async () => {
    let failed = false

    try {
      await logoutRequest()
    } catch {
      failed = true
    } finally {
      setUser(null)
      setAuthNotice('')
    }

    return !failed
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, logout, authNotice, clearAuthNotice }),
    [user, loading, login, logout, authNotice, clearAuthNotice],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchMe, loginRequest, logoutRequest } from '../api/auth'
import { AuthContext } from './AuthContext'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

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
    }

    return !failed
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, logout }),
    [user, loading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

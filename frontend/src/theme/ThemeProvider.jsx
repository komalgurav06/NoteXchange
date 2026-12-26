import { useCallback, useEffect, useMemo, useState } from 'react'
import { THEME_OPTIONS, THEME_STORAGE_KEY, ThemeContext } from './ThemeContext'

const DEFAULT_PREFERENCE = 'system'

function isThemePreference(value) {
  return THEME_OPTIONS.includes(value)
}

function readPreference() {
  if (typeof window === 'undefined') {
    return DEFAULT_PREFERENCE
  }

  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(stored) ? stored : DEFAULT_PREFERENCE
  } catch {
    return DEFAULT_PREFERENCE
  }
}

function applyTheme(isDark) {
  if (typeof document === 'undefined') {
    return
  }

  const root = document.documentElement
  root.classList.toggle('dark', isDark)
  root.style.colorScheme = isDark ? 'dark' : 'light'

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    meta.setAttribute('content', isDark ? '#0a1820' : '#1a5b78')
  }
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readPreference)
  const [systemDark, setSystemDark] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return false
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return undefined
    }

    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event) => setSystemDark(event.matches)

    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', handleChange)
      return () => query.removeEventListener('change', handleChange)
    }

    query.addListener(handleChange)
    return () => query.removeListener(handleChange)
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    const handleStorage = (event) => {
      if (event.key !== THEME_STORAGE_KEY) {
        return
      }

      setPreference(
        isThemePreference(event.newValue) ? event.newValue : DEFAULT_PREFERENCE,
      )
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const theme =
    preference === DEFAULT_PREFERENCE
      ? systemDark
        ? 'dark'
        : 'light'
      : preference

  useEffect(() => {
    applyTheme(theme === 'dark')
  }, [theme])

  const updatePreference = useCallback((next) => {
    if (!isThemePreference(next)) {
      return
    }

    setPreference(next)

    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(THEME_STORAGE_KEY, next)
      }
    } catch {}
  }, [])

  const value = useMemo(
    () => ({ preference, theme, setPreference: updatePreference }),
    [preference, theme, updatePreference],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

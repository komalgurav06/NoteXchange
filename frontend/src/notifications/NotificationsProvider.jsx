import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchUnreadCount } from '../api/notifications'
import { useAuth } from '../auth/useAuth'
import { NotificationsContext } from './NotificationsContext'

const POLL_INTERVAL = 60_000
const MAX_POLL_INTERVAL = 15 * 60_000

export function NotificationsProvider({ children }) {
  const { user } = useAuth()
  const [unreadCount, setUnreadCountState] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const countRef = useRef(0)
  const failuresRef = useRef(0)
  const controllerRef = useRef(null)
  const timerRef = useRef(null)

  const commitCount = useCallback((value, announce = false) => {
    const next = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0

    if (next === countRef.current) {
      return
    }

    const previous = countRef.current
    countRef.current = next
    setUnreadCountState(next)

    if (announce && next > previous) {
      setAnnouncement(
        `${next} unread notification${next === 1 ? '' : 's'}.`,
      )
    }
  }, [])

  const setUnreadCount = useCallback(
    (value) => commitCount(value, false),
    [commitCount],
  )

  const changeUnreadCount = useCallback(
    (delta) => commitCount(countRef.current + delta, false),
    [commitCount],
  )

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      return
    }

    controllerRef.current?.abort()

    const controller = new AbortController()
    controllerRef.current = controller

    try {
      const response = await fetchUnreadCount({ signal: controller.signal })

      if (controller.signal.aborted) {
        return
      }

      const next = Number(response?.unread_count)

      failuresRef.current = 0
      commitCount(next, true)
    } catch (error) {
      if (error?.name === 'AbortError' || controller.signal.aborted) {
        return
      }

      failuresRef.current += 1
    }
  }, [user, commitCount])

  useEffect(() => {
    if (!user) {
      return undefined
    }

    let disposed = false
    const delayAfterRefresh = () =>
      failuresRef.current === 0
        ? POLL_INTERVAL
        : Math.min(
            POLL_INTERVAL * 2 ** Math.min(failuresRef.current, 4),
            MAX_POLL_INTERVAL,
          )

    const schedule = (delay) => {
      if (disposed || document.hidden) {
        return
      }

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }

      timerRef.current = window.setTimeout(() => {
        timerRef.current = null

        void refreshUnreadCount().finally(() => {
          schedule(delayAfterRefresh())
        })
      }, delay)
    }

    void refreshUnreadCount().finally(() => {
      schedule(delayAfterRefresh())
    })

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current)
          timerRef.current = null
        }

        controllerRef.current?.abort()
        return
      }

      void refreshUnreadCount().finally(() => {
        schedule(delayAfterRefresh())
      })
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      disposed = true

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }

      controllerRef.current?.abort()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [user, refreshUnreadCount])

  const visibleCount = user ? unreadCount : 0
  const visibleAnnouncement = user ? announcement : ''

  const value = useMemo(
    () => ({
      unreadCount: visibleCount,
      announcement: visibleAnnouncement,
      setUnreadCount,
      changeUnreadCount,
      refreshUnreadCount,
    }),
    [
      visibleCount,
      visibleAnnouncement,
      setUnreadCount,
      changeUnreadCount,
      refreshUnreadCount,
    ],
  )

  return (
    <NotificationsContext.Provider value={value}>
      <span aria-live="polite" className="sr-only" role="status">
        {visibleAnnouncement}
      </span>
      {children}
    </NotificationsContext.Provider>
  )
}

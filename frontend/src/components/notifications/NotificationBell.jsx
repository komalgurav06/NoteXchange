import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchNotifications } from '../../api/notifications'
import Alert from '../Alert'
import NotificationItem from './NotificationItem'
import NotificationSkeleton from './NotificationSkeleton'
import { useNotifications } from '../../notifications/useNotifications'
import { useNotificationActions } from '../../notifications/useNotificationActions'
import { messageForError } from '../../utils/errors'

const PAGE_SIZE = 10

export default function NotificationBell() {
  const { unreadCount } = useNotifications()
  const { markRead, markAllRead } = useNotificationActions()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [markingAll, setMarkingAll] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [reloadKey, setReloadKey] = useState(0)
  const buttonRef = useRef(null)
  const panelRef = useRef(null)
  const containerRef = useRef(null)
  const itemRefs = useRef([])
  const focusFirstRef = useRef(false)

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const controller = new AbortController()

    fetchNotifications({ page: 1 }, { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) {
          return
        }

        const data = Array.isArray(response?.data) ? response.data : []

        setItems(data.slice(0, PAGE_SIZE))
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError' || controller.signal.aborted) {
          return
        }

        setItems([])
        setError(messageForError(loadError, 'Notifications could not be loaded.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [open, reloadKey])

  useEffect(() => {
    if (!open) {
      return undefined
    }

    panelRef.current?.focus()

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [open])

  useEffect(() => {
    if (!open || loading || error || items.length === 0 || !focusFirstRef.current) {
      return
    }

    focusFirstRef.current = false
    itemRefs.current[0]?.focus()
  }, [open, loading, error, items])

  function openPanel() {
    focusFirstRef.current = true
    setActiveIndex(0)
    setActionError('')
    setError('')
    setLoading(true)
    setOpen(true)
  }

  function closePanel(returnFocus = false) {
    setOpen(false)
    focusFirstRef.current = false

    if (returnFocus) {
      buttonRef.current?.focus()
    }
  }

  function focusItem(index) {
    if (items.length === 0) {
      return
    }

    const nextIndex = (index + items.length) % items.length

    setActiveIndex(nextIndex)
    itemRefs.current[nextIndex]?.focus()
  }

  function handleButtonKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      openPanel()
      return
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPanel()
    }
  }

  function handlePanelKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      closePanel(true)
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusItem(activeIndex + 1)
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      focusItem(activeIndex - 1)
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      focusItem(0)
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      focusItem(items.length - 1)
    }
  }

  async function handleSelect(notification) {
    setActionError('')
    closePanel()

    if (notification?.read) {
      return
    }

    setItems((current) =>
      current.map((item) =>
        item.id === notification.id
          ? { ...item, read: true, read_at: new Date().toISOString() }
          : item,
      ),
    )

    try {
      await markRead(notification)
    } catch (selectError) {
      setItems((current) =>
        current.map((item) => (item.id === notification.id ? notification : item)),
      )
      setActionError(
        messageForError(selectError, 'This notification could not be marked as read.'),
      )
    }
  }

  async function handleMarkAll() {
    if (unreadCount === 0 || markingAll) {
      return
    }

    setMarkingAll(true)
    setActionError('')

    const snapshot = items

    setItems((current) =>
      current.map((item) => ({
        ...item,
        read: true,
        read_at: new Date().toISOString(),
      })),
    )

    try {
      await markAllRead()
    } catch (allError) {
      setItems(snapshot)
      setActionError(
        messageForError(allError, 'Notifications could not be marked as read.'),
      )
    } finally {
      setMarkingAll(false)
    }
  }

  const badgeText = unreadCount > 9 ? '9+' : String(unreadCount)
  const buttonLabel =
    unreadCount > 0
      ? `Notifications, ${unreadCount > 9 ? 'more than 9' : unreadCount} unread`
      : 'Notifications'
  const activeItemIndex = items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1)

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-controls={open ? 'notification-dropdown' : undefined}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={buttonLabel}
        className="relative grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
        onClick={() => (open ? closePanel() : openPanel())}
        onKeyDown={handleButtonKeyDown}
        ref={buttonRef}
        title={buttonLabel}
        type="button"
      >
        <svg
          aria-hidden="true"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
          <path d="M10 21a2 2 0 0 0 4 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-5 text-white shadow-sm"
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-slate-950/40 sm:hidden"
            onClick={() => closePanel()}
          />
          <div
            aria-labelledby="notification-dropdown-title"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[75vh] overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl focus:outline-none sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[70vh] sm:w-96 sm:max-w-[calc(100vw-2rem)] sm:rounded-2xl"
            id="notification-dropdown"
            onKeyDown={handlePanelKeyDown}
            ref={panelRef}
            role="dialog"
            tabIndex={-1}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <h2
                className="text-sm font-bold text-slate-950"
                id="notification-dropdown-title"
              >
                Notifications
              </h2>
              <button
                className="rounded-lg px-2 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={unreadCount === 0 || markingAll}
                onClick={handleMarkAll}
                type="button"
              >
                {markingAll ? 'Marking...' : 'Mark all as read'}
              </button>
            </div>

            {actionError && (
              <div className="px-4 pt-3">
                <Alert variant="error">{actionError}</Alert>
              </div>
            )}

            <div
              className="max-h-[calc(75vh-9rem)] overflow-y-auto px-2 py-2 sm:max-h-[calc(70vh-9rem)]"
            >
              {loading && <NotificationSkeleton compact count={3} />}

              {!loading && !error && items.length === 0 && (
                <div className="px-4 py-10 text-center">
                  <p className="text-sm font-semibold text-slate-950">
                    You are all caught up.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    New notifications will appear here.
                  </p>
                </div>
              )}

              {!loading && error && (
                <div className="px-2 py-6 text-center" role="alert">
                  <p className="text-sm font-medium text-rose-700">{error}</p>
                  <button
                    className="mt-3 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                    onClick={() => {
                      setError('')
                      setLoading(true)
                      setReloadKey((value) => value + 1)
                    }}
                    type="button"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!loading && !error && items.length > 0 && (
                <ul className="space-y-1">
                  {items.map((notification, index) => (
                    <li key={notification.id ?? index}>
                      <NotificationItem
                        compact
                        itemRef={(node) => {
                          itemRefs.current[index] = node
                        }}
                        notification={notification}
                        onSelect={handleSelect}
                        tabIndex={index === activeItemIndex ? 0 : -1}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <Link
              className="block border-t border-slate-200 px-4 py-3 text-center text-sm font-semibold text-indigo-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600"
              onClick={() => closePanel()}
              to="/notifications"
            >
              View all notifications
            </Link>
          </div>
        </>
      )}
    </div>
  )
}

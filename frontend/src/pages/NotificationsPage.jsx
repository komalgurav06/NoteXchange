import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchNotifications } from '../api/notifications'
import NotificationItem from '../components/notifications/NotificationItem'
import NotificationSkeleton from '../components/notifications/NotificationSkeleton'
import Pagination from '../components/Pagination'
import { useNotificationActions } from '../notifications/useNotificationActions'
import { useNotifications } from '../notifications/useNotifications'
import Alert from '../components/Alert'
import { messageForError } from '../utils/errors'
import { parsePage } from '../utils/notes'
import { secondaryButtonClass } from '../utils/styles'

const EMPTY_META = { current_page: 1, last_page: 1, per_page: 20, total: 0 }

export default function NotificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { unreadCount } = useNotifications()
  const { markRead, markAllRead } = useNotificationActions()
  const unreadOnly = searchParams.get('unread') === '1'
  const page = parsePage(searchParams.get('page'))
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState(EMPTY_META)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [markingAll, setMarkingAll] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const tabRefs = useRef({})

  useEffect(() => {
    const controller = new AbortController()

    fetchNotifications(
      { unread: unreadOnly ? '1' : undefined, page },
      { signal: controller.signal },
    )
      .then((response) => {
        if (controller.signal.aborted) {
          return
        }

        setItems(Array.isArray(response?.data) ? response.data : [])
        setMeta(response?.meta ?? { ...EMPTY_META, current_page: page })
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
  }, [unreadOnly, page, reloadKey])

  function updateFilters(changes, { resetPage = true } = {}) {
    const params = new URLSearchParams(searchParams)

    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === '') {
        params.delete(key)
      } else {
        params.set(key, String(value))
      }
    }

    if (resetPage) {
      params.delete('page')
    }

    if (params.toString() === searchParams.toString()) {
      return
    }

    setLoading(true)
    setError('')
    setSearchParams(params)
  }

  function handleTabKeyDown(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return
    }

    event.preventDefault()
    const nextTab = unreadOnly ? 'all' : 'unread'

    updateFilters({ unread: nextTab === 'unread' ? '1' : null })
    tabRefs.current[nextTab]?.focus()
  }

  async function handleSelect(notification) {
    setActionError('')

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

    const snapshot = items

    setMarkingAll(true)
    setActionError('')
    setItems((current) =>
      current.map((item) => ({
        ...item,
        read: true,
        read_at: new Date().toISOString(),
      })),
    )

    try {
      await markAllRead()

      if (unreadOnly) {
        updateFilters({ page: null }, { resetPage: false })
        setReloadKey((value) => value + 1)
      }
    } catch (allError) {
      setItems(snapshot)
      setActionError(
        messageForError(allError, 'Notifications could not be marked as read.'),
      )
    } finally {
      setMarkingAll(false)
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Inbox
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Notifications
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Updates about your account, notes and requests.
          </p>
        </div>
        <button
          className={`${secondaryButtonClass} self-start`}
          disabled={unreadCount === 0 || markingAll}
          onClick={handleMarkAll}
          type="button"
        >
          {markingAll ? 'Marking...' : 'Mark all as read'}
        </button>
      </div>

      {actionError && (
        <div className="mt-5">
          <Alert variant="error">{actionError}</Alert>
        </div>
      )}

      <section className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div
          aria-label="Notification filters"
          className="flex gap-1 border-b border-slate-200 px-3 py-3 sm:px-4"
          role="tablist"
          onKeyDown={handleTabKeyDown}
        >
          {[
            { key: 'all', label: 'All', selected: !unreadOnly },
            { key: 'unread', label: 'Unread', selected: unreadOnly },
          ].map((tab) => (
            <button
              aria-controls="notification-list-panel"
              aria-selected={tab.selected}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                tab.selected
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
              }`}
              id={`notifications-tab-${tab.key}`}
              key={tab.key}
              onClick={() =>
                updateFilters({ unread: tab.key === 'unread' ? '1' : null })
              }
              ref={(node) => {
                tabRefs.current[tab.key] = node
              }}
              role="tab"
              tabIndex={tab.selected ? 0 : -1}
              type="button"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div
          aria-labelledby={
            unreadOnly ? 'notifications-tab-unread' : 'notifications-tab-all'
          }
          className="px-3 py-4 sm:px-4"
          id="notification-list-panel"
          role="tabpanel"
        >
          {loading && (
            <>
              <p className="sr-only" role="status">
                Loading notifications...
              </p>
              <NotificationSkeleton count={5} />
            </>
          )}

          {!loading && !error && items.length === 0 && (
            <div className="px-4 py-16 text-center">
              <h2 className="text-lg font-bold text-slate-950">
                You are all caught up.
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                There is nothing to show here right now.
              </p>
            </div>
          )}

          {!loading && error && (
            <div className="px-4 py-12 text-center" role="alert">
              <p className="text-sm font-medium text-rose-700">{error}</p>
              <button
                className={`${secondaryButtonClass} mt-4`}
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
            <ul className="space-y-2">
              {items.map((notification) => (
                <li key={notification.id}>
                  <NotificationItem
                    notification={notification}
                    onSelect={handleSelect}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        {!loading && !error && items.length > 0 && (
          <Pagination
            loading={loading}
            meta={meta}
            onPageChange={(nextPage) =>
              updateFilters(
                { page: nextPage > 1 ? nextPage : null },
                { resetPage: false },
              )
            }
            page={page}
          />
        )}
      </section>
    </div>
  )
}

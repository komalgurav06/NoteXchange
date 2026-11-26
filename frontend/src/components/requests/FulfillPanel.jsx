import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { fetchMyNotes } from '../../api/notes'
import { fulfillRequest } from '../../api/requests'
import { useAuth } from '../../auth/useAuth'
import Alert from '../Alert'
import { messageForError } from '../../utils/errors'
import { formatDateTime } from '../../utils/format'
import { primaryButtonClass } from '../../utils/styles'

export default function FulfillPanel({ request, onFulfilled }) {
  const { user } = useAuth()
  const [notes, setNotes] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')
    setSelectedId('')

    async function loadNotes() {
      try {
        const first = await fetchMyNotes({ page: 1 })
        let all = Array.isArray(first?.data) ? first.data : []
        const lastPage = Math.max(1, Number(first?.meta?.last_page ?? 1))

        for (let page = 2; page <= lastPage; page += 1) {
          if (!active) {
            return
          }

          const next = await fetchMyNotes({ page })
          all = all.concat(Array.isArray(next?.data) ? next.data : [])
        }

        if (!active) {
          return
        }

        const requestTime = new Date(request.created_at).getTime()

        const eligible = Number.isFinite(requestTime)
          ? all.filter((note) => {
              const noteTime = new Date(note.created_at).getTime()

              return (
                note.status === 'published' &&
                String(note.uploader?.id ?? '') === String(user?.id ?? '') &&
                String(note.subject?.id ?? '') === String(request.subject?.id ?? '') &&
                Number.isFinite(noteTime) &&
                noteTime > requestTime
              )
            })
          : []

        setNotes(eligible)
      } catch (loadError) {
        if (active) {
          setNotes([])
          setError(messageForError(loadError, 'Your notes could not be loaded.'))
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadNotes()

    return () => {
      active = false
    }
  }, [request.created_at, request.subject?.id, user?.id, reloadKey])

  async function handleFulfill() {
    if (!selectedId || busy) {
      return
    }

    setBusy(true)
    setMessage('')

    try {
      const response = await fulfillRequest(request.id, selectedId)

      setMessage('Request fulfilled.')
      onFulfilled?.(response?.data)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        onFulfilled?.()
        setMessage('This request is no longer open. The details have been refreshed.')
      } else if (error instanceof ApiError && error.status === 403) {
        onFulfilled?.()
        setMessage('You cannot fulfill your own request. The details have been refreshed.')
      } else {
        setMessage(messageForError(error, 'Unable to fulfill the request.'))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      aria-labelledby="fulfill-panel-title"
      className="mt-6 rounded-3xl border border-indigo-200 bg-indigo-50/60 p-5 sm:p-6"
    >
      <h2 className="text-lg font-bold text-slate-950" id="fulfill-panel-title">
        I have the notes, fulfill this request
      </h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">
        Choose one of your published notes for this subject uploaded after this request.
      </p>

      <div aria-live="polite" className="mt-4 space-y-3">
        {message && (
          <Alert variant={message.startsWith('Request fulfilled') ? 'success' : 'warning'}>
            {message}{' '}
            <Link
              className="font-semibold underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              to={`/requests/${request.id}`}
            >
              View request
            </Link>
          </Alert>
        )}

        {error && (
          <div className="flex flex-wrap items-center gap-3">
            <Alert variant="error">{error}</Alert>
            <button
              className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
              onClick={() => setReloadKey((value) => value + 1)}
              type="button"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="mt-4 text-sm font-medium text-slate-600" role="status">
          Loading your notes...
        </p>
      ) : !error && notes.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-5 py-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            You have no notes for this subject uploaded after this request
          </p>
          <Link className={`${primaryButtonClass} mt-4`} to="/notes/new">
            Upload notes
          </Link>
        </div>
      ) : (
        !error && (
          <>
            <fieldset className="mt-4 space-y-2">
              <legend className="sr-only">Choose a note to fulfill this request</legend>
              {notes.map((note) => (
                <label
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 transition hover:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-600"
                  key={note.id}
                >
                  <input
                    checked={selectedId === note.id}
                    className="mt-1 h-4 w-4 accent-indigo-600"
                    name="fulfill-note"
                    onChange={() => setSelectedId(note.id)}
                    type="radio"
                    value={note.id}
                  />
                  <span className="min-w-0">
                    <span className="block whitespace-pre-wrap text-sm font-semibold text-slate-900">
                      {note.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {formatDateTime(note.created_at)}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                className={primaryButtonClass}
                disabled={!selectedId || busy}
                onClick={handleFulfill}
                type="button"
              >
                {busy ? 'Fulfilling...' : 'Confirm fulfillment'}
              </button>
              <span className="text-xs text-slate-500" role="status">
                {selectedId ? '1 note selected' : 'Select a note to continue'}
              </span>
            </div>
          </>
        )
      )}
    </section>
  )
}

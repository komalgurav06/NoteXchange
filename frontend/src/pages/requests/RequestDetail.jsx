import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { closeRequest, fetchRequest } from '../../api/requests'
import { useAuth } from '../../auth/useAuth'
import Alert from '../../components/Alert'
import ConfirmDialog from '../../components/ConfirmDialog'
import FulfillPanel from '../../components/requests/FulfillPanel'
import RemoveRequestDialog from '../../components/requests/RemoveRequestDialog'
import RequestSkeleton from '../../components/requests/RequestSkeleton'
import RequestStatusBadge from '../../components/requests/RequestStatusBadge'
import RequestTaxonomyChips from '../../components/requests/RequestTaxonomyChips'
import UpvoteButton from '../../components/requests/UpvoteButton'
import { messageForError } from '../../utils/errors'
import { formatDateTime } from '../../utils/format'
import { isObjectId } from '../../utils/notes'
import { requestStatusLabel } from '../../utils/requests'
import { dangerButtonClass, secondaryButtonClass } from '../../utils/styles'

export default function RequestDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [request, setRequest] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [notice, setNotice] = useState('')
  const [closeOpen, setCloseOpen] = useState(false)
  const [closeBusy, setCloseBusy] = useState(false)
  const [closeError, setCloseError] = useState('')
  const [removeOpen, setRemoveOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const requestIdRef = useRef(0)
  const validId = isObjectId(id)

  useEffect(() => {
    const controller = new AbortController()
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId

    setLoading(true)
    setError('')
    setNotFound(false)
    setNotice('')

    if (!validId) {
      setRequest(null)
      setNotFound(true)
      setLoading(false)
      return () => controller.abort()
    }

    fetchRequest(id, { signal: controller.signal })
      .then((response) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setRequest(response?.data ?? null)
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError' || requestId !== requestIdRef.current) {
          return
        }

        if (loadError instanceof ApiError && loadError.status === 404) {
          setRequest(null)
          setNotFound(true)
          return
        }

        setRequest(null)
        setError(messageForError(loadError, 'Request could not be loaded. Please try again.'))
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [id, validId, reloadKey])

  function refresh() {
    setReloadKey((value) => value + 1)
  }

  async function handleClose() {
    if (closeBusy) {
      return
    }

    setCloseBusy(true)
    setCloseError('')

    try {
      const response = await closeRequest(id)

      if (response?.data?.id) {
        setRequest((current) => ({
          ...current,
          ...response.data,
          my_upvoted: current?.my_upvoted ?? false,
        }))
      } else {
        refresh()
      }

      setCloseOpen(false)
      setNotice('Request closed.')
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setCloseOpen(false)
        setNotice('This request has already been updated. The details were refreshed.')
        refresh()
      } else if (error instanceof ApiError && error.status === 403) {
        setCloseError('Only the requester can close this request.')
      } else {
        setCloseError(messageForError(error, 'Unable to close the request.'))
      }
    } finally {
      setCloseBusy(false)
    }
  }

  function handleFulfilled(updatedRequest) {
    if (updatedRequest?.id) {
      setRequest((current) => ({ ...current, ...updatedRequest }))
      setNotice('Request fulfilled.')
    } else {
      refresh()
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl">
        <RequestSkeleton />
        <div className="mt-4">
          <RequestSkeleton />
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-950">Request not found</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This request does not exist or is no longer available.
        </p>
        <Link className={`${secondaryButtonClass} mt-6`} to="/requests">
          Back to requests
        </Link>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-rose-50 px-6 py-14 text-center" role="alert">
        <h1 className="text-xl font-bold text-rose-900">Unable to load this request</h1>
        <p className="mt-2 text-sm font-medium text-rose-800">{error}</p>
        <button
          className="mt-5 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          onClick={refresh}
          type="button"
        >
          Try again
        </button>
      </div>
    )
  }

  if (!request) {
    return null
  }

  const isOpen = request.status === 'open'
  const isMine = Boolean(request.is_mine)
  const isSuperAdmin = user?.role === 'super_admin'
  const canClose = isOpen && isMine

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        className="inline-flex items-center gap-1 rounded-lg text-sm font-semibold text-slate-600 transition hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        to="/requests"
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to requests
      </Link>

      <div aria-live="polite" className="mt-4">
        {notice && <Alert variant="success">{notice}</Alert>}
      </div>

      <article className="mt-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <RequestStatusBadge status={request.status} />
              <span className="text-xs text-slate-500">
                Requested {formatDateTime(request.created_at)}
              </span>
            </div>
            <h1 className="mt-3 whitespace-pre-wrap text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {request.topic}
            </h1>
          </div>

          <UpvoteButton
            onRefresh={refresh}
            onUpdate={(updates) =>
              setRequest((current) => ({ ...current, ...updates }))
            }
            request={request}
          />
        </div>

        <div className="mt-5">
          <RequestTaxonomyChips request={request} />
        </div>

        {request.description ? (
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-700">
            {request.description}
          </p>
        ) : (
          <p className="mt-5 text-sm italic leading-6 text-slate-500">
            No description was provided.
          </p>
        )}

        <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Requested by
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-800">
              {request.requester?.name ?? 'Unknown student'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Current status
            </dt>
            <dd className="mt-1 text-sm font-semibold text-slate-800">
              {requestStatusLabel(request.status)}
              {request.fulfilled_at ? ` · ${formatDateTime(request.fulfilled_at)}` : ''}
            </dd>
          </div>
        </dl>

        {request.status === 'fulfilled' && request.fulfilled_note?.id && (
          <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
            <p className="text-sm font-semibold text-emerald-900">
              Fulfilled by this note
            </p>
            <Link
              className="mt-1 inline-block font-semibold text-emerald-800 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              to={`/notes/${request.fulfilled_note.id}`}
            >
              {request.fulfilled_note.title}
            </Link>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-5">
          {canClose && (
            <button
              className={secondaryButtonClass}
              onClick={() => {
                setCloseError('')
                setCloseOpen(true)
              }}
              type="button"
            >
              Close request
            </button>
          )}
          {isSuperAdmin && (
            <button
              className={dangerButtonClass}
              onClick={() => setRemoveOpen(true)}
              type="button"
            >
              Remove request
            </button>
          )}
          {!canClose && !isSuperAdmin && (
            <p className="text-xs text-slate-500">
              Only the requester can close a request.
            </p>
          )}
        </div>
      </article>

      {isOpen && !isMine && (
        <FulfillPanel onFulfilled={handleFulfilled} request={request} />
      )}

      <ConfirmDialog
        busy={closeBusy}
        confirmLabel="Close request"
        description="Close this request when you no longer need it. This cannot be undone."
        error={closeError}
        onCancel={() => {
          if (!closeBusy) {
            setCloseOpen(false)
          }
        }}
        onConfirm={handleClose}
        open={closeOpen}
        title="Close request"
      />

      <RemoveRequestDialog
        onClose={() => setRemoveOpen(false)}
        onRemoved={() =>
          navigate('/requests', {
            state: { notice: 'Request removed.' },
          })
        }
        open={removeOpen}
        request={request}
      />
    </div>
  )
}

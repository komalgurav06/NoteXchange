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
import { Card, PageHeader } from '../../components/ui'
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
      <div className="w-full min-w-0">
        <RequestSkeleton />
        <div className="mt-4">
          <RequestSkeleton />
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="nx-panel mx-auto max-w-2xl px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-fg">Request not found</h1>
        <p className="mt-2 text-sm leading-6 text-fg-secondary">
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
      <div className="nx-panel mx-auto max-w-2xl border-danger bg-danger-soft px-6 py-14 text-center" role="alert">
        <h1 className="text-xl font-bold text-danger">Unable to load this request</h1>
        <p className="mt-2 text-sm font-medium text-danger">{error}</p>
        <button
          className={`${secondaryButtonClass} mt-5`}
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
    <div className="w-full min-w-0">
      <Link
        className="nx-link-button"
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

      <PageHeader
        actions={
          <UpvoteButton
            onRefresh={refresh}
            onUpdate={(updates) =>
              setRequest((current) => ({ ...current, ...updates }))
            }
            request={request}
          />
        }
        compact
        description={`Requested by ${request.requester?.name ?? 'Unknown student'}`}
        eyebrow="Notes request"
        title={<span className="whitespace-pre-wrap">{request.topic}</span>}
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <RequestStatusBadge status={request.status} />
          <span className="nx-hint">Requested {formatDateTime(request.created_at)}</span>
        </div>
      </PageHeader>

      <Card className="mt-6 p-5 sm:p-7">
        <RequestTaxonomyChips request={request} />

        {request.description ? (
          <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-fg-secondary">
            {request.description}
          </p>
        ) : (
          <p className="mt-5 text-sm italic leading-6 text-fg-muted">
            No description was provided.
          </p>
        )}

        <dl className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <div>
            <dt className="nx-stat__label">Requested by</dt>
            <dd className="mt-1 text-sm font-semibold text-fg">
              {request.requester?.name ?? 'Unknown student'}
            </dd>
          </div>
          <div>
            <dt className="nx-stat__label">Current status</dt>
            <dd className="mt-1 text-sm font-semibold text-fg">
              {requestStatusLabel(request.status)}
              {request.fulfilled_at ? ` · ${formatDateTime(request.fulfilled_at)}` : ''}
            </dd>
          </div>
        </dl>

        {request.status === 'fulfilled' && request.fulfilled_note?.id && (
          <div className="mt-5 rounded-lg border border-success bg-success-soft px-5 py-4">
            <p className="text-sm font-semibold text-success">
              Fulfilled by this note
            </p>
            <Link
              className="nx-link-button mt-1"
              to={`/notes/${request.fulfilled_note.id}`}
            >
              {request.fulfilled_note.title}
            </Link>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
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
            <p className="nx-hint">
              Only the requester can close a request.
            </p>
          )}
        </div>
      </Card>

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

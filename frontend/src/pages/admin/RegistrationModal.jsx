import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  approveUser,
  fetchIdCard,
  fetchRegistration,
  reactivateUser,
  rejectUser,
  suspendUser,
} from '../../api/admin'
import { ApiError } from '../../api/client'
import Modal from '../../components/Modal'
import StatusBadge from '../../components/StatusBadge'
import { departmentLabel, formatDateTime, semesterLabel } from '../../utils/format'

function DetailItem({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-slate-900">{children}</dd>
    </div>
  )
}

function ReasonEditor({
  id,
  title,
  description,
  value,
  onChange,
  error,
  disabled,
  submitLabel,
  tone,
  onCancel,
  onSubmit,
}) {
  const submitClass =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-600'
      : 'bg-amber-600 hover:bg-amber-700 focus-visible:ring-amber-600'

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <label className="block text-sm font-bold text-slate-900" htmlFor={id}>
        {title}
      </label>
      <p className="mt-1 text-xs leading-5 text-slate-600">{description}</p>
      <textarea
        aria-describedby={`${id}-help`}
        aria-invalid={Boolean(error)}
        className={`mt-3 block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-950 shadow-sm focus:outline-none focus:ring-2 ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
            : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
        }`}
        disabled={disabled}
        id={id}
        maxLength={500}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Write a clear reason for the student."
        rows={4}
        value={value}
      />
      <div className="mt-1.5 flex items-start justify-between gap-3 text-xs">
        <span
          className={error ? 'font-medium text-rose-600' : 'text-slate-500'}
          id={`${id}-help`}
          role={error ? 'alert' : undefined}
        >
          {error || 'Minimum 5 characters, maximum 500.'}
        </span>
        <span className="shrink-0 text-slate-400">{value.length}/500</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className={`inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${submitClass}`}
          disabled={disabled}
          onClick={onSubmit}
          type="button"
        >
          {disabled ? 'Working...' : submitLabel}
        </button>
        <button
          className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={disabled}
          onClick={onCancel}
          type="button"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

export default function RegistrationModal({
  registration,
  onClose,
  onSuccess,
  onConflict,
}) {
  const [detail, setDetail] = useState(registration)
  const [detailLoading, setDetailLoading] = useState(true)
  const [detailError, setDetailError] = useState('')
  const [idCard, setIdCard] = useState({ status: 'idle', url: '', error: '' })
  const [zoomOpen, setZoomOpen] = useState(false)
  const [actionMode, setActionMode] = useState(null)
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  const zoomCloseRef = useRef(null)

  useEffect(() => {
    let active = true

    fetchRegistration(registration.id)
      .then((response) => {
        if (active) {
          setDetail(response?.data ?? registration)
        }
      })
      .catch((error) => {
        if (active) {
          setDetailError(
            error instanceof ApiError
              ? error.message
              : 'The latest details could not be loaded.',
          )
        }
      })
      .finally(() => {
        if (active) {
          setDetailLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [registration])

  useEffect(() => {
    return () => {
      if (idCard.url) {
        URL.revokeObjectURL(idCard.url)
      }
    }
  }, [idCard.url])

  useEffect(() => {
    if (!zoomOpen) {
      return undefined
    }

    zoomCloseRef.current?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setZoomOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [zoomOpen])

  function resetAction() {
    setActionMode(null)
    setReason('')
    setReasonError('')
    setActionError('')
  }

  function beginAction(mode) {
    setActionMode(mode)
    setReason('')
    setReasonError('')
    setActionError('')
  }

  async function loadIdCard() {
    setIdCard({ status: 'loading', url: '', error: '' })

    try {
      const blob = await fetchIdCard(detail.id)
      const url = URL.createObjectURL(blob)
      setIdCard({ status: 'ready', url, error: '' })
    } catch (error) {
      setIdCard({
        status: 'error',
        url: '',
        error:
          error instanceof ApiError
            ? error.message || 'The ID card could not be loaded.'
            : 'The ID card could not be loaded.',
      })
    }
  }

  async function runAction(kind) {
    if (actionLoading) {
      return
    }

    const trimmedReason = reason.trim()

    if (
      (kind === 'reject' || kind === 'suspend') &&
      (trimmedReason.length < 5 || trimmedReason.length > 500)
    ) {
      setReasonError('Reason must be between 5 and 500 characters.')
      return
    }

    setActionLoading(true)
    setActionError('')
    setReasonError('')

    try {
      if (kind === 'approve') {
        await approveUser(detail.id)
      } else if (kind === 'reject') {
        await rejectUser(detail.id, trimmedReason)
      } else if (kind === 'suspend') {
        await suspendUser(detail.id, trimmedReason)
      } else {
        await reactivateUser(detail.id)
      }

      onSuccess(kind)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 409) {
          setActionError(error.message)
          onConflict()
        } else if (error.status === 422) {
          const reasonMessage = error.fieldError('reason')

          if (reasonMessage) {
            setReasonError(reasonMessage)
          } else {
            setActionError(error.message)
          }
        } else if (error.status === 0) {
          setActionError(
            'Unable to reach the server. Check your connection and try again.',
          )
        } else {
          setActionError(
            error.message || 'The action could not be completed. Please try again.',
          )
        }
      } else {
        setActionError('Something went wrong. Please try again.')
      }
    } finally {
      setActionLoading(false)
    }
  }

  const canAct = !actionLoading

  return (
    <Modal labelledBy="registration-detail-title" onClose={onClose} open>
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur sm:px-6">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Registration details
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2
              className="truncate text-xl font-bold tracking-tight text-slate-950"
              id="registration-detail-title"
            >
              {detail.name}
            </h2>
            <StatusBadge status={detail.status} />
          </div>
          <p className="mt-1 truncate text-sm text-slate-500">{detail.email}</p>
        </div>
        <button
          aria-label="Close registration details"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
          data-autofocus
          onClick={onClose}
          type="button"
        >
          <svg
            aria-hidden="true"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>

      <div className="px-5 py-5 sm:px-6">
        {detailLoading && (
          <p
            className="mb-4 inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600"
            role="status"
          >
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600"
            />
            Refreshing details...
          </p>
        )}

        {detailError && (
          <div
            className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
            role="alert"
          >
            {detailError}
          </div>
        )}

        <dl className="grid gap-4 sm:grid-cols-2">
          <DetailItem label="Full name">{detail.name}</DetailItem>
          <DetailItem label="Email">{detail.email}</DetailItem>
          <DetailItem label="Enrollment number">
            {detail.enrollment_number || '—'}
          </DetailItem>
          <DetailItem label="Department">
            {departmentLabel(detail.department)}
          </DetailItem>
          <DetailItem label="Semester">{semesterLabel(detail.semester)}</DetailItem>
          <DetailItem label="Registration date">
            {formatDateTime(detail.created_at)}
          </DetailItem>
          <DetailItem label="Status">
            <StatusBadge status={detail.status} />
          </DetailItem>
        </dl>

        {detail.rejection_reason && (
          <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
              Rejection reason
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-rose-900">
              {detail.rejection_reason}
            </p>
          </div>
        )}

        {detail.suspension_reason && (
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
              Suspension reason
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-amber-900">
              {detail.suspension_reason}
            </p>
          </div>
        )}

        <section className="mt-6 rounded-2xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-950">College ID card</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Private file. Only the super admin can view it.
              </p>
            </div>

            {idCard.status === 'idle' && detail.has_id_card && (
              <button
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                onClick={loadIdCard}
                type="button"
              >
                View ID card
              </button>
            )}
          </div>

          {!detail.has_id_card && (
            <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              No ID card is available for this registration.
            </p>
          )}

          {idCard.status === 'loading' && (
            <div
              className="mt-4 flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-5 text-sm text-slate-600"
              role="status"
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600"
              />
              Loading ID card...
            </div>
          )}

          {idCard.status === 'error' && (
            <div
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              role="alert"
            >
              <p>{idCard.error}</p>
              <button
                className="mt-2 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                onClick={loadIdCard}
                type="button"
              >
                Try again
              </button>
            </div>
          )}

          {idCard.status === 'ready' && (
            <div className="mt-4">
              <button
                aria-label={`Zoom ID card image for ${detail.name}`}
                className="block w-full cursor-zoom-in rounded-xl bg-slate-100 p-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                onClick={() => setZoomOpen(true)}
                type="button"
              >
                <img
                  alt={`College ID card for ${detail.name}`}
                  className="mx-auto max-h-72 w-full rounded-lg object-contain"
                  src={idCard.url}
                />
              </button>
              <p className="mt-2 text-center text-xs text-slate-500">
                Click the image to zoom.
              </p>
            </div>
          )}
        </section>

        <section className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-bold text-slate-950">Actions</h3>

          {actionError && (
            <div
              className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
              role="alert"
            >
              {actionError}
            </div>
          )}

          <div className="mt-3 space-y-3">
            {detail.status === 'pending' && actionMode === null && (
              <div className="flex flex-wrap gap-2">
                <button
                  className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={!canAct}
                  onClick={() => beginAction('approve')}
                  type="button"
                >
                  Approve
                </button>
                <button
                  className="inline-flex items-center justify-center rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={!canAct}
                  onClick={() => beginAction('reject')}
                  type="button"
                >
                  Reject
                </button>
              </div>
            )}

            {detail.status === 'pending' && actionMode === 'approve' && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-sm font-bold text-emerald-900">
                  Approve this registration?
                </p>
                <p className="mt-1 text-sm leading-6 text-emerald-800">
                  {detail.name} will be able to log in and access NoteXchange.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={!canAct}
                    onClick={() => runAction('approve')}
                    type="button"
                  >
                    {actionLoading ? 'Approving...' : 'Confirm approval'}
                  </button>
                  <button
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={actionLoading}
                    onClick={resetAction}
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {detail.status === 'pending' && actionMode === 'reject' && (
              <ReasonEditor
                description="This reason will be shown to the student. Be specific and respectful."
                disabled={actionLoading}
                error={reasonError}
                id="reject-reason"
                onCancel={resetAction}
                onChange={setReason}
                onSubmit={() => runAction('reject')}
                submitLabel="Reject registration"
                title="Reason for rejection"
                tone="danger"
                value={reason}
              />
            )}

            {detail.status === 'approved' && actionMode === null && (
              <button
                className="inline-flex items-center justify-center rounded-xl border border-amber-300 bg-white px-4 py-2.5 text-sm font-semibold text-amber-700 transition hover:bg-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!canAct}
                onClick={() => beginAction('suspend')}
                type="button"
              >
                Suspend
              </button>
            )}

            {detail.status === 'approved' && actionMode === 'suspend' && (
              <ReasonEditor
                description="This reason will be shown to the student. Be specific and respectful."
                disabled={actionLoading}
                error={reasonError}
                id="suspend-reason"
                onCancel={resetAction}
                onChange={setReason}
                onSubmit={() => runAction('suspend')}
                submitLabel="Suspend student"
                title="Reason for suspension"
                tone="warning"
                value={reason}
              />
            )}

            {detail.status === 'suspended' && (
              <button
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!canAct}
                onClick={() => runAction('reactivate')}
                type="button"
              >
                {actionLoading ? 'Reactivating...' : 'Reactivate'}
              </button>
            )}

            {detail.status === 'rejected' && (
              <p className="text-sm text-slate-600">
                No action is available for a rejected registration.
              </p>
            )}
          </div>
        </section>
      </div>

      {zoomOpen &&
        idCard.url &&
        createPortal(
          <div
            aria-label="ID card preview"
          aria-modal="true"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setZoomOpen(false)
            }
          }}
          role="dialog"
        >
          <button
            aria-label="Close ID card preview"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            onClick={() => setZoomOpen(false)}
            ref={zoomCloseRef}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
          <img
            alt={`College ID card for ${detail.name}`}
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
            src={idCard.url}
          />
          </div>,
          document.body,
        )}
    </Modal>
  )
}

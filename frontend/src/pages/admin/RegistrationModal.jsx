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
import { Skeleton } from '../../components/ui'
import { departmentLabel, formatDateTime, semesterLabel } from '../../utils/format'
import {
  dangerButtonClass,
  fieldClass,
  iconButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../utils/styles'

function DetailItem({ label, children }) {
  return (
    <div className="nx-stat">
      <dt className="nx-stat__label">{label}</dt>
      <dd className="nx-stat__value mt-2 text-sm font-semibold text-fg">{children}</dd>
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
    tone === 'danger' ? dangerButtonClass : primaryButtonClass

  return (
    <div className="nx-panel nx-panel__body">
      <div className="nx-field">
        <label className="nx-label" htmlFor={id}>
          {title}
        </label>
        <p className="nx-hint">{description}</p>
        <textarea
          aria-describedby={`${id}-help`}
          aria-invalid={Boolean(error)}
          className={fieldClass(Boolean(error))}
          disabled={disabled}
          id={id}
          maxLength={500}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Write a clear reason for the student."
          rows={4}
          value={value}
        />
        <div className="flex items-start justify-between gap-3 text-xs">
          <span
            className={error ? 'nx-field-error' : 'text-fg-muted'}
            id={`${id}-help`}
            role={error ? 'alert' : undefined}
          >
            {error || 'Minimum 5 characters, maximum 500.'}
          </span>
          <span className="shrink-0 text-fg-muted">{value.length}/500</span>
        </div>
      </div>
      <div className="nx-toolbar mt-4">
        <button
          className={`${submitClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
          disabled={disabled}
          onClick={onSubmit}
          type="button"
        >
          {disabled ? 'Working...' : submitLabel}
        </button>
        <button
          className={`${secondaryButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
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
      <div className="nx-modal__header sticky top-0 z-10 bg-surface-card/95 backdrop-blur">
        <div className="min-w-0">
          <p className="nx-eyebrow">Registration details</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2
              className="truncate text-xl font-bold tracking-tight text-fg"
              id="registration-detail-title"
            >
              {detail.name}
            </h2>
            <StatusBadge status={detail.status} />
          </div>
          <p className="mt-1 truncate text-sm text-fg-secondary">{detail.email}</p>
        </div>
        <button
          aria-label="Close registration details"
          className={`${iconButtonClass} shrink-0 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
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

      <div className="nx-modal__body space-y-5">
        {detailLoading && (
          <div className="nx-panel nx-panel__body flex flex-wrap items-center gap-3" role="status">
            <Skeleton className="h-4 w-24" />
            <p className="text-sm text-fg-secondary">Refreshing details...</p>
          </div>
        )}

        {detailError && (
          <div className="nx-alert nx-alert--warning" role="alert">
            {detailError}
          </div>
        )}

        <dl className="nx-stat-grid">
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
          <div className="nx-alert nx-alert--error">
            <p className="text-xs font-bold uppercase tracking-wide">Rejection reason</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
              {detail.rejection_reason}
            </p>
          </div>
        )}

        {detail.suspension_reason && (
          <div className="nx-alert nx-alert--warning">
            <p className="text-xs font-bold uppercase tracking-wide">Suspension reason</p>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-6">
              {detail.suspension_reason}
            </p>
          </div>
        )}

        <section className="nx-panel">
          <div className="nx-panel-head">
            <div>
              <h3 className="nx-panel-title">College ID card</h3>
              <p className="nx-panel-subtitle">
                Private file. Only the super admin can view it.
              </p>
            </div>

            {idCard.status === 'idle' && detail.has_id_card && (
              <button
                className={`${primaryButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                onClick={loadIdCard}
                type="button"
              >
                View ID card
              </button>
            )}
          </div>

          <div className="nx-panel__body">
            {!detail.has_id_card && (
              <p className="rounded-xl bg-surface-subtle px-4 py-3 text-sm text-fg-secondary">
                No ID card is available for this registration.
              </p>
            )}

            {idCard.status === 'loading' && (
              <div
                className="flex items-center gap-3 rounded-xl bg-surface-subtle px-4 py-5 text-sm text-fg-secondary"
                role="status"
              >
                <Skeleton className="h-4 w-4 rounded-full" />
                Loading ID card...
              </div>
            )}

            {idCard.status === 'error' && (
              <div
                className="nx-alert nx-alert--error"
                role="alert"
              >
                <p>{idCard.error}</p>
                <button
                  className={`${secondaryButtonClass} mt-2 px-3 py-1.5 text-xs`}
                  onClick={loadIdCard}
                  type="button"
                >
                  Try again
                </button>
              </div>
            )}

            {idCard.status === 'ready' && (
              <div>
                <button
                  aria-label={`Zoom ID card image for ${detail.name}`}
                  className="block w-full cursor-zoom-in rounded-xl border border-line bg-surface-subtle p-2 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                  onClick={() => setZoomOpen(true)}
                  type="button"
                >
                  <img
                    alt={`College ID card for ${detail.name}`}
                    className="mx-auto max-h-72 w-full rounded-lg object-contain"
                    src={idCard.url}
                  />
                </button>
                <p className="nx-hint mt-2 text-center">
                  Click the image to zoom.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="border-t border-line pt-5">
          <h3 className="nx-panel-title">Actions</h3>

          {actionError && (
            <div
              className="nx-alert nx-alert--error mt-3 font-semibold"
              role="alert"
            >
              {actionError}
            </div>
          )}

          <div className="nx-toolbar mt-3">
            {detail.status === 'pending' && actionMode === null && (
              <>
                <button
                  className={`${primaryButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                  disabled={!canAct}
                  onClick={() => beginAction('approve')}
                  type="button"
                >
                  Approve
                </button>
                <button
                  className={`${dangerButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                  disabled={!canAct}
                  onClick={() => beginAction('reject')}
                  type="button"
                >
                  Reject
                </button>
              </>
            )}

            {detail.status === 'pending' && actionMode === 'approve' && (
              <div className="nx-alert nx-alert--success w-full">
                <p className="font-bold">Approve this registration?</p>
                <p className="mt-1 text-sm leading-6">
                  {detail.name} will be able to log in and access NoteXchange.
                </p>
                <div className="nx-toolbar mt-3">
                  <button
                    className={`${primaryButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                    disabled={!canAct}
                    onClick={() => runAction('approve')}
                    type="button"
                  >
                    {actionLoading ? 'Approving...' : 'Confirm approval'}
                  </button>
                  <button
                    className={`${secondaryButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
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
              <div className="w-full">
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
              </div>
            )}

            {detail.status === 'approved' && actionMode === null && (
              <button
                className={`${secondaryButtonClass} border-danger/40 text-danger hover:bg-danger-soft focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                disabled={!canAct}
                onClick={() => beginAction('suspend')}
                type="button"
              >
                Suspend
              </button>
            )}

            {detail.status === 'approved' && actionMode === 'suspend' && (
              <div className="w-full">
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
              </div>
            )}

            {detail.status === 'suspended' && (
              <button
                className={`${primaryButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                disabled={!canAct}
                onClick={() => runAction('reactivate')}
                type="button"
              >
                {actionLoading ? 'Reactivating...' : 'Reactivate'}
              </button>
            )}

            {detail.status === 'rejected' && (
              <p className="text-sm text-fg-secondary">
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
            className="fixed inset-0 z-[60] flex items-center justify-center bg-scrim p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setZoomOpen(false)
              }
            }}
            role="dialog"
          >
            <button
              aria-label="Close ID card preview"
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-on-dark/10 text-on-dark transition hover:bg-on-dark/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-on-dark"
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
              className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-panel"
              src={idCard.url}
            />
          </div>,
          document.body,
        )}
    </Modal>
  )
}

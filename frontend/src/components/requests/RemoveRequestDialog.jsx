import { useEffect, useState } from 'react'
import { removeRequest } from '../../api/requests'
import FieldError from '../FieldError'
import Modal from '../Modal'
import { messageForError } from '../../utils/errors'
import { dangerButtonClass, fieldClass, secondaryButtonClass } from '../../utils/styles'

export default function RemoveRequestDialog({ open, request, onClose, onRemoved }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setReason('')
      setError('')
      setFieldError('')
      setBusy(false)
    }
  }, [open])

  async function handleConfirm() {
    if (busy || !request?.id) {
      return
    }

    const trimmed = reason.trim()

    if (trimmed.length < 5 || trimmed.length > 300) {
      setFieldError('Reason must be between 5 and 300 characters.')
      return
    }

    setBusy(true)
    setError('')
    setFieldError('')

    try {
      await removeRequest(request.id, trimmed)
      onRemoved?.()
    } catch (requestError) {
      if (requestError?.status === 422) {
        const message = requestError.errors?.reason?.[0]

        setFieldError(message || 'Reason must be between 5 and 300 characters.')
        setError(requestError.message || 'Please review the reason.')
      } else if (requestError?.status === 409) {
        setError('This request has already been removed.')
      } else {
        setError(messageForError(requestError, 'Unable to remove the request.'))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      labelledBy="remove-request-title"
      onClose={() => {
        if (!busy) {
          onClose()
        }
      }}
      open={open}
    >
      <div className="p-5 sm:p-6">
        <h2
          className="text-xl font-bold tracking-tight text-slate-950"
          id="remove-request-title"
        >
          Remove request
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          This hides the request from students. Provide a reason for the audit log.
        </p>

        <div aria-live="polite" className="mt-4">
          {error && (
            <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="remove-reason"
            >
              Reason *
            </label>
            <span className="text-xs text-slate-500">{reason.length}/300</span>
          </div>
          <textarea
            aria-describedby={fieldError ? 'remove-reason-error' : undefined}
            aria-invalid={Boolean(fieldError)}
            className={`mt-1.5 ${fieldClass(Boolean(fieldError))}`}
            data-autofocus=""
            id="remove-reason"
            maxLength={300}
            onChange={(event) => {
              setReason(event.target.value)
              setFieldError('')
            }}
            rows={4}
            value={reason}
          />
          <FieldError id="remove-reason-error" message={fieldError} />
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            className={secondaryButtonClass}
            disabled={busy}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className={dangerButtonClass}
            disabled={busy}
            onClick={handleConfirm}
            type="button"
          >
            {busy ? 'Removing...' : 'Remove request'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

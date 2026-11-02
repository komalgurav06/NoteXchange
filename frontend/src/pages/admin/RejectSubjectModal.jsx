import { useState } from 'react'
import { rejectSubject } from '../../api/admin'
import { ApiError } from '../../api/client'
import Alert from '../../components/Alert'
import FieldError from '../../components/FieldError'
import Modal from '../../components/Modal'
import { messageForError } from '../../utils/errors'
import { fieldClass, secondaryButtonClass } from '../../utils/styles'

export default function RejectSubjectModal({ subject, onClose, onSaved }) {
  const [reason, setReason] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    const trimmed = reason.trim()

    if (trimmed.length < 5) {
      setFieldError('Reason must be at least 5 characters.')
      return
    }

    if (trimmed.length > 300) {
      setFieldError('Reason must be 300 characters or fewer.')
      return
    }

    setSaving(true)
    setError('')
    setFieldError('')

    try {
      await rejectSubject(subject.id, trimmed)
      onSaved('Subject suggestion rejected.')
    } catch (rejectError) {
      if (rejectError instanceof ApiError) {
        if (rejectError.status === 422) {
          setFieldError(
            rejectError.fieldError('reason') ||
              'Please enter a valid rejection reason.',
          )
        } else if (rejectError.status === 409) {
          setError(rejectError.message)
        } else if (rejectError.status === 404) {
          setError('This suggestion no longer exists.')
        } else if (rejectError.status === 429) {
          setError('Too many requests. Please wait a moment and try again.')
        } else {
          setError(messageForError(rejectError, 'The subject could not be rejected.'))
        }
      } else {
        setError('Something went wrong. Please try again.')
      }
      setSaving(false)
    }
  }

  return (
    <Modal labelledBy="reject-subject-title" onClose={onClose} open>
      <form noValidate onSubmit={handleSubmit}>
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-bold text-slate-950" id="reject-subject-title">
            Reject subject suggestion
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Explain why this suggestion is being rejected. The student will be notified.
          </p>
        </div>

        <div className="px-5 py-5 sm:px-6">
          {error && (
            <Alert className="mb-5" variant="error">
              {error}
            </Alert>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Suggestion
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {subject?.name || 'Unnamed subject'}
            </p>
          </div>

          <div className="mt-5">
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="reject-reason"
            >
              Rejection reason
            </label>
            <textarea
              aria-describedby={fieldError ? 'reject-reason-error' : 'reject-reason-hint'}
              aria-invalid={Boolean(fieldError)}
              className={`mt-1.5 ${fieldClass(Boolean(fieldError))}`}
              data-autofocus
              id="reject-reason"
              maxLength={300}
              onChange={(event) => {
                setReason(event.target.value)
                setFieldError('')
                setError('')
              }}
              placeholder="e.g. This subject is already listed under a different name."
              rows={4}
              value={reason}
            />
            <div className="mt-1.5 flex items-start justify-between gap-3">
              <FieldError id="reject-reason-error" message={fieldError} />
              <p className="shrink-0 text-xs text-slate-500" id="reject-reason-hint">
                {reason.length}/300
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
          <button
            className={secondaryButtonClass}
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={saving}
            type="submit"
          >
            {saving ? 'Rejecting...' : 'Reject suggestion'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

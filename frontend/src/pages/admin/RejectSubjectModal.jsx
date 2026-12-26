import { useState } from 'react'
import { rejectSubject } from '../../api/admin'
import { ApiError } from '../../api/client'
import Alert from '../../components/Alert'
import FieldError from '../../components/FieldError'
import Modal from '../../components/Modal'
import { messageForError } from '../../utils/errors'
import { dangerButtonClass, fieldClass, secondaryButtonClass } from '../../utils/styles'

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
        <div className="nx-modal__header">
          <div>
            <p className="nx-eyebrow">Suggestion review</p>
            <h2 className="nx-modal__title" id="reject-subject-title">
              Reject subject suggestion
            </h2>
            <p className="nx-modal__description">
              Explain why this suggestion is being rejected. The student will be notified.
            </p>
          </div>
        </div>

        <div className="nx-modal__body space-y-5">
          {error && (
            <Alert variant="error">
              {error}
            </Alert>
          )}

          <div className="nx-panel nx-panel__body">
            <p className="nx-stat__label">Suggestion</p>
            <p className="mt-1 font-semibold text-fg">
              {subject?.name || 'Unnamed subject'}
            </p>
          </div>

          <div className="nx-field">
            <label className="nx-label" htmlFor="reject-reason">
              Rejection reason
            </label>
            <textarea
              aria-describedby={fieldError ? 'reject-reason-error' : 'reject-reason-hint'}
              aria-invalid={Boolean(fieldError)}
              className={fieldClass(Boolean(fieldError))}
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
            <div className="flex items-start justify-between gap-3">
              <FieldError id="reject-reason-error" message={fieldError} />
              <p className="nx-hint shrink-0" id="reject-reason-hint">
                {reason.length}/300
              </p>
            </div>
          </div>
        </div>

        <div className="nx-modal__footer sm:flex-row">
          <button
            className={secondaryButtonClass}
            disabled={saving}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className={`${dangerButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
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

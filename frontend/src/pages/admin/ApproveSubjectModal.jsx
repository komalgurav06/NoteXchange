import { useState } from 'react'
import { approveSubject } from '../../api/admin'
import { ApiError } from '../../api/client'
import Alert from '../../components/Alert'
import FieldError from '../../components/FieldError'
import Modal from '../../components/Modal'
import { messageForError } from '../../utils/errors'
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../../utils/styles'

export default function ApproveSubjectModal({ subject, onClose, onSaved }) {
  const [name, setName] = useState(subject?.name ?? '')
  const [code, setCode] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    const normalizedCode = code.trim().toUpperCase()
    const nextErrors = {}

    if (!normalizedCode) {
      nextErrors.code = ['Enter the final subject code.']
    } else if (!/^[A-Z0-9-]+$/.test(normalizedCode)) {
      nextErrors.code = ['Use only letters, numbers and hyphens.']
    } else if (normalizedCode.length > 30) {
      nextErrors.code = ['Code must be 30 characters or fewer.']
    }

    if (name.trim() && name.trim().length < 3) {
      nextErrors.name = ['Name must be at least 3 characters.']
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setError('Please fix the highlighted fields.')
      return
    }

    setSaving(true)
    setError('')
    setFieldErrors({})

    const body = { code: normalizedCode }

    if (name.trim()) {
      body.name = name.trim()
    }

    try {
      await approveSubject(subject.id, body)
      onSaved('Subject suggestion approved.')
    } catch (approveError) {
      if (approveError instanceof ApiError) {
        if (approveError.status === 422) {
          setFieldErrors(approveError.errors ?? {})
          setError('Please fix the highlighted fields and try again.')
        } else if (approveError.status === 409) {
          setError(approveError.message)
        } else if (approveError.status === 404) {
          setError('This suggestion no longer exists.')
        } else if (approveError.status === 429) {
          setError('Too many requests. Please wait a moment and try again.')
        } else {
          setError(messageForError(approveError, 'The subject could not be approved.'))
        }
      } else {
        setError('Something went wrong. Please try again.')
      }
      setSaving(false)
    }
  }

  return (
    <Modal labelledBy="approve-subject-title" onClose={onClose} open>
      <form noValidate onSubmit={handleSubmit}>
        <div className="nx-modal__header">
          <div>
            <p className="nx-eyebrow">Suggestion review</p>
            <h2 className="nx-modal__title" id="approve-subject-title">
              Approve subject suggestion
            </h2>
            <p className="nx-modal__description">
              Give this subject its final code. The student who suggested it will be
              notified.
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
            <p className="nx-stat__label">Suggested name</p>
            <p className="mt-1 font-semibold text-fg">
              {subject?.name || 'Unnamed subject'}
            </p>
          </div>

          <div className="nx-form-grid">
            <div className="nx-field">
              <label className="nx-label" htmlFor="approve-code">
                Final subject code
              </label>
              <input
                aria-describedby={fieldErrors.code ? 'approve-code-error' : 'approve-code-hint'}
                aria-invalid={Boolean(fieldErrors.code)}
                className={fieldClass(Boolean(fieldErrors.code))}
                data-autofocus
                id="approve-code"
                maxLength={30}
                onChange={(event) => {
                  setCode(event.target.value.toUpperCase())
                  setFieldErrors((previous) => {
                    const next = { ...previous }
                    delete next.code
                    return next
                  })
                  setError('')
                }}
                placeholder="e.g. CS301"
                type="text"
                value={code}
              />
              <FieldError id="approve-code-error" message={fieldErrors.code?.[0]} />
              {!fieldErrors.code && (
                <p className="nx-hint" id="approve-code-hint">
                  Required. Letters, numbers and hyphens only.
                </p>
              )}
            </div>

            <div className="nx-field">
              <label className="nx-label" htmlFor="approve-name">
                Subject name (optional correction)
              </label>
              <input
                aria-describedby={fieldErrors.name ? 'approve-name-error' : undefined}
                aria-invalid={Boolean(fieldErrors.name)}
                className={fieldClass(Boolean(fieldErrors.name))}
                id="approve-name"
                maxLength={100}
                onChange={(event) => {
                  setName(event.target.value)
                  setFieldErrors((previous) => {
                    const next = { ...previous }
                    delete next.name
                    return next
                  })
                  setError('')
                }}
                type="text"
                value={name}
              />
              <FieldError id="approve-name-error" message={fieldErrors.name?.[0]} />
              <p className="nx-hint">
                Leave unchanged unless the suggested name needs correcting.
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
          <button className={primaryButtonClass} disabled={saving} type="submit">
            {saving ? 'Approving...' : 'Approve subject'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

import { useState } from 'react'
import { ApiError } from '../../api/client'
import { createSubject, updateSubject } from '../../api/admin'
import Alert from '../../components/Alert'
import FieldError from '../../components/FieldError'
import Modal from '../../components/Modal'
import { messageForError } from '../../utils/errors'
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../../utils/styles'

export default function SubjectFormModal({
  mode = 'create',
  subject = null,
  departments = [],
  defaultDepartmentId = '',
  defaultSemesterId = '',
  onClose,
  onSaved,
}) {
  const editing = mode === 'edit'
  const [form, setForm] = useState(() => ({
    department_id: editing ? subject?.department_id ?? '' : defaultDepartmentId,
    semester_id: editing ? subject?.semester_id ?? '' : defaultSemesterId,
    code: subject?.code ?? '',
    name: subject?.name ?? '',
    description: subject?.description ?? '',
    is_active: subject?.is_active ?? true,
  }))
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const selectedDepartment = departments.find(
    (department) => department.id === form.department_id,
  )
  const semesters = selectedDepartment?.semesters ?? []

  function handleChange(event) {
    const { name, value, type, checked } = event.target

    setForm((previous) => {
      if (name === 'department_id') {
        return {
          ...previous,
          department_id: value,
          semester_id: '',
        }
      }

      return {
        ...previous,
        [name]: type === 'checkbox' ? checked : value,
      }
    })

    setError('')
    setFieldErrors((previous) => {
      if (!previous[name]) {
        return previous
      }

      const next = { ...previous }
      delete next[name]

      return next
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const nextErrors = {}
    const normalizedCode = form.code.trim().toUpperCase()

    if (!editing) {
      if (!form.department_id) {
        nextErrors.department_id = ['Select a department.']
      }

      if (!form.semester_id) {
        nextErrors.semester_id = ['Select a semester.']
      }

      if (!normalizedCode) {
        nextErrors.code = ['Enter a subject code.']
      } else if (!/^[A-Z0-9-]+$/.test(normalizedCode)) {
        nextErrors.code = ['Use only letters, numbers and hyphens.']
      } else if (normalizedCode.length > 30) {
        nextErrors.code = ['Code must be 30 characters or fewer.']
      }
    }

    if (form.name.trim().length < 1) {
      nextErrors.name = ['Enter a subject name.']
    } else if (form.name.trim().length > 255) {
      nextErrors.name = ['Name must be 255 characters or fewer.']
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setError('Please fix the highlighted fields.')
      return
    }

    setSaving(true)
    setError('')
    setFieldErrors({})

    try {
      if (editing) {
        await updateSubject(subject.id, {
          name: form.name.trim(),
          description: form.description.trim(),
          is_active: form.is_active,
        })
        onSaved('Subject updated.')
      } else {
        await createSubject({
          department_id: form.department_id,
          semester_id: form.semester_id,
          code: normalizedCode,
          name: form.name.trim(),
          description: form.description.trim(),
        })
        onSaved('Subject created.')
      }
    } catch (saveError) {
      if (saveError instanceof ApiError) {
        if (saveError.status === 422) {
          setFieldErrors(saveError.errors ?? {})
          setError('Please fix the highlighted fields and try again.')
        } else if (saveError.status === 409) {
          setError(saveError.message)
        } else if (saveError.status === 429) {
          setError('Too many requests. Please wait a moment and try again.')
        } else {
          setError(messageForError(saveError, 'The subject could not be saved.'))
        }
      } else {
        setError('Something went wrong. Please try again.')
      }
      setSaving(false)
    }
  }

  const titleId = editing ? 'edit-subject-title' : 'create-subject-title'

  return (
    <Modal labelledBy={titleId} onClose={onClose} open>
      <form noValidate onSubmit={handleSubmit}>
        <div className="nx-modal__header">
          <div>
            <p className="nx-eyebrow">
              {editing ? 'Catalog update' : 'New catalog entry'}
            </p>
            <h2 className="nx-modal__title" id={titleId}>
              {editing ? 'Edit subject' : 'Create subject'}
            </h2>
            <p className="nx-modal__description">
              {editing
                ? 'Update the display name, description or availability of this subject.'
                : 'Add a subject directly to a department and semester.'}
            </p>
          </div>
        </div>

        <div className="nx-modal__body max-h-[65vh] overflow-y-auto">
          {error && (
            <Alert className="mb-5" variant="error">
              {error}
            </Alert>
          )}

          <div className="nx-form-grid">
            {editing ? (
              <>
                <div className="nx-field">
                  <p className="nx-label">Subject code</p>
                  <p className="rounded-xl border border-line bg-surface-subtle px-3.5 py-2.5 text-sm font-semibold text-fg">
                    {subject?.code || 'Not set'}
                  </p>
                  <p className="nx-hint">Codes cannot be changed after creation.</p>
                </div>
                <div className="nx-field">
                  <p className="nx-label">Placement</p>
                  <p className="rounded-xl border border-line bg-surface-subtle px-3.5 py-2.5 text-sm text-fg">
                    Fixed to the original department and semester.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="nx-field">
                  <label className="nx-label" htmlFor="subject-department">
                    Department
                  </label>
                  <select
                    aria-describedby={
                      fieldErrors.department_id ? 'subject-department-error' : undefined
                    }
                    aria-invalid={Boolean(fieldErrors.department_id)}
                    className={fieldClass(Boolean(fieldErrors.department_id))}
                    id="subject-department"
                    name="department_id"
                    onChange={handleChange}
                    value={form.department_id}
                  >
                    <option value="">Select department</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name} ({department.code})
                      </option>
                    ))}
                  </select>
                  <FieldError
                    id="subject-department-error"
                    message={fieldErrors.department_id?.[0]}
                  />
                </div>

                <div className="nx-field">
                  <label className="nx-label" htmlFor="subject-semester">
                    Semester
                  </label>
                  <select
                    aria-describedby={
                      fieldErrors.semester_id ? 'subject-semester-error' : undefined
                    }
                    aria-invalid={Boolean(fieldErrors.semester_id)}
                    className={fieldClass(Boolean(fieldErrors.semester_id))}
                    disabled={!form.department_id}
                    id="subject-semester"
                    name="semester_id"
                    onChange={handleChange}
                    value={form.semester_id}
                  >
                    <option value="">
                      {form.department_id ? 'Select semester' : 'Select department first'}
                    </option>
                    {semesters.map((semester) => (
                      <option key={semester.id} value={semester.id}>
                        {semester.label || `Semester ${semester.number}`}
                      </option>
                    ))}
                  </select>
                  <FieldError
                    id="subject-semester-error"
                    message={fieldErrors.semester_id?.[0]}
                  />
                </div>

                <div className="nx-field nx-field--full">
                  <label className="nx-label" htmlFor="subject-code">
                    Subject code
                  </label>
                  <input
                    aria-describedby="subject-code-hint"
                    aria-invalid={Boolean(fieldErrors.code)}
                    className={fieldClass(Boolean(fieldErrors.code))}
                    id="subject-code"
                    maxLength={30}
                    name="code"
                    onChange={handleChange}
                    placeholder="e.g. CS301"
                    type="text"
                    value={form.code}
                  />
                  <FieldError id="subject-code-error" message={fieldErrors.code?.[0]} />
                  {!fieldErrors.code && (
                    <p className="nx-hint" id="subject-code-hint">
                      Letters, numbers and hyphens only.
                    </p>
                  )}
                </div>
              </>
            )}

            <div className="nx-field nx-field--full">
              <label className="nx-label" htmlFor="subject-name">
                Subject name
              </label>
              <input
                aria-describedby={fieldErrors.name ? 'subject-name-error' : undefined}
                aria-invalid={Boolean(fieldErrors.name)}
                className={fieldClass(Boolean(fieldErrors.name))}
                id="subject-name"
                maxLength={255}
                name="name"
                onChange={handleChange}
                type="text"
                value={form.name}
              />
              <FieldError id="subject-name-error" message={fieldErrors.name?.[0]} />
            </div>

            <div className="nx-field nx-field--full">
              <label className="nx-label" htmlFor="subject-description">
                Description (optional)
              </label>
              <textarea
                aria-describedby={
                  fieldErrors.description ? 'subject-description-error' : undefined
                }
                aria-invalid={Boolean(fieldErrors.description)}
                className={fieldClass(Boolean(fieldErrors.description))}
                id="subject-description"
                maxLength={1000}
                name="description"
                onChange={handleChange}
                rows={3}
                value={form.description}
              />
              <FieldError
                id="subject-description-error"
                message={fieldErrors.description?.[0]}
              />
            </div>

            {editing && (
              <label className="nx-field--full flex items-center gap-3 rounded-xl border border-line bg-surface-subtle px-4 py-3">
                <input
                  checked={form.is_active}
                  className="h-4 w-4 rounded border-line-strong accent-brand-600 focus:ring-brand-500"
                  name="is_active"
                  onChange={handleChange}
                  type="checkbox"
                />
                <span>
                  <span className="block text-sm font-semibold text-fg">
                    Active subject
                  </span>
                  <span className="block text-xs text-fg-muted">
                    Inactive subjects are not available to students when uploading.
                  </span>
                </span>
              </label>
            )}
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
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Create subject'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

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
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 className="text-lg font-bold text-slate-950" id={titleId}>
            {editing ? 'Edit subject' : 'Create subject'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {editing
              ? 'Update the display name, description or availability of this subject.'
              : 'Add a subject directly to a department and semester.'}
          </p>
        </div>

        <div className="max-h-[65vh] overflow-y-auto px-5 py-5 sm:px-6">
          {error && (
            <Alert className="mb-5" variant="error">
              {error}
            </Alert>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            {editing ? (
              <>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Subject code</p>
                  <p className="mt-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-700">
                    {subject?.code || 'Not set'}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Codes cannot be changed after creation.
                  </p>
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">Placement</p>
                  <p className="mt-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-700">
                    Fixed to the original department and semester.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label
                    className="block text-sm font-semibold text-slate-800"
                    htmlFor="subject-department"
                  >
                    Department
                  </label>
                  <select
                    aria-describedby={
                      fieldErrors.department_id ? 'subject-department-error' : undefined
                    }
                    aria-invalid={Boolean(fieldErrors.department_id)}
                    className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.department_id))}`}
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

                <div>
                  <label
                    className="block text-sm font-semibold text-slate-800"
                    htmlFor="subject-semester"
                  >
                    Semester
                  </label>
                  <select
                    aria-describedby={
                      fieldErrors.semester_id ? 'subject-semester-error' : undefined
                    }
                    aria-invalid={Boolean(fieldErrors.semester_id)}
                    className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.semester_id))}`}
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

                <div className="sm:col-span-2">
                  <label
                    className="block text-sm font-semibold text-slate-800"
                    htmlFor="subject-code"
                  >
                    Subject code
                  </label>
                  <input
                    aria-describedby="subject-code-hint"
                    aria-invalid={Boolean(fieldErrors.code)}
                    className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.code))}`}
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
                    <p className="mt-1.5 text-xs text-slate-500" id="subject-code-hint">
                      Letters, numbers and hyphens only.
                    </p>
                  )}
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="subject-name"
              >
                Subject name
              </label>
              <input
                aria-describedby={fieldErrors.name ? 'subject-name-error' : undefined}
                aria-invalid={Boolean(fieldErrors.name)}
                className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.name))}`}
                id="subject-name"
                maxLength={255}
                name="name"
                onChange={handleChange}
                type="text"
                value={form.name}
              />
              <FieldError id="subject-name-error" message={fieldErrors.name?.[0]} />
            </div>

            <div className="sm:col-span-2">
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="subject-description"
              >
                Description (optional)
              </label>
              <textarea
                aria-describedby={
                  fieldErrors.description ? 'subject-description-error' : undefined
                }
                aria-invalid={Boolean(fieldErrors.description)}
                className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.description))}`}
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
              <div className="sm:col-span-2">
                <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                  <input
                    checked={form.is_active}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                    name="is_active"
                    onChange={handleChange}
                    type="checkbox"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">
                      Active subject
                    </span>
                    <span className="block text-xs text-slate-500">
                      Inactive subjects are not available to students when uploading.
                    </span>
                  </span>
                </label>
              </div>
            )}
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
          <button className={primaryButtonClass} disabled={saving} type="submit">
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Create subject'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

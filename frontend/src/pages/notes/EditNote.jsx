import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { fetchNote, updateNote } from '../../api/notes'
import { useAuth } from '../../auth/useAuth'
import Alert from '../../components/Alert'
import FieldError from '../../components/FieldError'
import TagInput from '../../components/TagInput'
import { messageForError } from '../../utils/errors'
import {
  MATERIAL_TYPES,
  isNoteOwner,
  isValidAcademicYear,
  noteStatusLabel,
} from '../../utils/notes'
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../../utils/styles'

export default function EditNote() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [note, setNote] = useState(null)
  const [form, setForm] = useState(null)
  const [tags, setTags] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')
    setNotFound(false)
    setNote(null)
    setForm(null)

    fetchNote(id)
      .then((response) => {
        if (!active) {
          return
        }

        const loadedNote = response?.data ?? null
        setNote(loadedNote)

        if (loadedNote) {
          setForm({
            title: loadedNote.title ?? '',
            description: loadedNote.description ?? '',
            material_type: loadedNote.material_type ?? '',
            academic_year: loadedNote.academic_year ?? '',
            professor_name: loadedNote.professor_name ?? '',
          })
          setTags(Array.isArray(loadedNote.tags) ? loadedNote.tags : [])
        }
      })
      .catch((loadError) => {
        if (!active) {
          return
        }

        if (loadError instanceof ApiError && loadError.status === 404) {
          setNotFound(true)
        } else {
          setError(messageForError(loadError, 'The note could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [id])

  function handleChange(event) {
    const { name, value } = event.target

    setForm((previous) => ({ ...previous, [name]: value }))
    setSubmitError('')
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

    if (form.title.trim().length < 3) {
      nextErrors.title = ['Title must be at least 3 characters.']
    }

    if (!form.material_type) {
      nextErrors.material_type = ['Select a material type.']
    }

    if (!isValidAcademicYear(form.academic_year)) {
      nextErrors.academic_year = ['Use an academic year such as 2025-26.']
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setSubmitError('Please fix the highlighted fields before saving.')
      return
    }

    setSaving(true)
    setSubmitError('')
    setFieldErrors({})

    try {
      await updateNote(note.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        material_type: form.material_type,
        academic_year: form.academic_year.trim(),
        professor_name: form.professor_name.trim(),
        tags,
      })

      navigate(`/notes/${note.id}`, {
        replace: true,
        state: { notice: 'Your note was updated.' },
      })
    } catch (saveError) {
      if (saveError instanceof ApiError) {
        if (saveError.status === 422) {
          setFieldErrors(saveError.errors ?? {})
          setSubmitError('Please fix the highlighted fields and try again.')
        } else if (saveError.status === 403) {
          setSubmitError('You can only edit notes that you uploaded.')
        } else {
          setSubmitError(messageForError(saveError, 'The note could not be saved.'))
        }
      } else {
        setSubmitError('Something went wrong. Please try again.')
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm" role="status">
        <span className="text-sm font-medium text-slate-600">Loading note...</span>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-950">Note not found</h1>
        <Link className={`${primaryButtonClass} mt-6`} to="/my-notes">
          Back to my notes
        </Link>
      </div>
    )
  }

  if (error || !note || !form) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center" role="alert">
        <p className="text-sm font-medium text-rose-800">
          {error || 'The note could not be loaded.'}
        </p>
        <Link className={`${secondaryButtonClass} mt-4`} to="/my-notes">
          Back to my notes
        </Link>
      </div>
    )
  }

  if (!isNoteOwner(note, user)) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 px-6 py-16 text-center">
        <h1 className="text-2xl font-bold text-amber-950">You can't edit this note</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-amber-900">
          Only the person who uploaded this note can edit its details.
        </p>
        <Link className={`${primaryButtonClass} mt-6`} to={`/notes/${note.id}`}>
          View note
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        className="text-sm font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        to={`/notes/${note.id}`}
      >
        Back to note
      </Link>

      <div className="mt-4">
        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
          Edit upload
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Edit note details
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {note.subject?.name || 'Unknown subject'} · {note.academic_year || 'Year not set'}
        </p>
      </div>

      {note.status !== 'published' && (
        <Alert className="mt-5" variant="warning">
          This note is currently {noteStatusLabel(note.status).toLowerCase()} and is only
          visible to you and administrators.
        </Alert>
      )}

      <form
        className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8"
        noValidate
        onSubmit={handleSubmit}
      >
        {submitError && (
          <Alert className="mb-6" variant="error">
            {submitError}
          </Alert>
        )}

        <div className="grid gap-5">
          <div>
            <label className="block text-sm font-semibold text-slate-800" htmlFor="title">
              Title
            </label>
            <input
              aria-describedby={fieldErrors.title ? 'title-error' : undefined}
              aria-invalid={Boolean(fieldErrors.title)}
              className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.title))}`}
              id="title"
              maxLength={150}
              name="title"
              onChange={handleChange}
              type="text"
              value={form.title}
            />
            <FieldError id="title-error" message={fieldErrors.title?.[0]} />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="material_type"
              >
                Material type
              </label>
              <select
                aria-describedby={
                  fieldErrors.material_type ? 'material-error' : undefined
                }
                aria-invalid={Boolean(fieldErrors.material_type)}
                className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.material_type))}`}
                id="material_type"
                name="material_type"
                onChange={handleChange}
                value={form.material_type}
              >
                <option value="">Select type</option>
                {MATERIAL_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <FieldError id="material-error" message={fieldErrors.material_type?.[0]} />
            </div>

            <div>
              <label
                className="block text-sm font-semibold text-slate-800"
                htmlFor="academic_year"
              >
                Academic year
              </label>
              <input
                aria-describedby={
                  fieldErrors.academic_year ? 'academic-year-error' : 'academic-year-hint'
                }
                aria-invalid={Boolean(fieldErrors.academic_year)}
                className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.academic_year))}`}
                id="academic_year"
                maxLength={7}
                name="academic_year"
                onChange={handleChange}
                placeholder="2025-26"
                type="text"
                value={form.academic_year}
              />
              {fieldErrors.academic_year ? (
                <FieldError
                  id="academic-year-error"
                  message={fieldErrors.academic_year?.[0]}
                />
              ) : (
                <p className="mt-1.5 text-xs text-slate-500" id="academic-year-hint">
                  Format YYYY-YY, for example 2025-26.
                </p>
              )}
            </div>
          </div>

          <TagInput
            disabled={saving}
            error={fieldErrors.tags?.[0] || fieldErrors['tags.0']?.[0]}
            onChange={setTags}
            tags={tags}
          />

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="professor_name"
            >
              Professor name (optional)
            </label>
            <input
              aria-describedby={
                fieldErrors.professor_name ? 'professor-error' : undefined
              }
              aria-invalid={Boolean(fieldErrors.professor_name)}
              className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.professor_name))}`}
              id="professor_name"
              maxLength={100}
              name="professor_name"
              onChange={handleChange}
              type="text"
              value={form.professor_name}
            />
            <FieldError id="professor-error" message={fieldErrors.professor_name?.[0]} />
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="description"
            >
              Description (optional)
            </label>
            <textarea
              aria-describedby={
                fieldErrors.description ? 'description-error' : 'description-hint'
              }
              aria-invalid={Boolean(fieldErrors.description)}
              className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.description))}`}
              id="description"
              maxLength={1000}
              name="description"
              onChange={handleChange}
              rows={4}
              value={form.description}
            />
            <div className="mt-1.5 flex items-start justify-between gap-3">
              <FieldError id="description-error" message={fieldErrors.description?.[0]} />
              <p className="shrink-0 text-xs text-slate-500" id="description-hint">
                {form.description.length}/1000
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <p className="font-semibold text-slate-800">File and subject</p>
            <p className="mt-1 text-slate-600">
              The PDF file, department, semester and subject cannot be changed after
              upload. Upload a new note if you need a different file.
            </p>
          </div>
        </div>

        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Link className={secondaryButtonClass} to={`/notes/${note.id}`}>
            Cancel
          </Link>
          <button className={primaryButtonClass} disabled={saving} type="submit">
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  )
}

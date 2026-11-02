import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { fetchDepartments } from '../../api/departments'
import { createNote } from '../../api/notes'
import { fetchSubjects, suggestSubject } from '../../api/subjects'
import Alert from '../../components/Alert'
import FieldError from '../../components/FieldError'
import TagInput from '../../components/TagInput'
import { messageForError } from '../../utils/errors'
import {
  MATERIAL_TYPES,
  defaultAcademicYear,
  formatFileSize,
  isValidAcademicYear,
} from '../../utils/notes'
import {
  fieldClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../utils/styles'

const MAX_FILE_SIZE = 15 * 1024 * 1024

const emptyForm = () => ({
  department_id: '',
  semester_id: '',
  subject_id: '',
  title: '',
  material_type: '',
  academic_year: defaultAcademicYear(),
  professor_name: '',
  description: '',
})

export default function UploadNote() {
  const [departments, setDepartments] = useState([])
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [departmentsError, setDepartmentsError] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [tags, setTags] = useState([])
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [subjects, setSubjects] = useState([])
  const [subjectsLoading, setSubjectsLoading] = useState(false)
  const [subjectsError, setSubjectsError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [duplicateNote, setDuplicateNote] = useState(null)
  const [notice, setNotice] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [suggestionOpen, setSuggestionOpen] = useState(false)
  const [suggestionName, setSuggestionName] = useState('')
  const [suggestionError, setSuggestionError] = useState('')
  const [suggestionMessage, setSuggestionMessage] = useState('')
  const [suggestionKind, setSuggestionKind] = useState('info')
  const [suggestionSending, setSuggestionSending] = useState(false)

  const fileInputRef = useRef(null)

  const loadDepartments = useCallback(async () => {
    setDepartmentsLoading(true)
    setDepartmentsError('')

    try {
      const response = await fetchDepartments()
      setDepartments(response?.departments ?? [])
    } catch (loadError) {
      setDepartmentsError(messageForError(loadError, 'Departments could not be loaded.'))
    } finally {
      setDepartmentsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDepartments()
  }, [loadDepartments])

  useEffect(() => {
    if (!form.department_id || !form.semester_id) {
      setSubjects([])
      setSubjectsError('')
      setSubjectsLoading(false)
      return
    }

    let active = true

    setSubjectsLoading(true)
    setSubjectsError('')

    fetchSubjects({
      department_id: form.department_id,
      semester_id: form.semester_id,
    })
      .then((response) => {
        if (active) {
          setSubjects(response?.data ?? [])
        }
      })
      .catch((loadError) => {
        if (active) {
          setSubjects([])
          setSubjectsError(messageForError(loadError, 'Subjects could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setSubjectsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [form.department_id, form.semester_id])

  const selectedDepartment = departments.find(
    (department) => department.id === form.department_id,
  )
  const semesters = selectedDepartment?.semesters ?? []

  function clearFieldError(field) {
    setFieldErrors((previous) => {
      if (!previous[field]) {
        return previous
      }

      const next = { ...previous }
      delete next[field]

      return next
    })
  }

  function handleChange(event) {
    const { name, value } = event.target

    setForm((previous) => {
      if (name === 'department_id') {
        return {
          ...previous,
          department_id: value,
          semester_id: '',
          subject_id: '',
        }
      }

      if (name === 'semester_id') {
        return { ...previous, semester_id: value, subject_id: '' }
      }

      return { ...previous, [name]: value }
    })

    setSubmitError('')
    setDuplicateNote(null)
    setNotice(null)
    clearFieldError(name)

    if (name === 'department_id' || name === 'semester_id') {
      clearFieldError('semester_id')
      clearFieldError('subject_id')
      setSuggestionOpen(false)
      setSuggestionName('')
      setSuggestionError('')
      setSuggestionMessage('')
    }
  }

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0] ?? null

    setFileError('')
    clearFieldError('file')
    setDuplicateNote(null)
    setNotice(null)

    if (!selectedFile) {
      setFile(null)
      return
    }

    const isPdf =
      selectedFile.name.toLowerCase().endsWith('.pdf') &&
      ['application/pdf', 'application/x-pdf', ''].includes(selectedFile.type)

    if (!isPdf) {
      setFile(null)
      setFileError('Please choose a PDF file.')
      event.target.value = ''
      return
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setFile(null)
      setFileError('The PDF must be 15 MB or smaller.')
      event.target.value = ''
      return
    }

    setFile(selectedFile)
  }

  function resetForm() {
    setForm(emptyForm())
    setTags([])
    setFile(null)
    setFileError('')
    setFieldErrors({})
    setSubmitError('')
    setDuplicateNote(null)
    setSuggestionOpen(false)
    setSuggestionName('')
    setSuggestionError('')
    setSuggestionMessage('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const nextErrors = {}

    if (!form.department_id) {
      nextErrors.department_id = ['Select a department.']
    }

    if (!form.semester_id) {
      nextErrors.semester_id = ['Select a semester.']
    }

    if (!form.subject_id) {
      nextErrors.subject_id = ['Select a subject.']
    }

    if (form.title.trim().length < 3) {
      nextErrors.title = ['Title must be at least 3 characters.']
    }

    if (!form.material_type) {
      nextErrors.material_type = ['Select a material type.']
    }

    if (!isValidAcademicYear(form.academic_year)) {
      nextErrors.academic_year = [
        'Use an academic year such as 2025-26.',
      ]
    }

    if (!file) {
      nextErrors.file = ['Choose a PDF file to upload.']
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setSubmitError('Please fix the highlighted fields before uploading.')
      return
    }

    setSubmitting(true)
    setSubmitError('')
    setFieldErrors({})
    setDuplicateNote(null)
    setNotice(null)

    const formData = new FormData()
    formData.append('department_id', form.department_id)
    formData.append('semester_id', form.semester_id)
    formData.append('subject_id', form.subject_id)
    formData.append('title', form.title.trim())
    formData.append('material_type', form.material_type)
    formData.append('academic_year', form.academic_year.trim())
    formData.append('professor_name', form.professor_name.trim())
    formData.append('description', form.description.trim())

    tags.forEach((tag) => {
      formData.append('tags[]', tag)
    })

    formData.append('file', file)

    try {
      const response = await createNote(formData)
      const uploaded = response?.data ?? null

      if (uploaded) {
        setNotice({
          kind: uploaded.is_copy ? 'copy' : 'original',
          note: uploaded,
          originalTitle: uploaded.original?.title ?? null,
        })
      }

      resetForm()
    } catch (uploadError) {
      setDuplicateNote(null)

      if (uploadError instanceof ApiError) {
        if (uploadError.status === 422) {
          setFieldErrors(uploadError.errors ?? {})
          setSubmitError('Please fix the highlighted fields and try again.')
        } else if (uploadError.status === 409 && uploadError.data?.note) {
          setDuplicateNote(uploadError.data.note)
        } else if (uploadError.status === 429) {
          setSubmitError('Too many uploads. Please try again later.')
        } else {
          setSubmitError(messageForError(uploadError, 'The upload could not be completed.'))
        }
      } else {
        setSubmitError('Something went wrong. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function reloadSubjects() {
    const response = await fetchSubjects({
      department_id: form.department_id,
      semester_id: form.semester_id,
    })
    const list = response?.data ?? []
    setSubjects(list)

    return list
  }

  async function handleSuggest(event) {
    event.preventDefault()

    if (!form.department_id || !form.semester_id) {
      setSuggestionError('Select a department and semester first.')
      return
    }

    const name = suggestionName.trim()

    if (name.length < 3 || name.length > 100) {
      setSuggestionError('Subject name must be between 3 and 100 characters.')
      return
    }

    setSuggestionSending(true)
    setSuggestionError('')
    setSuggestionMessage('')

    try {
      await suggestSubject({
        department_id: form.department_id,
        semester_id: form.semester_id,
        name,
      })
      setSuggestionName('')
      setSuggestionKind('success')
      setSuggestionMessage(
        'Thanks! The admin will review your suggestion. Once approved it will appear in the subject list.',
      )
    } catch (suggestError) {
      if (suggestError instanceof ApiError) {
        if (suggestError.status === 422) {
          setSuggestionError(
            suggestError.fieldError('name') || 'Please enter a valid subject name.',
          )
        } else if (suggestError.status === 409 && suggestError.data?.subject?.id) {
          const existing = suggestError.data.subject

          try {
            const list = await reloadSubjects()
            const found = list.some((subject) => subject.id === existing.id)

            setSubjects(
              found
                ? list
                : [
                    ...list,
                    {
                      id: existing.id,
                      name: existing.name,
                      code: '',
                    },
                  ],
            )
            setForm((previous) => ({ ...previous, subject_id: existing.id }))
            setSuggestionKind('info')
            setSuggestionMessage('This subject already exists.')
            setSuggestionOpen(false)
          } catch {
            setSuggestionKind('warning')
            setSuggestionMessage(
              'This subject already exists. Refresh the subject list and select it.',
            )
          }
        } else if (suggestError.status === 409) {
          setSuggestionKind('info')
          setSuggestionMessage(suggestError.message)
        } else if (suggestError.status === 429) {
          setSuggestionKind('warning')
          setSuggestionMessage(
            "You have reached today's suggestion limit, please try again tomorrow.",
          )
        } else {
          setSuggestionKind('error')
          setSuggestionMessage(
            messageForError(suggestError, 'The suggestion could not be sent.'),
          )
        }
      } else {
        setSuggestionKind('error')
        setSuggestionMessage('Something went wrong. Please try again.')
      }
    } finally {
      setSuggestionSending(false)
    }
  }

  const canSuggest = Boolean(form.department_id && form.semester_id)
  const subjectsEmpty =
    Boolean(form.department_id && form.semester_id) &&
    !subjectsLoading &&
    !subjectsError &&
    subjects.length === 0

  return (
    <div className="mx-auto max-w-4xl">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
          Share notes
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Upload a PDF
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          Choose the exact department, semester and subject so classmates can find your
          notes.
        </p>
      </div>

      {notice && (
        <Alert className="mt-5" variant="success">
          {notice.kind === 'copy' ? (
            <>
              Uploaded as another copy of{' '}
              <strong>{notice.originalTitle || 'the original file'}</strong>.{' '}
            </>
          ) : (
            <>Your note was uploaded successfully. </>
          )}
          <Link
            className="font-semibold underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            to={`/notes/${notice.note.id}`}
          >
            View your note
          </Link>
        </Alert>
      )}

      {duplicateNote && (
        <Alert className="mt-5" variant="warning">
          You have already uploaded this file.{' '}
          <Link
            className="font-semibold underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            to={`/notes/${duplicateNote.id}`}
          >
            View your existing note: {duplicateNote.title}
          </Link>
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

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="department_id"
            >
              Department
            </label>
            <select
              aria-describedby={fieldErrors.department_id ? 'department-error' : undefined}
              aria-invalid={Boolean(fieldErrors.department_id)}
              className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.department_id))}`}
              disabled={departmentsLoading}
              id="department_id"
              name="department_id"
              onChange={handleChange}
              value={form.department_id}
            >
              <option value="">
                {departmentsLoading ? 'Loading departments...' : 'Select department'}
              </option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name} ({department.code})
                </option>
              ))}
            </select>
            <FieldError
              id="department-error"
              message={fieldErrors.department_id?.[0] || departmentsError}
            />
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="semester_id"
            >
              Semester
            </label>
            <select
              aria-describedby={fieldErrors.semester_id ? 'semester-error' : undefined}
              aria-invalid={Boolean(fieldErrors.semester_id)}
              className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.semester_id))}`}
              disabled={!form.department_id || semesters.length === 0}
              id="semester_id"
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
            <FieldError id="semester-error" message={fieldErrors.semester_id?.[0]} />
          </div>

          <div className="sm:col-span-2">
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="subject_id"
            >
              Subject
            </label>
            <select
              aria-describedby={fieldErrors.subject_id ? 'subject-error' : 'subject-hint'}
              aria-invalid={Boolean(fieldErrors.subject_id)}
              className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.subject_id))}`}
              disabled={!form.department_id || !form.semester_id || subjectsLoading}
              id="subject_id"
              name="subject_id"
              onChange={handleChange}
              value={form.subject_id}
            >
              <option value="">
                {subjectsLoading
                  ? 'Loading subjects...'
                  : form.department_id && form.semester_id
                    ? 'Select subject'
                    : 'Select department and semester first'}
              </option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code ? `${subject.name} (${subject.code})` : subject.name}
                </option>
              ))}
            </select>
            <FieldError id="subject-error" message={fieldErrors.subject_id?.[0]} />

            {subjectsError && (
              <p className="mt-1.5 text-sm font-medium text-rose-600" role="alert">
                {subjectsError}
              </p>
            )}

            {subjectsEmpty && (
              <p className="mt-1.5 text-sm text-amber-700" id="subject-hint">
                No subjects are available for this semester yet.
              </p>
            )}

            <div className="mt-2 text-sm">
              <button
                className="font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 disabled:cursor-not-allowed disabled:text-slate-400"
                disabled={!canSuggest}
                onClick={() => {
                  setSuggestionOpen((value) => !value)
                  setSuggestionError('')
                  setSuggestionMessage('')
                }}
                type="button"
              >
                Subject missing? Suggest it
              </button>
              {!canSuggest && (
                <span className="ml-2 text-xs text-slate-500">
                  Select a department and semester first.
                </span>
              )}
            </div>

            {suggestionOpen && (
              <div className="mt-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
                <label
                  className="block text-sm font-semibold text-slate-900"
                  htmlFor="suggestion-name"
                >
                  Suggested subject name
                </label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    aria-describedby={suggestionError ? 'suggestion-error' : undefined}
                    aria-invalid={Boolean(suggestionError)}
                    className={fieldClass(Boolean(suggestionError))}
                    disabled={suggestionSending}
                    id="suggestion-name"
                    maxLength={100}
                    onChange={(event) => {
                      setSuggestionName(event.target.value)
                      setSuggestionError('')
                      setSuggestionMessage('')
                    }}
                    placeholder="e.g. Business Statistics"
                    type="text"
                    value={suggestionName}
                  />
                  <button
                    className={`${primaryButtonClass} shrink-0`}
                    disabled={suggestionSending}
                    onClick={handleSuggest}
                    type="button"
                  >
                    {suggestionSending ? 'Sending...' : 'Send suggestion'}
                  </button>
                </div>
                {suggestionError && (
                  <p
                    className="mt-1.5 text-sm font-medium text-rose-600"
                    id="suggestion-error"
                    role="alert"
                  >
                    {suggestionError}
                  </p>
                )}
                {suggestionMessage && (
                  <Alert className="mt-3" variant={suggestionKind}>
                    {suggestionMessage}
                  </Alert>
                )}
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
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
              placeholder="e.g. Unit 3 important questions"
              type="text"
              value={form.title}
            />
            <FieldError id="title-error" message={fieldErrors.title?.[0]} />
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="material_type"
            >
              Material type
            </label>
            <select
              aria-describedby={fieldErrors.material_type ? 'material-error' : undefined}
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

          <div className="sm:col-span-2">
            <TagInput
              disabled={submitting}
              error={fieldErrors.tags?.[0] || fieldErrors['tags.0']?.[0]}
              onChange={(nextTags) => {
                setTags(nextTags)
                setNotice(null)
                setDuplicateNote(null)
              }}
              tags={tags}
            />
          </div>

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
              placeholder="e.g. Prof. Sharma"
              type="text"
              value={form.professor_name}
            />
            <FieldError id="professor-error" message={fieldErrors.professor_name?.[0]} />
          </div>

          <div className="sm:col-span-2">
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
              placeholder="What does this material cover?"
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

          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-slate-800" htmlFor="file">
              PDF file (max 15 MB)
            </label>
            <input
              accept="application/pdf,.pdf"
              aria-describedby={fileError || fieldErrors.file ? 'file-error' : 'file-hint'}
              aria-invalid={Boolean(fileError || fieldErrors.file)}
              className={`mt-1.5 block w-full cursor-pointer rounded-xl border bg-white text-sm text-slate-600 shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 file:mr-3 file:border-0 file:bg-indigo-50 file:px-3 file:py-2.5 file:text-sm file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100 ${
                fileError || fieldErrors.file ? 'border-rose-400' : 'border-slate-300'
              }`}
              id="file"
              name="file"
              onChange={handleFileChange}
              ref={fileInputRef}
              type="file"
            />
            {(fileError || fieldErrors.file) && (
              <FieldError
                id="file-error"
                message={fileError || fieldErrors.file?.[0]}
              />
            )}

            {file ? (
              <p className="mt-2 text-xs text-slate-600">
                Selected: <span className="font-semibold">{file.name}</span> ·{' '}
                {formatFileSize(file.size)}
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-500" id="file-hint">
                Only PDF files up to 15 MB are accepted.
              </p>
            )}
          </div>
        </div>

        <div className="mt-7 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Link
            className="text-sm font-semibold text-slate-600 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            to="/notes"
          >
            Back to notes
          </Link>
          <button className={primaryButtonClass} disabled={submitting} type="submit">
            {submitting && (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
              />
            )}
            {submitting ? 'Uploading...' : 'Upload note'}
          </button>
        </div>
      </form>

      <div className="mt-6">
        <Link className={secondaryButtonClass} to="/my-notes">
          View my notes
        </Link>
      </div>
    </div>
  )
}

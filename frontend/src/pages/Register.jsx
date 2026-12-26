import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { fetchDepartments } from '../api/departments'
import { registerStudent } from '../api/auth'
import AuthBrandPanel from '../components/AuthBrandPanel'
import BackgroundPattern from '../components/BackgroundPattern'
import Logo from '../components/Logo'
import { PageContainer } from '../components/ui'
import PublicHeader from '../layouts/PublicHeader'
import { fieldClass } from '../utils/styles'

const EMPTY_FORM = {
  name: '',
  email: '',
  enrollment_number: '',
  department_id: '',
  semester_id: '',
  password: '',
  password_confirmation: '',
}

const MAX_FILE_SIZE = 3 * 1024 * 1024
const ALLOWED_TYPES = ['image/jpeg', 'image/png']

function FieldError({ id, message }) {
  if (!message) {
    return null
  }

  return (
    <p className="mt-1.5 text-sm font-medium text-danger" id={id}>
      {message}
    </p>
  )
}

function formatFileSize(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function Register() {
  const [form, setForm] = useState(EMPTY_FORM)
  const [departments, setDepartments] = useState([])
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [departmentsError, setDepartmentsError] = useState('')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [fileError, setFileError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [showPasswords, setShowPasswords] = useState(false)

  const fileInputRef = useRef(null)

  const loadDepartments = useCallback(async () => {
    setDepartmentsLoading(true)
    setDepartmentsError('')

    try {
      const response = await fetchDepartments()
      setDepartments(response?.departments ?? [])
    } catch (error) {
      setDepartmentsError(
        error instanceof ApiError
          ? error.message
          : 'Departments could not be loaded. Please try again.',
      )
    } finally {
      setDepartmentsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDepartments()
  }, [loadDepartments])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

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
        return { ...previous, department_id: value, semester_id: '' }
      }

      return { ...previous, [name]: value }
    })

    setSubmitError('')
    clearFieldError(name)

    if (name === 'department_id') {
      clearFieldError('semester_id')
    }
  }

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0] ?? null

    setFileError('')
    clearFieldError('id_card')

    if (!selectedFile) {
      setFile(null)
      setPreviewUrl('')
      return
    }

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      setFile(null)
      setPreviewUrl('')
      setFileError('Please choose a JPG or PNG image.')
      event.target.value = ''
      return
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setFile(null)
      setPreviewUrl('')
      setFileError('The ID card image must be 3 MB or smaller.')
      event.target.value = ''
      return
    }

    setFile(selectedFile)
    setPreviewUrl(URL.createObjectURL(selectedFile))
  }

  function resetForm() {
    setForm(EMPTY_FORM)
    setFile(null)
    setPreviewUrl('')
    setFileError('')
    setFieldErrors({})
    setSubmitError('')

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const nextFieldErrors = {}

    if (!file) {
      nextFieldErrors.id_card = ['Please upload your college ID card.']
    }

    if (form.password.length < 10) {
      nextFieldErrors.password = ['Password must be at least 10 characters.']
    }

    if (form.password !== form.password_confirmation) {
      nextFieldErrors.password_confirmation = ['Passwords do not match.']
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setSubmitError('Please fix the highlighted fields before submitting.')
      return
    }

    setSubmitting(true)
    setSubmitError('')
    setFieldErrors({})

    const formData = new FormData()
    formData.append('name', form.name)
    formData.append('email', form.email)
    formData.append('enrollment_number', form.enrollment_number)
    formData.append('department_id', form.department_id)
    formData.append('semester_id', form.semester_id)
    formData.append('password', form.password)
    formData.append('password_confirmation', form.password_confirmation)
    formData.append('id_card', file)

    try {
      await registerStudent(formData)
      resetForm()
      setSuccess(true)
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 422) {
          setFieldErrors(error.errors ?? {})
          setSubmitError('Please fix the highlighted fields and try again.')
        } else if (error.status === 429) {
          setSubmitError(
            'Too many registration attempts. Please wait a few minutes and try again.',
          )
        } else if (error.status === 0) {
          setSubmitError(
            'Unable to reach the server. Check your connection and try again.',
          )
        } else {
          setSubmitError(
            error.message || 'Registration could not be completed. Please try again.',
          )
        }
      } else {
        setSubmitError('Something went wrong. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface-page">
      <PublicHeader />

      <main className="relative isolate">
        <BackgroundPattern variant="app" />

        <PageContainer className="relative z-10 py-10 lg:py-14">
          {success ? (
            <div className="w-full nx-card nx-entrance p-8 text-center sm:p-10">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-card bg-success-soft text-success ring-1 ring-success/20">
                <svg
                  aria-hidden="true"
                  className="h-7 w-7"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="m5 12 4 4L19 6" />
                </svg>
              </span>
              <h1 className="nx-title mt-6 text-fg">
                Registration submitted
              </h1>
              <p className="mt-3 text-sm leading-6 text-fg-secondary">
                Your account is awaiting admin approval. You will be able to log in once a
                super admin verifies your college ID card.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link className="nx-btn nx-btn-primary px-5 py-3" to="/login">
                  Go to login
                </Link>
                <Link className="nx-btn nx-btn-secondary px-5 py-3" to="/">
                  Back to home
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid w-full overflow-hidden rounded-hero border border-line bg-surface-card shadow-panel lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <section className="p-6 sm:p-8 lg:p-10">
                <Logo className="mb-8 lg:hidden" size={36} variant="horizontal" />

                <p className="nx-eyebrow">Student registration</p>
                <h1 className="nx-title mt-2 text-fg">Join NoteXchange</h1>
                <p className="mt-3 text-sm leading-6 text-fg-secondary sm:text-base">
                  Register with your college details. Your account stays pending until a
                  super admin verifies your ID card.
                </p>

                <form className="mt-8 nx-card p-5 sm:p-8" noValidate onSubmit={handleSubmit}>
                  {submitError && (
                    <div
                      className="nx-alert nx-alert--error mb-6"
                      role="alert"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-semibold text-fg" htmlFor="name">
                        Full name
                      </label>
                      <input
                        aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                        aria-invalid={Boolean(fieldErrors.name)}
                        autoComplete="name"
                        className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.name))}`}
                        id="name"
                        name="name"
                        onChange={handleChange}
                        placeholder="Your full name"
                        type="text"
                        value={form.name}
                      />
                      <FieldError id="name-error" message={fieldErrors.name?.[0]} />
                    </div>

                    <div>
                      <label
                        className="block text-sm font-semibold text-fg"
                        htmlFor="email"
                      >
                        Email address
                      </label>
                      <input
                        aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                        aria-invalid={Boolean(fieldErrors.email)}
                        autoComplete="email"
                        className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.email))}`}
                        id="email"
                        name="email"
                        onChange={handleChange}
                        placeholder="you@example.com"
                        type="email"
                        value={form.email}
                      />
                      <FieldError id="email-error" message={fieldErrors.email?.[0]} />
                    </div>

                    <div>
                      <label
                        className="block text-sm font-semibold text-fg"
                        htmlFor="enrollment_number"
                      >
                        Enrollment number
                      </label>
                      <input
                        aria-describedby={
                          fieldErrors.enrollment_number ? 'enrollment-number-error' : undefined
                        }
                        aria-invalid={Boolean(fieldErrors.enrollment_number)}
                        autoComplete="off"
                        className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.enrollment_number))}`}
                        id="enrollment_number"
                        name="enrollment_number"
                        onChange={handleChange}
                        placeholder="e.g. BCA2024001"
                        type="text"
                        value={form.enrollment_number}
                      />
                      <FieldError
                        id="enrollment-number-error"
                        message={fieldErrors.enrollment_number?.[0]}
                      />
                    </div>

                    <div>
                      <label
                        className="block text-sm font-semibold text-fg"
                        htmlFor="department_id"
                      >
                        Department
                      </label>
                      <select
                        aria-describedby={
                          fieldErrors.department_id ? 'department-error' : undefined
                        }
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
                      <FieldError id="department-error" message={fieldErrors.department_id?.[0]} />
                    </div>

                    <div>
                      <label
                        className="block text-sm font-semibold text-fg"
                        htmlFor="semester_id"
                      >
                        Semester
                      </label>
                      <select
                        aria-describedby={
                          fieldErrors.semester_id ? 'semester-error' : undefined
                        }
                        aria-invalid={Boolean(fieldErrors.semester_id)}
                        className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.semester_id))}`}
                        disabled={!form.department_id || semesters.length === 0}
                        id="semester_id"
                        name="semester_id"
                        onChange={handleChange}
                        value={form.semester_id}
                      >
                        <option value="">
                          {form.department_id ? 'Select semester' : 'Select a department first'}
                        </option>
                        {semesters.map((semester) => (
                          <option key={semester.id} value={semester.id}>
                            {semester.label || `Semester ${semester.number}`}
                          </option>
                        ))}
                      </select>
                      <FieldError id="semester-error" message={fieldErrors.semester_id?.[0]} />
                    </div>

                    <div>
                      <label
                        className="block text-sm font-semibold text-fg"
                        htmlFor="password"
                      >
                        Password
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          aria-describedby={
                            fieldErrors.password ? 'password-error' : 'password-hint'
                          }
                          aria-invalid={Boolean(fieldErrors.password)}
                          autoComplete="new-password"
                          className={`${fieldClass(Boolean(fieldErrors.password))} pr-20`}
                          id="password"
                          minLength={10}
                          name="password"
                          onChange={handleChange}
                          placeholder="At least 10 characters"
                          type={showPasswords ? 'text' : 'password'}
                          value={form.password}
                        />
                        <button
                          aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                          className="absolute inset-y-0 right-1 my-auto h-8 rounded-lg px-2 text-xs font-semibold text-fg-muted transition hover:bg-surface-subtle hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                          onClick={() => setShowPasswords((value) => !value)}
                          type="button"
                        >
                          {showPasswords ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      {fieldErrors.password ? (
                        <FieldError id="password-error" message={fieldErrors.password[0]} />
                      ) : (
                        <p className="mt-1.5 text-xs text-fg-muted" id="password-hint">
                          Minimum 10 characters. Never use your Gmail password.
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        className="block text-sm font-semibold text-fg"
                        htmlFor="password_confirmation"
                      >
                        Confirm password
                      </label>
                      <input
                        aria-describedby={
                          fieldErrors.password_confirmation
                            ? 'password-confirmation-error'
                            : undefined
                        }
                        aria-invalid={Boolean(fieldErrors.password_confirmation)}
                        autoComplete="new-password"
                        className={`mt-1.5 ${fieldClass(
                          Boolean(fieldErrors.password_confirmation),
                        )}`}
                        id="password_confirmation"
                        name="password_confirmation"
                        onChange={handleChange}
                        placeholder="Re-enter your password"
                        type={showPasswords ? 'text' : 'password'}
                        value={form.password_confirmation}
                      />
                      <FieldError
                        id="password-confirmation-error"
                        message={fieldErrors.password_confirmation?.[0]}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        className="block text-sm font-semibold text-fg"
                        htmlFor="id_card"
                      >
                        College ID card (JPG or PNG, max 3 MB)
                      </label>
                      <input
                        accept="image/jpeg,image/png"
                        aria-describedby={
                          fileError || fieldErrors.id_card ? 'id-card-error' : 'id-card-note'
                        }
                        aria-invalid={Boolean(fileError || fieldErrors.id_card)}
                        className={`nx-input mt-1.5 block w-full cursor-pointer file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100 ${
                          fileError || fieldErrors.id_card ? 'border-danger' : ''
                        }`}
                        id="id_card"
                        name="id_card"
                        onChange={handleFileChange}
                        ref={fileInputRef}
                        type="file"
                      />
                      {(fileError || fieldErrors.id_card) && (
                        <FieldError
                          id="id-card-error"
                          message={fileError || fieldErrors.id_card?.[0]}
                        />
                      )}

                      {previewUrl && (
                        <div className="mt-3 rounded-card border border-line bg-surface-subtle p-3">
                          <img
                            alt="Selected college ID card preview"
                            className="mx-auto max-h-56 w-full rounded-card object-contain"
                            src={previewUrl}
                          />
                          {file && (
                            <p className="mt-2 text-center text-xs text-fg-muted">
                              {file.name} · {formatFileSize(file.size)}
                            </p>
                          )}
                        </div>
                      )}

                      <p className="mt-2 flex items-start gap-2 text-xs leading-5 text-fg-muted" id="id-card-note">
                        <svg
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0"
                          fill="none"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.8"
                          viewBox="0 0 24 24"
                        >
                          <rect height="11" rx="2" width="18" x="3" y="11" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                        Your ID card is stored privately and can only be seen by the super
                        admin for verification.
                      </p>
                    </div>
                  </div>

                  {departmentsError && (
                    <div
                      className="nx-alert nx-alert--warning mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                      role="alert"
                    >
                      <span>{departmentsError}</span>
                      <button
                        className="nx-btn nx-btn-secondary self-start px-3 py-1.5 text-xs sm:self-auto"
                        onClick={loadDepartments}
                        type="button"
                      >
                        Try again
                      </button>
                    </div>
                  )}

                  {!departmentsLoading && !departmentsError && departments.length === 0 && (
                    <div
                      className="nx-alert nx-alert--warning mt-5"
                      role="alert"
                    >
                      No departments are available right now. Please try again later.
                    </div>
                  )}

                  <div className="mt-7 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs leading-5 text-fg-muted">
                      By registering you agree to use NoteXchange only for college study
                      material.
                    </p>
                    <button
                      className="nx-btn nx-btn-primary w-full px-5 py-3 sm:w-auto"
                      disabled={submitting}
                      type="submit"
                    >
                      {submitting && (
                        <span
                          aria-hidden="true"
                          className="h-4 w-4 animate-spin rounded-full border-2 border-on-brand/40 border-t-on-brand"
                        />
                      )}
                      {submitting ? 'Submitting registration...' : 'Submit registration'}
                    </button>
                  </div>
                </form>

                <p className="mt-6 text-center text-sm text-fg-secondary">
                  Already have an account?{' '}
                  <Link
                    className="font-semibold text-brand-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    to="/login"
                  >
                    Log in
                  </Link>
                </p>
              </section>

              <AuthBrandPanel
                description="Add your college details and a clear photo of your ID card. A super admin reviews every registration before the account becomes active."
                title="Your notes library starts with verification."
              />
            </div>
          )}
        </PageContainer>
      </main>
    </div>
  )
}

import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import { ApiError } from '../api/client'
import PublicHeader from '../layouts/PublicHeader'

const inputBaseClass =
  'w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-950 shadow-sm transition placeholder:text-slate-400 focus:outline-none focus:ring-2'

function fieldClass(hasError) {
  return `${inputBaseClass} ${
    hasError
      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
  }`
}

export default function Login() {
  const { login, authNotice } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [errorMessage, setErrorMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleEmailChange(event) {
    setEmail(event.target.value)
    setErrorMessage('')
    setFieldErrors((previous) => {
      if (!previous.email) {
        return previous
      }

      const next = { ...previous }
      delete next.email

      return next
    })
  }

  function handlePasswordChange(event) {
    setPassword(event.target.value)
    setErrorMessage('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setErrorMessage('')
    setFieldErrors({})

    try {
      const user = await login(email, password)
      setPassword('')

      const requestedPath =
        typeof location.state?.from === 'string' && location.state.from.startsWith('/')
          ? location.state.from
          : ''

      navigate(requestedPath || landingPathFor(user), { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 422) {
          const emailError = error.fieldError('email')

          if (emailError) {
            setFieldErrors({ email: [emailError] })
          } else {
            setErrorMessage(error.message)
          }
        } else if (error.status === 429) {
          setErrorMessage(
            error.retryAfter
              ? `Too many login attempts. Please try again in ${error.retryAfter} seconds.`
              : 'Too many login attempts. Please wait a minute and try again.',
          )
        } else if (error.status === 0) {
          setErrorMessage(
            'Unable to reach the server. Check your connection and try again.',
          )
        } else {
          setErrorMessage(
            error.message || 'Login could not be completed. Please try again.',
          )
        }
      } else {
        setErrorMessage('Something went wrong. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />

      <main className="mx-auto flex max-w-6xl justify-center px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 md:grid-cols-[0.95fr_1.05fr]">
          <div className="relative hidden overflow-hidden bg-slate-950 p-8 text-white md:block lg:p-10">
            <div
              aria-hidden="true"
              className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-500/30 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl"
            />
            <div className="relative flex h-full flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-indigo-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Approved students only
                </span>
                <h1 className="mt-8 text-3xl font-bold tracking-tight lg:text-4xl">
                  Welcome back to your notes library.
                </h1>
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  Log in with the account you registered using your college ID. Accounts
                  become active only after admin approval.
                </p>
              </div>

              <ul className="mt-10 space-y-4 text-sm text-slate-300">
                <li className="flex items-start gap-3">
                  <svg
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                  Verified, college-only accounts
                </li>
                <li className="flex items-start gap-3">
                  <svg
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                  Private ID card verification
                </li>
                <li className="flex items-start gap-3">
                  <svg
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                  Notes shared by your classmates
                </li>
              </ul>
            </div>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              Log in
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
              Continue to NoteXchange
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Enter the email and password you used during registration.
            </p>

            <form className="mt-7" noValidate onSubmit={handleSubmit}>
              {authNotice && (
                <div
                  className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800"
                  role="alert"
                >
                  {authNotice}
                </div>
              )}

              {errorMessage && (
                <div
                  className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                  role="alert"
                >
                  {errorMessage}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-800" htmlFor="email">
                  Email address
                </label>
                <input
                  aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                  aria-invalid={Boolean(fieldErrors.email)}
                  autoComplete="email"
                  className={`mt-1.5 ${fieldClass(Boolean(fieldErrors.email))}`}
                  id="email"
                  name="email"
                  onChange={handleEmailChange}
                  placeholder="you@example.com"
                  type="email"
                  value={email}
                />
                {fieldErrors.email && (
                  <p
                    className="mt-1.5 text-sm font-medium text-rose-600"
                    id="login-email-error"
                    role="alert"
                  >
                    {fieldErrors.email[0]}
                  </p>
                )}
              </div>

              <div className="mt-5">
                <label
                  className="block text-sm font-semibold text-slate-800"
                  htmlFor="password"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    autoComplete="current-password"
                    className={`${fieldClass(false)} pr-20`}
                    id="password"
                    name="password"
                    onChange={handlePasswordChange}
                    placeholder="Your password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                  />
                  <button
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-1 my-auto h-8 rounded-lg px-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                    onClick={() => setShowPassword((value) => !value)}
                    type="button"
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-indigo-400"
                disabled={submitting}
                type="submit"
              >
                {submitting && (
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                  />
                )}
                {submitting ? 'Logging in...' : 'Log in'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-600">
              New here?{' '}
              <Link
                className="font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                to="/register"
              >
                Register with your college ID
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}

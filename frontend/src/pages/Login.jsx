import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import { ApiError } from '../api/client'
import AuthBrandPanel from '../components/AuthBrandPanel'
import BackgroundPattern from '../components/BackgroundPattern'
import Logo from '../components/Logo'
import { PageContainer } from '../components/ui'
import PublicHeader from '../layouts/PublicHeader'
import { fieldClass } from '../utils/styles'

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
    <div className="min-h-screen bg-surface-page">
      <PublicHeader />

      <main className="relative isolate">
        <BackgroundPattern variant="app" />

        <PageContainer className="relative z-10 py-10 lg:py-16">
          <div className="grid w-full overflow-hidden rounded-hero border border-line bg-surface-card shadow-panel lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <AuthBrandPanel />

            <section className="p-6 sm:p-8 lg:p-10">
              <Logo className="mb-8 lg:hidden" size={36} variant="horizontal" />

              <p className="nx-eyebrow">Log in</p>
              <h1 className="nx-title mt-2 text-fg">
                Continue to NoteXchange
              </h1>
              <p className="mt-3 text-sm leading-6 text-fg-secondary">
                Enter the email and password you used during registration.
              </p>

              <form className="mt-7" noValidate onSubmit={handleSubmit}>
                {authNotice && (
                  <div
                    className="nx-alert nx-alert--warning mb-5"
                    role="alert"
                  >
                    {authNotice}
                  </div>
                )}

                {errorMessage && (
                  <div
                    className="nx-alert nx-alert--error mb-5"
                    role="alert"
                  >
                    {errorMessage}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-semibold text-fg" htmlFor="email">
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
                      className="mt-1.5 text-sm font-medium text-danger"
                      id="login-email-error"
                      role="alert"
                    >
                      {fieldErrors.email[0]}
                    </p>
                  )}
                </div>

                <div className="mt-5">
                  <label
                    className="block text-sm font-semibold text-fg"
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
                      className="absolute inset-y-0 right-1 my-auto h-8 rounded-lg px-2 text-xs font-semibold text-fg-muted transition hover:bg-surface-subtle hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      onClick={() => setShowPassword((value) => !value)}
                      type="button"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <button
                  className="nx-btn nx-btn-primary mt-7 w-full px-5 py-3"
                  disabled={submitting}
                  type="submit"
                >
                  {submitting && (
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin rounded-full border-2 border-on-brand/40 border-t-on-brand"
                    />
                  )}
                  {submitting ? 'Logging in...' : 'Log in'}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-fg-secondary">
                New here?{' '}
                <Link
                  className="font-semibold text-brand-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  to="/register"
                >
                  Register with your college ID
                </Link>
              </p>
            </section>
          </div>
        </PageContainer>
      </main>
    </div>
  )
}

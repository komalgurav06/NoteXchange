import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import PublicHeader from '../layouts/PublicHeader'
import { departmentLabel, semesterLabel } from '../utils/format'

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    await logout()
    navigate('/login', { replace: true })
  }

  const initial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'N'

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <section className="relative overflow-hidden rounded-3xl bg-slate-950 p-6 text-white shadow-xl sm:p-8 lg:p-10">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-indigo-500/30 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-sky-400/20 blur-3xl"
          />

          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/10 text-2xl font-bold ring-1 ring-white/15">
                {initial}
              </span>
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-indigo-200">
                  Approved student
                </p>
                <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
                  Welcome, {user?.name}
                </h1>
                <p className="mt-2 text-sm text-slate-300">{user?.email}</p>
              </div>
            </div>

            <button
              className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={loggingOut}
              onClick={handleLogout}
              type="button"
            >
              {loggingOut ? 'Logging out...' : 'Log out'}
            </button>
          </div>

          <div className="relative mt-8 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Department
              </p>
              <p className="mt-1.5 text-sm font-semibold text-white">
                {departmentLabel(user?.department)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Semester
              </p>
              <p className="mt-1.5 text-sm font-semibold text-white">
                {semesterLabel(user?.semester)}
              </p>
            </div>
          </div>
        </section>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <svg
                aria-hidden="true"
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
                <path d="M9 7h7" />
              </svg>
            </span>
            <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-950">
              Notes are coming soon
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
              Your account is verified. The notes feed, uploads and subject filters are
              being built next, so check back soon for exam-ready material.
            </p>
            <div className="mt-6 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/60 p-4">
              <p className="text-sm font-semibold text-indigo-900">
                What you will be able to do
              </p>
              <ul className="mt-3 grid gap-2 text-sm text-indigo-900/80 sm:grid-cols-2">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                  Find notes by subject
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                  Download revision material
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                  Share your own notes
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                  Request exam essentials
                </li>
              </ul>
            </div>
          </section>

          <aside className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-950">Your account</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="font-medium text-slate-500">Status</dt>
                <dd className="mt-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Approved
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Department</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {departmentLabel(user?.department)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Semester</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {semesterLabel(user?.semester)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border-t border-slate-100 pt-4">
              {user?.role === 'super_admin' ? (
                <Link
                  className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                  to="/admin/registrations"
                >
                  Open admin panel
                </Link>
              ) : (
                <Link
                  className="inline-flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                  to="/"
                >
                  Back to home
                </Link>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  )
}

import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import NotificationBell from '../components/notifications/NotificationBell'
import ThemeToggle from '../components/ThemeToggle'

const studentLinks = [
  { to: '/notes', label: 'Notes', end: true },
  { to: '/notes/new', label: 'Upload' },
  { to: '/my-notes', label: 'My notes' },
  { to: '/requests', label: 'Requests', end: true },
  { to: '/notifications', label: 'Notifications', end: true },
]

const adminLinks = [
  { to: '/admin/registrations', label: 'Registrations' },
  { to: '/admin/subjects', label: 'Subjects' },
  { to: '/notes', label: 'Notes', end: true },
  { to: '/requests', label: 'Requests', end: true },
  { to: '/notifications', label: 'Notifications', end: true },
]

function navClass({ isActive }) {
  return `rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
    isActive
      ? 'bg-indigo-50 text-indigo-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
  }`
}

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const links = user?.role === 'super_admin' ? adminLinks : studentLinks

  async function handleLogout() {
    setLoggingOut(true)
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            className="flex items-center gap-2 rounded-lg text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            to={landingPathFor(user)}
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
                <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20" />
                <path d="M9 7h7" />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight">NoteXchange</span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto"
          >
            {links.map((link) => (
              <NavLink
                className={navClass}
                end={link.end}
                key={link.to}
                to={link.to}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
            <span className="hidden max-w-36 truncate text-sm font-semibold text-slate-700 sm:block">
              {user?.name}
            </span>
            <button
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={loggingOut}
              onClick={handleLogout}
              type="button"
            >
              {loggingOut ? 'Logging out...' : 'Logout'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Outlet />
      </main>
    </div>
  )
}

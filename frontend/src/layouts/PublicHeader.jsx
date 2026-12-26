import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Logo from '../components/Logo'
import MobileNav from '../components/MobileNav'
import NotificationBell from '../components/notifications/NotificationBell'
import ThemeToggle from '../components/ThemeToggle'
import { PageContainer, UserMenu } from '../components/ui'
import { userMenuLinks } from '../layouts/navigation'

export default function PublicHeader() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [navOpen, setNavOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const menuButtonRef = useRef(null)

  const closeNav = useCallback(() => setNavOpen(false), [])

  async function handleLogout() {
    setLoggingOut(true)
    await logout()
    navigate('/login', { replace: true })
  }

  const mobileLinks = user
    ? userMenuLinks
    : [
        { to: '/login', label: 'Log in', end: true },
        { to: '/register', label: 'Register', end: true },
      ]

  return (
    <>
      <header className="nx-header">
        <PageContainer className="nx-header__inner">
          <Link
            aria-label="NoteXchange home"
            className="flex min-w-0 items-center rounded-md"
            to="/"
          >
            <Logo size={36} variant="horizontal" />
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-2 lg:flex"
          >
            <ThemeToggle />
            {user ? (
              <>
                <NotificationBell />
                <div className="hidden lg:block">
                  <UserMenu
                    items={userMenuLinks}
                    loggingOut={loggingOut}
                    name={user.name}
                    onLogout={handleLogout}
                  />
                </div>
              </>
            ) : (
              <>
                <Link className="nx-btn nx-btn-ghost" to="/login">
                  Log in
                </Link>
                <Link className="nx-btn nx-btn-primary" to="/register">
                  Register
                </Link>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle />
            <button
              aria-controls="public-mobile-nav"
              aria-expanded={navOpen}
              aria-haspopup="dialog"
              aria-label="Open navigation"
              className="nx-btn nx-btn-icon"
              onClick={() => setNavOpen(true)}
              ref={menuButtonRef}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </PageContainer>
      </header>

      <MobileNav
        footer={
          <>
            {!user && <ThemeToggle />}
            {user && (
              <button
                className="nx-btn nx-btn-secondary w-full justify-start"
                disabled={loggingOut}
                onClick={async () => {
                  closeNav()
                  await handleLogout()
                }}
                type="button"
              >
                {loggingOut ? 'Logging out...' : 'Logout'}
              </button>
            )}
          </>
        }
        id="public-mobile-nav"
        label="Main navigation"
        links={mobileLinks}
        onClose={closeNav}
        open={navOpen}
        triggerRef={menuButtonRef}
      />
    </>
  )
}

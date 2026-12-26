import { useCallback, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import BackgroundPattern from '../components/BackgroundPattern'
import Footer from '../components/Footer'
import Logo from '../components/Logo'
import MobileNav from '../components/MobileNav'
import NotificationBell from '../components/notifications/NotificationBell'
import ThemeToggle from '../components/ThemeToggle'
import { PageContainer, UserMenu } from '../components/ui'
import { adminLinks, navClass, studentLinks, userMenuLinks } from './navigation'

export default function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const links = user?.role === 'super_admin' ? adminLinks : studentLinks

  const mobileLinks = [
    ...links,
    ...userMenuLinks.filter(
      (item) => !links.some((link) => link.to === item.to),
    ),
  ]

  const closeNav = useCallback(() => setNavOpen(false), [])

  async function handleLogout() {
    setLoggingOut(true)
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-surface-page">
      <BackgroundPattern variant="app" />

      <header className="nx-header">
        <PageContainer className="nx-header__inner">
          <Link
            aria-label="NoteXchange home"
            className="flex min-w-0 items-center rounded-md"
            to={landingPathFor(user)}
          >
            <Logo size={36} variant="horizontal" />
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden flex-1 items-center justify-center gap-1 lg:flex"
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
            <div className="hidden lg:block">
              <UserMenu
                items={userMenuLinks}
                loggingOut={loggingOut}
                name={user?.name}
                onLogout={handleLogout}
              />
            </div>
            <button
              aria-controls="app-mobile-nav"
              aria-expanded={navOpen}
              aria-haspopup="dialog"
              aria-label="Open navigation"
              className="nx-btn nx-btn-icon lg:hidden"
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

      <main className="relative z-10 flex-1 py-8 lg:py-10">
        <PageContainer>
          <Outlet />
        </PageContainer>
      </main>

      <Footer className="relative z-10" />

      <MobileNav
        footer={
          <>
            <p className="text-xs text-fg-muted">Signed in as {user?.name}</p>
            <ThemeToggle />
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
          </>
        }
        id="app-mobile-nav"
        label="Main navigation"
        links={mobileLinks}
        onClose={closeNav}
        open={navOpen}
        triggerRef={menuButtonRef}
      />
    </div>
  )
}

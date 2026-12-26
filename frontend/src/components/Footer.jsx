import { Link } from 'react-router-dom'
import Logo from './Logo'
import { PageContainer } from './ui'

const QUICK_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Notes library', to: '/notes' },
  { label: 'Requests board', to: '/requests' },
  { label: 'Leaderboard', to: '/leaderboard' },
]

const ACCOUNT_LINKS = [
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'My progress', to: '/my-progress' },
  { label: 'Log in', to: '/login' },
  { label: 'Register', to: '/register' },
]

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer({ variant = 'full', className = '' }) {
  if (variant === 'slim') {
    return (
      <footer className={`border-t border-line bg-surface-card ${className}`.trim()}>
        <PageContainer className="flex flex-col gap-3 py-6 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Logo size={32} variant="mark" />
            <span className="font-semibold text-fg">NoteXchange</span>
          </div>
          <p>Vimal Tormal Poddar BCA &amp; Commerce College · © {CURRENT_YEAR}</p>
        </PageContainer>
      </footer>
    )
  }

  return (
    <footer className={`border-t border-line bg-surface-card ${className}`.trim()}>
      <PageContainer className="py-10 lg:py-12">
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr_1fr] lg:gap-12">
          <div className="min-w-0">
            <Logo size={32} variant="horizontal" />
            <p className="mt-4 max-w-sm text-sm leading-6 text-fg-secondary">
              A college-only notes library where verified students share, discover and
              improve exam-ready study material together.
            </p>
            <p className="mt-4 text-sm font-medium text-fg-muted">
              Vimal Tormal Poddar BCA &amp; Commerce College
            </p>
          </div>

          <nav aria-label="Quick links">
            <h2 className="text-xs font-bold uppercase tracking-wider text-fg-muted">
              Explore
            </h2>
            <ul className="mt-4 flex flex-col gap-2.5">
              {QUICK_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    className="text-sm font-medium text-fg-secondary transition-colors duration-150 hover:text-brand-700 focus-visible:text-brand-700"
                    to={link.to}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Account links">
            <h2 className="text-xs font-bold uppercase tracking-wider text-fg-muted">
              Account
            </h2>
            <ul className="mt-4 flex flex-col gap-2.5">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    className="text-sm font-medium text-fg-secondary transition-colors duration-150 hover:text-brand-700 focus-visible:text-brand-700"
                    to={link.to}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-6 text-xs text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {CURRENT_YEAR} NoteXchange</p>
          <p>Built for Vimal Tormal Poddar BCA &amp; Commerce College.</p>
        </div>
      </PageContainer>
    </footer>
  )
}

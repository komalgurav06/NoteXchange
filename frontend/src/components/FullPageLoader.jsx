import BackgroundPattern from './BackgroundPattern'
import Logo from './Logo'

export default function FullPageLoader({ label = 'Loading NoteXchange...' }) {
  return (
    <div className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-surface-page px-4">
      <BackgroundPattern variant="app" />
      <div className="relative z-10 flex items-center gap-3 rounded-2xl border border-line bg-surface-card px-5 py-4 shadow-soft">
        <Logo size="sm" variant="mark" />
        <span
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600"
        />
        <span className="text-sm font-medium text-fg-secondary" role="status">
          {label}
        </span>
      </div>
    </div>
  )
}

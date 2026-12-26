import BackgroundPattern from './BackgroundPattern'
import Logo from './Logo'

const BENEFITS = [
  'Verified, college-only accounts',
  'Private ID card verification',
  'Notes shared by your classmates',
]

export default function AuthBrandPanel({
  title = 'Welcome back to your notes library.',
  description = 'Log in with the account you registered using your college ID. Accounts become active only after admin approval.',
}) {
  return (
    <aside className="nx-auth-panel relative isolate hidden overflow-hidden p-8 lg:flex lg:flex-col lg:justify-between lg:p-10">
      <BackgroundPattern variant="hero" />

      <div className="relative z-10 flex h-full flex-col justify-between gap-10">
        <div>
          <Logo size={56} tone="dark" variant="horizontal" />

          <span className="mt-10 inline-flex items-center gap-2 rounded-full border border-on-dark/20 bg-on-dark/10 px-3 py-1.5 text-xs font-semibold text-on-dark/80 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Approved students only
          </span>

          <h1 className="nx-title mt-8 max-w-lg text-on-dark">{title}</h1>
          <p className="mt-4 max-w-md text-sm leading-7 text-on-dark/80">
            {description}
          </p>
        </div>

        <ul className="space-y-4 text-sm text-on-dark/90">
          {BENEFITS.map((benefit) => (
            <li className="flex items-start gap-3" key={benefit}>
              <svg
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0 text-success"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="m5 12 4 4L19 6" />
              </svg>
              {benefit}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}

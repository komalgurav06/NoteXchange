import { Link } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import PublicHeader from '../layouts/PublicHeader'

const STEPS = [
  {
    title: 'Register with your college ID',
    description:
      'Add your details and upload a clear JPG or PNG photo of your college ID card.',
    icon: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M19 8v6" />
        <path d="M22 11h-6" />
      </>
    ),
  },
  {
    title: 'Admin verifies your account',
    description:
      'A super admin reviews your registration. Your ID card stays private and only the admin can see it.',
    icon: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  },
  {
    title: 'Share and find notes',
    description:
      'Once approved, browse exam-ready notes and help your classmates with your own material.',
    icon: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
        <path d="M9 7h7" />
      </>
    ),
  },
]

function StepIcon({ children }) {
  return (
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
      {children}
    </svg>
  )
}

export default function Home() {
  const { user } = useAuth()

  const primaryPath = user ? landingPathFor(user) : '/register'
  const primaryLabel = user
    ? user.role === 'super_admin'
      ? 'Open admin panel'
      : 'Go to dashboard'
    : 'Register with college ID'

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />

      <main>
        <section className="relative isolate overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -top-40 left-1/2 -z-10 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-indigo-100/80 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -right-24 top-24 -z-10 h-72 w-72 rounded-full bg-sky-100/70 blur-3xl"
          />

          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8 lg:py-24">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                For Vimal Tormal Poddar BCA &amp; Commerce College students
              </span>

              <h1 className="mt-6 max-w-2xl text-4xl font-black tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
                Exam-ready notes,
                <span className="text-indigo-600"> shared by verified students.</span>
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                NoteXchange brings scattered notes, important questions and revision
                material into one trusted, college-only space. No WhatsApp digging. No
                guessing what is useful.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                  to={primaryPath}
                >
                  {primaryLabel}
                </Link>
                {!user && (
                  <Link
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                    to="/login"
                  >
                    Log in to your account
                  </Link>
                )}
              </div>

              <dl className="mt-10 grid max-w-lg grid-cols-2 gap-4 text-sm">
                <div className="rounded-2xl border border-slate-200 bg-white/70 p-4 shadow-sm">
                  <dt className="font-semibold text-slate-950">College-only access</dt>
                  <dd className="mt-1 text-slate-600">
                    Every account is checked against a college ID card.
                  </dd>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white/70 p-4 shadow-sm">
                  <dt className="font-semibold text-slate-950">Private verification</dt>
                  <dd className="mt-1 text-slate-600">
                    ID cards are stored privately and shown only to the admin.
                  </dd>
                </div>
              </dl>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div
                aria-hidden="true"
                className="absolute -inset-4 -z-10 rotate-2 rounded-[2rem] bg-gradient-to-br from-indigo-200/70 to-sky-100/50 blur-xl"
              />
              <div className="rounded-3xl border border-white/70 bg-white/85 p-5 shadow-2xl shadow-slate-900/10 ring-1 ring-slate-200/70 backdrop-blur">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                      Verified feed
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-950">
                      BCA &amp; B.Com. notes
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    Approved
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {[
                    ['Data Structures', 'End-Sem important questions'],
                    ['Financial Accounting', 'Unit-wise revision notes'],
                    ['Business Statistics', 'Solved previous papers'],
                  ].map(([subject, title], index) => (
                    <div
                      className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm"
                      key={subject}
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-sm font-bold text-indigo-700">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-950">
                          {subject}
                        </p>
                        <p className="truncate text-xs text-slate-500">{title}</p>
                      </div>
                      <svg
                        aria-hidden="true"
                        className="ml-auto h-4 w-4 shrink-0 text-slate-300"
                        fill="none"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        viewBox="0 0 24 24"
                      >
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-2xl bg-indigo-600 p-4 text-white">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15">
                    <svg
                      aria-hidden="true"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Student verified</p>
                    <p className="text-xs text-indigo-100">
                      Only approved students can share.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                How it works
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Three steps to a trusted notes library
              </h2>
            </div>

            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li
                  className="relative rounded-3xl border border-slate-200 bg-slate-50/70 p-6"
                  key={step.title}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
                      <StepIcon>{step.icon}</StepIcon>
                    </span>
                    <span className="text-3xl font-black text-slate-200">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="mt-6 text-lg font-bold text-slate-950">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-3xl bg-slate-950 px-6 py-10 text-white shadow-xl sm:px-10 lg:flex lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Ready to make exam prep easier?
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
                Register with your college ID and join a notes library built only for
                your campus.
              </p>
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
              <Link
                className="nx-hero-cta inline-flex items-center justify-center rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                to={primaryPath}
              >
                {primaryLabel}
              </Link>
              {!user && (
                <Link
                  className="inline-flex items-center justify-center rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
                  to="/login"
                >
                  Log in
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>NoteXchange</p>
          <p>Built for Vimal Tormal Poddar BCA &amp; Commerce College.</p>
        </div>
      </footer>
    </div>
  )
}

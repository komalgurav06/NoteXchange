import { Link } from 'react-router-dom'
import { landingPathFor } from '../auth/landing'
import { useAuth } from '../auth/useAuth'
import BackgroundPattern from '../components/BackgroundPattern'
import Footer from '../components/Footer'
import HeroCollage from '../components/illustrations/HeroCollage'
import Logo from '../components/Logo'
import PublicHeader from '../layouts/PublicHeader'
import { PageContainer, PageHeader } from '../components/ui'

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
    title: 'Upload and discover notes',
    description:
      'Browse the library by department, semester and subject, then share your own PDFs with classmates.',
    icon: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
        <path d="M9 7h7" />
      </>
    ),
  },
  {
    title: 'Request, rate and earn points',
    description:
      'Ask for material you cannot find, rate useful notes, comment and earn points for contributing.',
    icon: (
      <>
        <path d="M12 2.5 15 9l7 .9-5.1 4.9 1.3 7-6.2-3.4L5.8 21.8 7 14.8 2 9.9 9 9l3-6.5Z" />
      </>
    ),
  },
]

const FEATURES = [
  {
    title: 'Verified access',
    description:
      'Every account is reviewed against a college ID before it can join the library.',
    icon: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  },
  {
    title: 'Notes library with PDF preview',
    description:
      'Find material by subject and semester, then preview the PDF before you download.',
    icon: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6" />
        <path d="M8 13h8M8 17h5" />
      </>
    ),
  },
  {
    title: 'Ratings and comments',
    description:
      'Helpful notes rise to the top through ratings and feedback from your classmates.',
    icon: (
      <>
        <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />
        <path d="M8 10h8M8 14h5" />
      </>
    ),
  },
  {
    title: 'Request board',
    description:
      'Post the notes you need, upvote requests and fulfil them with your own material.',
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
        <path d="M11 8v6M8 11h6" />
      </>
    ),
  },
  {
    title: 'Leaderboard and badges',
    description:
      'Track points from uploads, ratings and fulfilled requests, and unlock contributor badges.',
    icon: (
      <>
        <path d="M8 21h8M12 17v4" />
        <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
        <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
      </>
    ),
  },
  {
    title: 'Notifications',
    description:
      'Stay up to date on approvals, requests, ratings and activity across the platform.',
    icon: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
        <path d="M10 21a2 2 0 0 0 4 0" />
      </>
    ),
  },
]

const TRUST_CHIPS = [
  'Verified students',
  'Private ID verification',
  'College-only',
]

function Icon({ children, className = 'h-6 w-6' }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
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
    <div className="min-h-screen bg-surface-page">
      <PublicHeader />

      <main>
        <section className="relative isolate flex min-h-[calc(100vh-4rem)] items-center overflow-hidden border-b border-line">
          <BackgroundPattern variant="hero" />

          <PageContainer className="relative z-10 grid items-center gap-12 py-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16 lg:py-20">
            <div className="nx-entrance min-w-0">
              <span className="nx-eyebrow rounded-full border border-brand-200 bg-surface-card/85 px-3.5 py-1.5 tracking-normal shadow-soft backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />
                For Vimal Tormal Poddar BCA &amp; Commerce College students
              </span>

              <h1 className="nx-title mt-6 max-w-2xl text-fg">
                Exam-ready notes,
                <span className="block text-brand-600 dark:text-brand-500">
                  shared by verified students.
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-8 text-fg-secondary sm:text-lg">
                NoteXchange brings scattered notes, important questions and revision
                material into one trusted, college-only space. No WhatsApp digging. No
                guessing what is useful.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link className="nx-btn nx-btn-primary px-5 py-3" to={primaryPath}>
                  {primaryLabel}
                </Link>
                {!user && (
                  <Link className="nx-btn nx-btn-secondary px-5 py-3" to="/login">
                    Log in to your account
                  </Link>
                )}
              </div>

              <ul aria-label="Trust highlights" className="mt-9 flex flex-wrap gap-2.5">
                {TRUST_CHIPS.map((chip) => (
                  <li className="nx-badge border-brand-200 bg-brand-50 text-brand-700" key={chip}>
                    <svg
                      aria-hidden="true"
                      className="h-3.5 w-3.5 shrink-0"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.4"
                      viewBox="0 0 24 24"
                    >
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                    {chip}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
              <div
                aria-hidden="true"
                className="absolute -inset-5 -z-10 rounded-hero border border-brand-200 bg-brand-50/60"
              />
              <div className="nx-card nx-entrance overflow-hidden p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div className="min-w-0">
                    <p className="nx-eyebrow">Verified feed</p>
                    <p className="mt-1 text-lg font-bold text-fg">
                      BCA &amp; B.Com. notes
                    </p>
                  </div>
                  <span className="nx-badge border-transparent bg-success-soft text-success">
                    Approved
                  </span>
                </div>

                <HeroCollage className="mt-4 h-auto w-full" />

                <div className="mt-4 flex items-center gap-3 rounded-card bg-brand-600 p-4 text-on-brand">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-on-brand/15">
                    <Icon className="h-4 w-4">
                      <path d="M20 6 9 17l-5-5" />
                    </Icon>
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Student verified</p>
                    <p className="text-xs text-on-brand/80">
                      Only approved students can share.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </PageContainer>
        </section>

        <section className="border-b border-line bg-surface-card" aria-labelledby="how-it-works">
          <PageContainer className="py-16 lg:py-20">
            <PageHeader
              eyebrow="How it works"
              title="Four steps to a trusted notes library"
              description="A simple flow built around verified college access and useful material."
              titleId="how-it-works"
            />

            <ol className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {STEPS.map((step, index) => (
                <li className="nx-card flex h-full flex-col p-6" key={step.title}>
                  <div className="flex items-center justify-between gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-card bg-brand-50 text-brand-700 ring-1 ring-brand-100">
                      <Icon>{step.icon}</Icon>
                    </span>
                    <span className="text-3xl font-black tracking-tight text-brand-100">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="mt-6 text-lg font-bold text-fg">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-fg-secondary">
                    {step.description}
                  </p>
                </li>
              ))}
            </ol>
          </PageContainer>
        </section>

        <section aria-labelledby="features" className="bg-surface-page">
          <PageContainer className="py-16 lg:py-20">
            <PageHeader
              eyebrow="Built for exam prep"
              title="Everything you need, in one campus space"
              description="Real tools for sharing, finding and improving notes with classmates."
              titleId="features"
            />

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <article
                  className="nx-card group p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lifted"
                  key={feature.title}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-card bg-brand-50 text-brand-700 ring-1 ring-brand-100 transition-colors group-hover:bg-brand-100">
                    <Icon>{feature.icon}</Icon>
                  </span>
                  <h3 className="mt-5 text-base font-bold text-fg">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-fg-secondary">
                    {feature.description}
                  </p>
                </article>
              ))}
            </div>
          </PageContainer>
        </section>

        <section className="border-y border-line bg-surface-card" aria-labelledby="courses">
          <PageContainer className="py-16 lg:py-20">
            <PageHeader
              eyebrow="Made for your course"
              title="BCA and B.Com students"
              description="Organise notes by department, semester and subject, then find exactly what your batch needs."
              titleId="courses"
            />

            <div className="mt-10 grid gap-4 lg:grid-cols-2">
              <div className="nx-card p-6 sm:p-8">
                <span className="nx-badge border-transparent bg-brand-50 text-brand-700">
                  BCA
                </span>
                <h3 className="mt-4 text-xl font-bold text-fg">
                  Computer applications
                </h3>
                <p className="mt-2 text-sm leading-6 text-fg-secondary">
                  Keep programming, theory and practical revision material together by
                  semester and subject.
                </p>
              </div>
              <div className="nx-card p-6 sm:p-8">
                <span className="nx-badge border-transparent bg-accent-50 text-accent-700">
                  B.Com
                </span>
                <h3 className="mt-4 text-xl font-bold text-fg">
                  Commerce and accounting
                </h3>
                <p className="mt-2 text-sm leading-6 text-fg-secondary">
                  Share unit-wise notes, solved papers and important questions with your
                  classmates.
                </p>
              </div>
            </div>
          </PageContainer>
        </section>

        <section className="bg-surface-page">
          <PageContainer className="py-14 lg:py-20">
            <div className="relative isolate overflow-hidden rounded-hero nx-auth-panel px-6 py-10 shadow-panel sm:px-10 lg:px-14 lg:py-14">
              <BackgroundPattern variant="hero" />
              <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <Logo size={36} tone="dark" variant="horizontal" />
                  <h2 className="nx-section-title mt-6 text-on-dark">
                    Ready to make exam prep easier?
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-on-brand/80 sm:text-base">
                    Register with your college ID and join a notes library built only for
                    your campus.
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
                  <Link className="nx-btn bg-inverse-surface px-5 py-3 text-on-light hover:brightness-95" to={primaryPath}>
                    {primaryLabel}
                  </Link>
                  {!user && (
                    <Link
                      className="nx-btn border border-on-dark/25 bg-on-dark/10 px-5 py-3 text-on-dark hover:bg-on-dark/20"
                      to="/login"
                    >
                      Log in
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </PageContainer>
        </section>
      </main>

      <Footer />
    </div>
  )
}

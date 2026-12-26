import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchLeaderboard, fetchMyLeaderboard } from '../api/leaderboard'
import { fetchNotes } from '../api/notes'
import { fetchRequests } from '../api/requests'
import { useAuth } from '../auth/useAuth'
import Alert from '../components/Alert'
import NoteCard from '../components/notes/NoteCard'
import NoteSkeleton from '../components/notes/NoteSkeleton'
import RequestCard from '../components/requests/RequestCard'
import RequestSkeleton from '../components/requests/RequestSkeleton'
import { messageForError } from '../utils/errors'
import { departmentLabel, semesterLabel } from '../utils/format'
import { formatNumber } from '../utils/notes'
import { primaryButtonClass, secondaryButtonClass } from '../utils/styles'

const quickActions = [
  {
    to: '/notes',
    label: 'Browse notes',
    description: 'Search by department, semester, subject and material type.',
    icon: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
        <path d="M9 7h7" />
      </>
    ),
  },
  {
    to: '/notes/new',
    label: 'Upload notes',
    description: 'Share a PDF with your classmates in a few steps.',
    icon: (
      <>
        <path d="M12 3v12" />
        <path d="m7 8 5-5 5 5" />
        <path d="M5 21h14" />
      </>
    ),
  },
  {
    to: '/my-notes',
    label: 'My notes',
    description: 'Manage the notes you have already uploaded.',
    icon: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
  },
  {
    to: '/requests',
    label: 'Request notes',
    description: 'Ask classmates for notes you cannot find yet.',
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
        <path d="M11 8v6" />
        <path d="M8 11h6" />
      </>
    ),
  },
]

export default function Dashboard() {
  const { user } = useAuth()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [requests, setRequests] = useState([])
  const [requestsLoading, setRequestsLoading] = useState(true)
  const [requestsError, setRequestsError] = useState('')
  const [myProgress, setMyProgress] = useState(null)
  const [myProgressError, setMyProgressError] = useState('')
  const [topContributors, setTopContributors] = useState([])
  const [topContributorsLoading, setTopContributorsLoading] = useState(true)
  const [topContributorsError, setTopContributorsError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

    fetchNotes({ sort: 'newest' })
      .then((response) => {
        if (active) {
          setNotes(response?.data ?? [])
        }
      })
      .catch((loadError) => {
        if (active) {
          setNotes([])
          setError(messageForError(loadError, 'Latest notes could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    let active = true

    setRequestsLoading(true)
    setRequestsError('')

    fetchRequests({ limit: 5, sort: 'upvotes', status: 'open' })
      .then((response) => {
        if (active) {
          setRequests((response?.data ?? []).slice(0, 5))
        }
      })
      .catch((loadError) => {
        if (active) {
          setRequests([])
          setRequestsError(
            messageForError(loadError, 'Popular requests could not be loaded.'),
          )
        }
      })
      .finally(() => {
        if (active) {
          setRequestsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()

    fetchMyLeaderboard({ signal: controller.signal })
      .then((response) => {
        setMyProgress(response?.data ?? null)
        setMyProgressError('')
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError') {
          return
        }

        setMyProgress(null)
        setMyProgressError(
          messageForError(loadError, 'Your points could not be loaded right now.'),
        )
      })

    return () => controller.abort()
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()

    setTopContributorsLoading(true)
    setTopContributorsError('')

    fetchLeaderboard(
      { scope: 'college', period: 'all', page: 1 },
      { signal: controller.signal },
    )
      .then((response) => {
        setTopContributors((response?.data ?? []).slice(0, 5))
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError') {
          return
        }

        setTopContributors([])
        setTopContributorsError(
          messageForError(loadError, 'Top contributors could not be loaded right now.'),
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setTopContributorsLoading(false)
        }
      })

    return () => controller.abort()
  }, [reloadKey])

  const latestNotes = notes.slice(0, 5)
  const isAdmin = user?.role === 'super_admin'

  return (
    <div>
      <section className="nx-dashboard-hero relative overflow-hidden rounded-hero p-6 shadow-panel sm:p-8 lg:p-10">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-accent-500"
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 h-72 w-72 rounded-full border border-accent-300/30"
        />

        <div className="relative">
          <p className="text-sm font-semibold uppercase tracking-wider text-accent-100 dark:text-accent-300">
            {isAdmin ? 'Administrator' : 'Approved student'}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
            Welcome, {user?.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-on-dark/80">
            Find exam-ready notes, share your own material, and keep everything organised
            by subject.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link className={primaryButtonClass} to="/notes">
              Browse notes
            </Link>
            <Link
              className="inline-flex items-center justify-center rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#123f55]"
              to="/notes/new"
            >
              Upload a PDF
            </Link>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-dark/70">
                Department
              </p>
              <p className="mt-1.5 text-sm font-semibold text-white">
                {departmentLabel(user?.department)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-on-dark/70">
                Semester
              </p>
              <p className="mt-1.5 text-sm font-semibold text-white">
                {semesterLabel(user?.semester)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-8 xl:grid-cols-12">
        <section aria-labelledby="my-points" className="xl:col-span-4 xl:row-start-1">
        <Link
          className="flex flex-col gap-4 rounded-3xl border border-brand-200 bg-brand-50 p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 sm:flex-row sm:items-center sm:justify-between"
          to="/my-progress"
        >
          <div>
            <h2 className="text-lg font-bold text-fg" id="my-points">
              My points
            </h2>
            <p className="mt-1 text-sm text-fg-secondary">
              {myProgressError
                ? myProgressError
                : `College rank ${
                    myProgress?.college_rank
                      ? `#${formatNumber(myProgress.college_rank)}`
                      : 'not ranked yet'
                  }`}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-3xl font-bold text-fg">
                {formatNumber(myProgress?.points_total ?? 0)}
              </p>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                Points
              </p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-surface-card text-brand-600 ring-1 ring-brand-200">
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
                <path d="m9 18 6-6-6-6" />
              </svg>
            </span>
          </div>
        </Link>
      </section>

        <section aria-labelledby="quick-actions" className="xl:col-span-8 xl:row-start-1">
        <h2 className="text-lg font-bold text-fg" id="quick-actions">
          Quick actions
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action) => (
            <Link
              className="group rounded-3xl border border-line bg-surface-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
              key={action.to}
              to={action.to}
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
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
                  {action.icon}
                </svg>
              </span>
              <h3 className="mt-4 text-base font-bold text-fg group-hover:text-brand-700">
                {action.label}
              </h3>
              <p className="mt-1 text-sm leading-6 text-fg-secondary">{action.description}</p>
            </Link>
          ))}
        </div>
      </section>

        <section aria-labelledby="top-contributors" className="xl:col-span-4 xl:row-start-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-fg" id="top-contributors">
              Top 5 contributors
            </h2>
            <p className="mt-1 text-sm text-fg-secondary">
              The college leaders from all-time points.
            </p>
          </div>
          <Link className={secondaryButtonClass} to="/leaderboard">
            View leaderboard
          </Link>
        </div>

        {topContributorsError && (
          <div className="mt-4">
            <Alert variant="error">{topContributorsError}</Alert>
          </div>
        )}

        {topContributorsLoading ? (
          <div aria-hidden="true" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, index) => (
              <div
                className="h-24 animate-pulse rounded-2xl border border-line bg-surface-card"
                key={index}
              />
            ))}
          </div>
        ) : !topContributorsError && topContributors.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-line-strong bg-surface-card px-6 py-10 text-center">
            <p className="text-sm text-fg-secondary">No contributors are ranked yet.</p>
          </div>
        ) : (
          !topContributorsError && (
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {topContributors.map((entry) => (
                <li
                  className="rounded-2xl border border-line bg-surface-card p-4 shadow-sm"
                  key={entry.user?.id ?? entry.rank}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-warning-soft text-xs font-bold text-warning">
                      #{entry.rank}
                    </span>
                    <span className="text-sm font-bold text-fg">
                      {formatNumber(entry.points)}
                    </span>
                  </div>
                  <p className="mt-3 truncate text-sm font-semibold text-fg">
                    {entry.user?.name || 'Unknown student'}
                  </p>
                  <p className="text-xs text-fg-muted">points</p>
                </li>
              ))}
            </ol>
          )
        )}
      </section>

        <section aria-labelledby="popular-requests" className="xl:col-span-8 xl:row-start-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-fg" id="popular-requests">
              Popular requests
            </h2>
            <p className="mt-1 text-sm text-fg-secondary">
              The most upvoted open requests right now.
            </p>
          </div>
          <Link className={secondaryButtonClass} to="/requests">
            View all requests
          </Link>
        </div>

        {requestsError && (
          <div className="mt-4">
            <Alert variant="error">{requestsError}</Alert>
            <button
              className={`${secondaryButtonClass} mt-3`}
              onClick={() => setReloadKey((value) => value + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {requestsLoading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <RequestSkeleton key={index} />
            ))}
          </div>
        ) : !requestsError && requests.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-line-strong bg-surface-card px-6 py-12 text-center">
            <h3 className="text-lg font-bold text-fg">No open requests yet</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-fg-secondary">
              Ask your classmates for the notes you need.
            </p>
            <Link className={`${primaryButtonClass} mt-5`} to="/requests">
              Request notes
            </Link>
          </div>
        ) : (
          !requestsError && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {requests.map((request) => (
                <RequestCard
                  key={request.id}
                  onRefresh={() => setReloadKey((value) => value + 1)}
                  onUpdate={(updates) =>
                    setRequests((current) =>
                      current.map((item) =>
                        item.id === updates.id ? { ...item, ...updates } : item,
                      ),
                    )
                  }
                  request={request}
                />
              ))}
            </div>
          )
        )}
      </section>

        <section aria-labelledby="latest-notes" className="xl:col-span-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-fg" id="latest-notes">
              Latest notes
            </h2>
            <p className="mt-1 text-sm text-fg-secondary">Fresh material from your peers.</p>
          </div>
          <Link
            className={secondaryButtonClass}
            to="/notes"
          >
            View all notes
          </Link>
        </div>

        {error && (
          <div className="mt-4">
            <Alert variant="error">{error}</Alert>
            <button
              className={`${secondaryButtonClass} mt-3`}
              onClick={() => setReloadKey((value) => value + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <NoteSkeleton key={index} />
            ))}
          </div>
        ) : !error && latestNotes.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-line-strong bg-surface-card px-6 py-12 text-center">
            <h3 className="text-lg font-bold text-fg">No notes yet</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-fg-secondary">
              Be the first to share notes with your classmates.
            </p>
            <Link className={`${primaryButtonClass} mt-5`} to="/notes/new">
              Upload the first note
            </Link>
          </div>
        ) : (
          !error && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {latestNotes.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>
          )
        )}
        </section>
      </div>
    </div>
  )
}

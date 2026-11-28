import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchBadges } from '../api/badges'
import { fetchMyLeaderboard } from '../api/leaderboard'
import { useAuth } from '../auth/useAuth'
import Alert from '../components/Alert'
import BadgeChip from '../components/BadgeChip'
import { messageForError } from '../utils/errors'
import { departmentLabel, formatDateTime } from '../utils/format'
import { formatDate, formatNumber, isObjectId } from '../utils/notes'
import { POINTS, formatPoints, reasonLabel } from '../utils/points'
import { secondaryButtonClass } from '../utils/styles'

function RankValue({ value }) {
  if (!value) {
    return <p className="mt-1.5 text-lg font-bold text-slate-950">Not ranked yet</p>
  }

  return <p className="mt-1.5 text-3xl font-bold text-slate-950">#{formatNumber(value)}</p>
}

function RelatedLink({ item }) {
  const note = item?.note
  const request = item?.request

  if (isObjectId(note?.id)) {
    return (
      <Link
        className="font-semibold text-indigo-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        to={`/notes/${note.id}`}
      >
        {note.title || 'Open note'}
      </Link>
    )
  }

  if (isObjectId(request?.id)) {
    return (
      <Link
        className="font-semibold text-indigo-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        to={`/requests/${request.id}`}
      >
        {request.topic || 'Open request'}
      </Link>
    )
  }

  return <span className="text-slate-500">—</span>
}

export default function MyProgress() {
  const { user } = useAuth()
  const [progress, setProgress] = useState(null)
  const [progressLoading, setProgressLoading] = useState(true)
  const [progressError, setProgressError] = useState('')
  const [badges, setBadges] = useState([])
  const [badgesLoading, setBadgesLoading] = useState(true)
  const [badgesError, setBadgesError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const progressRequestIdRef = useRef(0)
  const badgesRequestIdRef = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    const requestId = progressRequestIdRef.current + 1
    progressRequestIdRef.current = requestId

    setProgressLoading(true)
    setProgressError('')

    fetchMyLeaderboard({ signal: controller.signal })
      .then((response) => {
        if (requestId !== progressRequestIdRef.current) {
          return
        }

        setProgress(response?.data ?? null)
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError' || requestId !== progressRequestIdRef.current) {
          return
        }

        setProgress(null)
        setProgressError(
          messageForError(
            loadError,
            'Your points summary could not be loaded. Please try again in a moment.',
          ),
        )
      })
      .finally(() => {
        if (requestId === progressRequestIdRef.current) {
          setProgressLoading(false)
        }
      })

    return () => controller.abort()
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    const requestId = badgesRequestIdRef.current + 1
    badgesRequestIdRef.current = requestId

    setBadgesLoading(true)
    setBadgesError('')

    fetchBadges({ signal: controller.signal })
      .then((response) => {
        if (requestId !== badgesRequestIdRef.current) {
          return
        }

        setBadges(Array.isArray(response?.data) ? response.data : [])
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError' || requestId !== badgesRequestIdRef.current) {
          return
        }

        setBadges([])
        setBadgesError(
          messageForError(loadError, 'Badge descriptions could not be loaded right now.'),
        )
      })
      .finally(() => {
        if (requestId === badgesRequestIdRef.current) {
          setBadgesLoading(false)
        }
      })

    return () => controller.abort()
  }, [reloadKey])

  const earnedBadges = useMemo(
    () => (Array.isArray(progress?.badges) ? progress.badges : []),
    [progress],
  )
  const earnedCodes = useMemo(
    () => new Set(earnedBadges.map((badge) => badge.code).filter(Boolean)),
    [earnedBadges],
  )
  const breakdown = useMemo(
    () =>
      Object.entries(progress?.points_by_reason ?? {})
        .map(([reason, points]) => ({ reason, points: Number(points) || 0 }))
        .sort((left, right) => Math.abs(right.points) - Math.abs(left.points)),
    [progress],
  )
  const history = useMemo(
    () => (Array.isArray(progress?.history) ? progress.history : []),
    [progress],
  )
  const maxBreakdown = Math.max(1, ...breakdown.map((item) => Math.abs(item.points)))

  function refresh() {
    setReloadKey((value) => value + 1)
  }

  return (
    <div>
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Your activity
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
            My progress
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Points, badges and recent activity from sharing notes with your classmates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className={secondaryButtonClass} to="/leaderboard">
            View leaderboard
          </Link>
          <button className={secondaryButtonClass} onClick={refresh} type="button">
            Refresh
          </button>
        </div>
      </section>

      {progressError && (
        <div className="mt-6">
          <Alert variant="error">{progressError}</Alert>
          <button className={`${secondaryButtonClass} mt-3`} onClick={refresh} type="button">
            Try again
          </button>
        </div>
      )}

      {progressLoading ? (
        <div aria-hidden="true" className="mt-6 grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="h-28 animate-pulse rounded-3xl border border-slate-200 bg-white" key={index} />
          ))}
        </div>
      ) : (
        !progressError && (
          <section aria-label="Points summary" className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-3xl border border-indigo-200 bg-indigo-50 p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Total points
              </p>
              <p className="mt-1.5 text-3xl font-bold text-slate-950">
                {formatNumber(progress?.points_total ?? 0)}
              </p>
              <p className="mt-1 text-xs font-medium text-indigo-700">All-time score</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                College rank
              </p>
              <RankValue value={progress?.college_rank} />
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {departmentLabel(user?.department) === '—'
                  ? 'Department rank'
                  : `${departmentLabel(user?.department)} rank`}
              </p>
              <RankValue value={progress?.department_rank} />
            </div>
          </section>
        )
      )}

      <section aria-labelledby="how-points-work" className="mt-8">
        <h2 className="text-lg font-bold text-slate-950" id="how-points-work">
          How points work
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-950">Upload original notes</p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">+{POINTS.noteUpload}</p>
            <p className="mt-1 text-xs text-slate-500">Per published original upload.</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-950">Receive ratings</p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">
              +{POINTS.rating.highPoints} / +{POINTS.rating.midPoints}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              From {POINTS.rating.highValueMin}-star and {POINTS.rating.midValue}-star ratings,
              capped at {POINTS.rating.capPerNote} points per note.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm font-bold text-slate-950">Fulfill a request</p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">+{POINTS.requestFulfilled}</p>
            <p className="mt-1 text-xs text-slate-500">When your note fulfills a classmate request.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="badge-catalog" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950" id="badge-catalog">
              Badges
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Earned badges appear first. Locked badges show how to unlock them.
            </p>
          </div>
          <p aria-live="polite" className="text-sm font-semibold text-slate-700">
            {earnedBadges.length} earned
          </p>
        </div>

        {badgesError && (
          <div className="mt-4">
            <Alert variant="warning">{badgesError}</Alert>
          </div>
        )}

        {badgesLoading ? (
          <div aria-hidden="true" className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div className="h-32 animate-pulse rounded-3xl border border-slate-200 bg-white" key={index} />
            ))}
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((badge) => {
              const earned = earnedCodes.has(badge.code)
              const awarded = earnedBadges.find((item) => item.code === badge.code)

              return (
                <div
                  className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                  key={badge.code}
                >
                  <BadgeChip badge={badge} earned={earned} />
                  <p className="mt-3 text-sm leading-6 text-slate-600">{badge.description}</p>
                  <p className="mt-2 text-xs font-semibold text-indigo-600">
                    {badge.how_to_earn || 'Keep contributing to unlock this badge.'}
                  </p>
                  <p className="mt-auto pt-3 text-xs text-slate-500">
                    {earned
                      ? `Earned ${awarded?.awarded_at ? formatDate(awarded.awarded_at) : 'previously'}`
                      : 'Locked'}
                  </p>
                </div>
              )
            })}
          </div>
        )}

        {earnedBadges.length > 0 && badges.length === 0 && !badgesLoading && (
          <div className="mt-4 flex flex-wrap gap-2">
            {earnedBadges.map((badge) => (
              <div className="rounded-2xl border border-slate-200 bg-white p-3" key={badge.code}>
                <BadgeChip badge={badge} />
                {badge.awarded_at && (
                  <p className="mt-1 text-xs text-slate-500">
                    Earned {formatDate(badge.awarded_at)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="points-breakdown" className="mt-8">
        <h2 className="text-lg font-bold text-slate-950" id="points-breakdown">
          Points breakdown
        </h2>
        {progressLoading || progressError ? null : breakdown.length === 0 ? (
          <div className="mt-3 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <p className="text-sm text-slate-600">No points recorded yet.</p>
          </div>
        ) : (
          <div className="mt-3 space-y-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            {breakdown.map((item) => {
              const width = Math.max(4, (Math.abs(item.points) / maxBreakdown) * 100)

              return (
                <div key={item.reason}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-700">{reasonLabel(item.reason)}</span>
                    <span
                      className={`font-bold ${item.points >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}
                    >
                      {formatPoints(item.points)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.points >= 0 ? 'bg-indigo-600' : 'bg-rose-600'}`}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="points-history" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950" id="points-history">
              Recent activity
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Your last {POINTS.me.historyLimit} point entries.
            </p>
          </div>
        </div>

        {progressLoading || progressError ? null : history.length === 0 ? (
          <div className="mt-3 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
            <p className="text-sm text-slate-600">No activity recorded yet.</p>
          </div>
        ) : (
          <>
            <div className="mt-3 hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:block">
              <table className="w-full border-collapse text-left text-sm">
                <caption className="sr-only">Recent points history</caption>
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3" scope="col">Reason</th>
                    <th className="px-5 py-3" scope="col">Related item</th>
                    <th className="px-5 py-3" scope="col">Date</th>
                    <th className="px-5 py-3 text-right" scope="col">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {history.map((item, index) => (
                    <tr key={`${item.created_at ?? 'entry'}-${index}`}>
                      <td className="px-5 py-3 font-medium text-slate-700">
                        {reasonLabel(item.reason)}
                      </td>
                      <td className="px-5 py-3">
                        <RelatedLink item={item} />
                      </td>
                      <td className="px-5 py-3 text-slate-500">
                        {formatDateTime(item.created_at)}
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-bold ${
                          Number(item.points) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatPoints(item.points)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul aria-label="Recent points history" className="mt-3 grid gap-3 md:hidden">
              {history.map((item, index) => (
                <li
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  key={`${item.created_at ?? 'entry'}-${index}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-slate-950">{reasonLabel(item.reason)}</p>
                    <p
                      className={`font-bold ${
                        Number(item.points) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatPoints(item.points)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDateTime(item.created_at)}
                  </p>
                  <div className="mt-2 text-sm">
                    <RelatedLink item={item} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}

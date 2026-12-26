import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchBadges } from '../api/badges'
import { fetchMyLeaderboard } from '../api/leaderboard'
import { useAuth } from '../auth/useAuth'
import Alert from '../components/Alert'
import BadgeChip from '../components/BadgeChip'
import { Card, EmptyState, PageContainer, PageHeader, Skeleton } from '../components/ui'
import { messageForError } from '../utils/errors'
import { departmentLabel, formatDateTime } from '../utils/format'
import { formatDate, formatNumber, isObjectId } from '../utils/notes'
import { POINTS, formatPoints, reasonLabel } from '../utils/points'
import { secondaryButtonClass } from '../utils/styles'

function RankValue({ value }) {
  if (!value) {
    return <p className="nx-stat__value text-lg font-bold text-fg">Not ranked yet</p>
  }

  return <p className="nx-stat__value">{`#${formatNumber(value)}`}</p>
}

function RelatedLink({ item }) {
  const note = item?.note
  const request = item?.request

  if (isObjectId(note?.id)) {
    return (
      <Link
        className="nx-link-button break-words focus-visible:ring-2 focus-visible:ring-brand-500"
        to={`/notes/${note.id}`}
      >
        {note.title || 'Open note'}
      </Link>
    )
  }

  if (isObjectId(request?.id)) {
    return (
      <Link
        className="nx-link-button break-words focus-visible:ring-2 focus-visible:ring-brand-500"
        to={`/requests/${request.id}`}
      >
        {request.topic || 'Open request'}
      </Link>
    )
  }

  return <span className="text-fg-muted">—</span>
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
    <PageContainer className="min-w-0 px-0">
      <PageHeader
        compact
        actions={
          <>
            <Link className={secondaryButtonClass} to="/leaderboard">
              View leaderboard
            </Link>
            <button className={secondaryButtonClass} onClick={refresh} type="button">
              Refresh
            </button>
          </>
        }
        description="Points, badges and recent activity from sharing notes with your classmates."
        eyebrow="Your activity"
        title="My progress"
      />

      {progressError && (
        <div className="mt-6">
          <Alert variant="error">{progressError}</Alert>
          <button className={`${secondaryButtonClass} mt-3`} onClick={refresh} type="button">
            Try again
          </button>
        </div>
      )}

      {progressLoading ? (
        <div aria-hidden="true" className="nx-stat-grid mt-6">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="nx-stat h-28" key={index}>
              <Skeleton className="h-full w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : (
        !progressError && (
          <section aria-label="Points summary" className="nx-stat-grid mt-6">
            <div className="nx-stat border-brand-500 bg-brand-50">
              <p className="nx-stat__label text-brand-700">Total points</p>
              <p className="nx-stat__value text-fg">
                {formatNumber(progress?.points_total ?? 0)}
              </p>
              <p className="nx-stat__hint text-brand-700">All-time score</p>
            </div>
            <div className="nx-stat">
              <p className="nx-stat__label">College rank</p>
              <RankValue value={progress?.college_rank} />
            </div>
            <div className="nx-stat">
              <p className="nx-stat__label">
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
        <Card>
          <div className="nx-panel-head">
            <h2 className="nx-panel-title" id="how-points-work">
              How points work
            </h2>
          </div>
          <div className="nx-panel__body">
            <div className="nx-stat-grid">
              <div className="nx-stat">
                <p className="font-semibold text-fg">Upload original notes</p>
                <p className="mt-2 text-2xl font-bold text-brand-700">+{POINTS.noteUpload}</p>
                <p className="nx-hint mt-2">Per published original upload.</p>
              </div>
              <div className="nx-stat">
                <p className="font-semibold text-fg">Receive ratings</p>
                <p className="mt-2 text-2xl font-bold text-brand-700">
                  +{POINTS.rating.highPoints} / +{POINTS.rating.midPoints}
                </p>
                <p className="nx-hint mt-2">
                  From {POINTS.rating.highValueMin}-star and {POINTS.rating.midValue}-star ratings,
                  capped at {POINTS.rating.capPerNote} points per note.
                </p>
              </div>
              <div className="nx-stat">
                <p className="font-semibold text-fg">Fulfill a request</p>
                <p className="mt-2 text-2xl font-bold text-brand-700">+{POINTS.requestFulfilled}</p>
                <p className="nx-hint mt-2">
                  When your note fulfills a classmate request.
                </p>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section aria-labelledby="badge-catalog" className="mt-8">
        <Card>
          <div className="nx-panel-head">
            <div>
              <h2 className="nx-panel-title" id="badge-catalog">
                Badges
              </h2>
              <p className="nx-panel-subtitle">
                Earned badges appear first. Locked badges show how to unlock them.
              </p>
            </div>
            <p aria-live="polite" className="nx-hint font-semibold text-brand-700">
              {earnedBadges.length} earned
            </p>
          </div>
          <div className="nx-panel__body">
            {badgesError && (
              <div className="mb-4">
                <Alert variant="warning">{badgesError}</Alert>
              </div>
            )}

            {badgesLoading ? (
              <div aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <div className="nx-stat h-32" key={index}>
                    <Skeleton className="h-full w-full rounded-xl" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {badges.map((badge) => {
                  const earned = earnedCodes.has(badge.code)
                  const awarded = earnedBadges.find((item) => item.code === badge.code)

                  return (
                    <div
                      className={`nx-stat flex h-full flex-col ${earned ? 'border-brand-500 bg-brand-50' : ''}`}
                      key={badge.code}
                    >
                      <BadgeChip badge={badge} earned={earned} />
                      <p className="mt-3 text-sm leading-6 text-fg-secondary">
                        {badge.description}
                      </p>
                      <p className="nx-hint mt-2 font-semibold text-brand-700">
                        {badge.how_to_earn || 'Keep contributing to unlock this badge.'}
                      </p>
                      <p className="nx-hint mt-auto pt-3">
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
              <div className="nx-toolbar mt-4">
                {earnedBadges.map((badge) => (
                  <div className="nx-stat p-3" key={badge.code}>
                    <BadgeChip badge={badge} />
                    {badge.awarded_at && (
                      <p className="nx-hint mt-2">
                        Earned {formatDate(badge.awarded_at)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </section>

      <section aria-labelledby="points-breakdown" className="mt-8">
        <Card>
          <div className="nx-panel-head">
            <h2 className="nx-panel-title" id="points-breakdown">
              Points breakdown
            </h2>
          </div>
          {progressLoading || progressError ? null : breakdown.length === 0 ? (
            <EmptyState
              className="nx-empty--compact m-4 border-0"
              description="No points recorded yet."
            />
          ) : (
            <div className="nx-panel__body space-y-4">
              {breakdown.map((item) => {
                const width = Math.max(4, (Math.abs(item.points) / maxBreakdown) * 100)

                return (
                  <div key={item.reason}>
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-fg-secondary">{reasonLabel(item.reason)}</span>
                      <span
                        className={`font-bold ${item.points >= 0 ? 'text-success' : 'text-danger'}`}
                      >
                        {formatPoints(item.points)}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-subtle">
                      <div
                        className={`h-full rounded-full ${item.points >= 0 ? 'bg-brand-500' : 'bg-danger'}`}
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </section>

      <section aria-labelledby="points-history" className="mt-8">
        <Card className="nx-panel--flush">
          <div className="nx-panel-head">
            <div>
              <h2 className="nx-panel-title" id="points-history">
                Recent activity
              </h2>
              <p className="nx-panel-subtitle">
                Your last {POINTS.me.historyLimit} point entries.
              </p>
            </div>
          </div>
          {progressLoading || progressError ? null : history.length === 0 ? (
            <EmptyState
              className="nx-empty--compact m-4 border-0"
              description="No activity recorded yet."
            />
          ) : (
            <>
              <div className="nx-table-wrap hidden md:block">
                <table className="nx-table">
                  <caption className="sr-only">Recent points history</caption>
                  <thead>
                    <tr>
                      <th scope="col">Reason</th>
                      <th scope="col">Related item</th>
                      <th scope="col">Date</th>
                      <th className="text-right" scope="col">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((item, index) => (
                      <tr key={`${item.created_at ?? 'entry'}-${index}`}>
                        <td className="font-medium text-fg-secondary">
                          {reasonLabel(item.reason)}
                        </td>
                        <td>
                          <RelatedLink item={item} />
                        </td>
                        <td className="text-fg-muted">
                          {formatDateTime(item.created_at)}
                        </td>
                        <td
                          className={`text-right font-bold ${
                            Number(item.points) >= 0 ? 'text-success' : 'text-danger'
                          }`}
                        >
                          {formatPoints(item.points)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul aria-label="Recent points history" className="nx-list m-4 md:hidden">
                {history.map((item, index) => (
                  <li
                    className="nx-list-item"
                    key={`${item.created_at ?? 'entry'}-${index}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="break-words font-semibold text-fg">{reasonLabel(item.reason)}</p>
                      <p
                        className={`shrink-0 font-bold ${
                          Number(item.points) >= 0 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {formatPoints(item.points)}
                      </p>
                    </div>
                    <p className="nx-hint mt-2">
                      {formatDateTime(item.created_at)}
                    </p>
                    <div className="mt-2 break-words text-sm">
                      <RelatedLink item={item} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </section>
    </PageContainer>
  )
}

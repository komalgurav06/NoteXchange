import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchDepartments } from '../api/departments'
import { ApiError } from '../api/client'
import { fetchLeaderboard } from '../api/leaderboard'
import { fetchSubjects } from '../api/subjects'
import { useAuth } from '../auth/useAuth'
import Alert from '../components/Alert'
import BadgeChip from '../components/BadgeChip'
import Pagination from '../components/Pagination'
import { Badge, Card, EmptyState, PageContainer, PageHeader, Skeleton } from '../components/ui'
import { messageForError } from '../utils/errors'
import { departmentLabel } from '../utils/format'
import { formatNumber, isObjectId, parsePage } from '../utils/notes'
import {
  PERIOD_OPTIONS,
  POINTS,
  SCOPE_OPTIONS,
  periodLabel,
  scopeLabel,
} from '../utils/points'
import { fieldClass, secondaryButtonClass } from '../utils/styles'

const SCOPES = SCOPE_OPTIONS.map((option) => option.value)
const PERIODS = PERIOD_OPTIONS.map((option) => option.value)
const EMPTY_META = {
  current_page: 1,
  last_page: 1,
  per_page: POINTS.leaderboard.perPage,
  total: 0,
  my_rank: null,
  my_points: null,
}

function readFilters(searchParams) {
  const rawScope = searchParams.get('scope') ?? 'college'
  const rawPeriod = searchParams.get('period') ?? 'all'
  const rawDepartmentId = searchParams.get('department_id') ?? ''
  const rawSubjectId = searchParams.get('subject_id') ?? ''
  const page = Math.min(POINTS.leaderboard.maxPages, Math.max(1, parsePage(searchParams.get('page'))))

  return {
    scope: SCOPES.includes(rawScope) ? rawScope : 'college',
    scopeInvalid: !SCOPES.includes(rawScope),
    period: PERIODS.includes(rawPeriod) ? rawPeriod : 'all',
    periodInvalid: !PERIODS.includes(rawPeriod),
    department_id: isObjectId(rawDepartmentId) ? rawDepartmentId : '',
    departmentIdInvalid: Boolean(rawDepartmentId) && !isObjectId(rawDepartmentId),
    subject_id: isObjectId(rawSubjectId) ? rawSubjectId : '',
    subjectIdInvalid: Boolean(rawSubjectId) && !isObjectId(rawSubjectId),
    page,
  }
}

export default function Leaderboard() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => readFilters(searchParams), [searchParams])

  const [departments, setDepartments] = useState([])
  const [departmentsError, setDepartmentsError] = useState('')
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [subjects, setSubjects] = useState([])
  const [subjectsError, setSubjectsError] = useState('')
  const [subjectsLoading, setSubjectsLoading] = useState(false)
  const [entries, setEntries] = useState([])
  const [meta, setMeta] = useState(EMPTY_META)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const requestIdRef = useRef(0)

  const updateFilters = useCallback(
    (changes, { resetPage = true } = {}) => {
      const params = new URLSearchParams(searchParams)

      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === undefined || value === '') {
          params.delete(key)
        } else {
          params.set(key, String(value))
        }
      }

      if (resetPage) {
        params.delete('page')
      }

      setSearchParams(params)
    },
    [searchParams, setSearchParams],
  )

  useEffect(() => {
    const controller = new AbortController()

    fetchDepartments({ signal: controller.signal })
      .then((response) => {
        setDepartments(response?.departments ?? [])
        setDepartmentsError('')
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError') {
          return
        }

        setDepartments([])
        setDepartmentsError(messageForError(loadError, 'Departments could not be loaded.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDepartmentsLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    setSubjectsLoading(true)
    setSubjectsError('')

    fetchSubjects({}, { signal: controller.signal })
      .then((response) => {
        setSubjects(response?.data ?? [])
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError') {
          return
        }

        setSubjects([])
        setSubjectsError(messageForError(loadError, 'Subjects could not be loaded.'))
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setSubjectsLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const userDepartmentId = user?.department?.id

    if (
      filters.scope === 'department' &&
      !filters.department_id &&
      !filters.departmentIdInvalid &&
      isObjectId(userDepartmentId)
    ) {
      updateFilters({ department_id: userDepartmentId }, { resetPage: false })
    }
  }, [filters.scope, filters.department_id, filters.departmentIdInvalid, updateFilters, user?.department?.id])

  const validationMessage = useMemo(() => {
    if (filters.scopeInvalid) {
      return 'That leaderboard scope is not supported. Choose a valid scope.'
    }

    if (filters.periodInvalid) {
      return 'That time period is not supported. Choose a valid period.'
    }

    if (filters.departmentIdInvalid) {
      return 'That department link is not valid. Choose a department from the list.'
    }

    if (filters.subjectIdInvalid) {
      return 'That subject link is not valid. Choose a subject from the list.'
    }

    if (filters.scope === 'department' && !filters.department_id) {
      return user?.department?.id
        ? 'Opening your department leaderboard...'
        : 'Choose a department to see its leaderboard.'
    }

    if (filters.scope === 'subject' && !filters.subject_id) {
      return 'Choose a subject to see its leaderboard.'
    }

    return ''
  }, [filters, user?.department?.id])

  useEffect(() => {
    if (validationMessage) {
      const requestId = requestIdRef.current + 1
      requestIdRef.current = requestId
      setEntries([])
      setMeta(EMPTY_META)
      setError('')
      setLoading(false)
      return undefined
    }

    const controller = new AbortController()
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId

    setLoading(true)
    setError('')

    fetchLeaderboard(
      {
        scope: filters.scope,
        department_id: filters.department_id,
        subject_id: filters.subject_id,
        period: filters.period,
        page: filters.page,
      },
      { signal: controller.signal },
    )
      .then((response) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setEntries(Array.isArray(response?.data) ? response.data : [])
        setMeta(response?.meta ?? { ...EMPTY_META, current_page: filters.page })
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError' || requestId !== requestIdRef.current) {
          return
        }

        setEntries([])
        setMeta(EMPTY_META)
        setError(
          loadError instanceof ApiError && loadError.status === 422
            ? 'Those leaderboard filters are invalid. Clear them and try again.'
            : messageForError(loadError, 'The leaderboard could not be loaded. Please try again.'),
        )
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [filters, reloadKey, validationMessage])

  function handleScopeChange(event) {
    const scope = event.target.value
    const changes = { scope, page: 1 }

    if (scope === 'department' && isObjectId(user?.department?.id)) {
      changes.department_id = user.department.id
    }

    updateFilters(changes, { resetPage: false })
  }

  function handlePeriodChange(event) {
    updateFilters({ period: event.target.value, page: 1 }, { resetPage: false })
  }

  function resetFilters() {
    setSearchParams(new URLSearchParams({ page: '1' }))
    setReloadKey((value) => value + 1)
  }

  function rowClass(entry) {
    if (entry?.is_me) {
      return 'bg-brand-50 ring-1 ring-inset ring-brand-500'
    }

    if (Number(entry?.rank) <= 5) {
      return 'bg-warning-soft'
    }

    return ''
  }

  const activeDepartment = departments.find(
    (department) => department.id === filters.department_id,
  )
  const activeSubject = subjects.find((subject) => subject.id === filters.subject_id)
  const scopeText = filters.scope === 'department'
    ? departmentLabel(activeDepartment ?? { id: filters.department_id })
    : filters.scope === 'subject'
      ? activeSubject?.name ?? (filters.subject_id ? 'Selected subject' : 'Subject')
      : scopeLabel(filters.scope)

  return (
    <PageContainer className="min-w-0 px-0">
      <PageHeader
        compact
        actions={
          <>
            <Link className={secondaryButtonClass} to="/my-progress">
              My progress
            </Link>
            <button
              className={secondaryButtonClass}
              onClick={() => setReloadKey((value) => value + 1)}
              type="button"
            >
              Refresh
            </button>
          </>
        }
        description="See who is sharing the most useful material, across the college, a department or a subject."
        eyebrow="Community"
        title="Leaderboard"
      />

      <section aria-label="Leaderboard filters" className="mt-6">
        <Card>
          <div className="nx-panel-head">
            <div>
              <h2 className="nx-panel-title">Refine the rankings</h2>
              <p className="nx-panel-subtitle">Choose a scope, period and area.</p>
            </div>
          </div>
          <div className="nx-panel__body">
            <div className="nx-form-grid">
              <label className="nx-field">
                <span className="nx-label">Scope</span>
                <select
                  className={fieldClass(false)}
                  onChange={handleScopeChange}
                  value={filters.scope}
                >
                  {SCOPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="nx-field">
                <span className="nx-label">Period</span>
                <select
                  className={fieldClass(false)}
                  onChange={handlePeriodChange}
                  value={filters.period}
                >
                  {PERIOD_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              {filters.scope === 'department' && (
                <label className="nx-field">
                  <span className="nx-label">Department</span>
                  <select
                    className={fieldClass(false)}
                    disabled={departmentsLoading || departments.length === 0}
                    onChange={(event) =>
                      updateFilters({ department_id: event.target.value, page: 1 }, { resetPage: false })
                    }
                    value={filters.department_id}
                  >
                    <option value="">Choose a department</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {departmentLabel(department)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {filters.scope === 'subject' && (
                <label className="nx-field">
                  <span className="nx-label">Subject</span>
                  <select
                    className={fieldClass(false)}
                    disabled={subjectsLoading || subjects.length === 0}
                    onChange={(event) =>
                      updateFilters({ subject_id: event.target.value, page: 1 }, { resetPage: false })
                    }
                    value={filters.subject_id}
                  >
                    <option value="">Choose a subject</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                        {subject.code ? ` (${subject.code})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="nx-toolbar mt-4 border-t border-line pt-4">
              <button className={secondaryButtonClass} onClick={resetFilters} type="button">
                Reset filters
              </button>
              <p aria-live="polite" className="nx-hint">
                {scopeText} · {periodLabel(filters.period)} · top {POINTS.leaderboard.perPage} per page
              </p>
            </div>

            {departmentsError && (
              <div className="mt-4">
                <Alert variant="warning">{departmentsError}</Alert>
              </div>
            )}

            {subjectsError && (
              <div className="mt-4">
                <Alert variant="warning">{subjectsError}</Alert>
              </div>
            )}
          </div>
        </Card>
      </section>

      {validationMessage && (
        <div className="mt-6">
          <Alert variant="info">{validationMessage}</Alert>
        </div>
      )}

      {error && (
        <div className="mt-6">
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

      {!validationMessage && !error && (
        <section aria-label="Ranked students" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className="text-sm text-fg-secondary">
              {loading
                ? 'Loading leaderboard...'
                : `${formatNumber(meta.total)} ranked student${meta.total === 1 ? '' : 's'} in ${scopeText}`}
            </p>
            {!loading && (
              <p className="text-sm font-semibold text-fg">
                {meta.my_rank
                  ? `You are #${formatNumber(meta.my_rank)} with ${formatNumber(meta.my_points)} points`
                  : 'You are not ranked in this view yet'}
              </p>
            )}
          </div>

          {loading ? (
            <div aria-hidden="true" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton className="h-16 rounded-2xl" key={index} />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <EmptyState
              className="nx-empty--compact mt-4"
              description="Points from uploaded notes, received ratings and fulfilled requests appear here."
              title="No ranked students yet"
            />
          ) : (
            <>
              <Card className="nx-panel--flush mt-4 hidden md:block">
                <div className="nx-table-wrap">
                  <table className="nx-table">
                    <caption className="sr-only">
                      {`${scopeText} leaderboard for ${periodLabel(filters.period)}`}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Rank</th>
                        <th scope="col">Student</th>
                        <th scope="col">Department</th>
                        <th scope="col">Notes</th>
                        <th scope="col">Badges</th>
                        <th className="text-right" scope="col">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((entry) => (
                        <tr className={rowClass(entry)} key={entry.user?.id ?? entry.rank}>
                          <td>
                            <div className="flex items-center gap-2">
                              <span className="grid h-8 min-w-8 place-items-center rounded-full bg-surface-subtle px-2 text-xs font-bold text-fg">
                                #{entry.rank}
                              </span>
                              {Number(entry.rank) <= 5 && (
                                <Badge tone="warning">Top 5</Badge>
                              )}
                            </div>
                          </td>
                          <td>
                            <p className="font-semibold text-fg">
                              {entry.user?.name || 'Unknown student'}
                            </p>
                            {entry.is_me && (
                              <Badge tone="brand">You</Badge>
                            )}
                          </td>
                          <td className="text-fg-secondary">
                            {departmentLabel(entry.department)}
                          </td>
                          <td className="text-fg-secondary">
                            {formatNumber(entry.notes_count)}
                          </td>
                          <td>
                            <div className="nx-toolbar">
                              {(entry.badges ?? []).length === 0 ? (
                                <span className="text-xs text-fg-muted">None yet</span>
                              ) : (
                                entry.badges.map((badge) => (
                                  <BadgeChip badge={badge} compact key={badge.code} />
                                ))
                              )}
                            </div>
                          </td>
                          <td className="text-right font-bold text-fg">
                            {formatNumber(entry.points)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>

              <ul aria-label="Ranked students" className="nx-list mt-4 md:hidden">
                {entries.map((entry) => (
                  <li
                    className={`nx-list-item ${rowClass(entry)}`}
                    key={entry.user?.id ?? entry.rank}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-subtle text-xs font-bold text-fg">
                          #{entry.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="break-words font-semibold text-fg">
                            {entry.user?.name || 'Unknown student'}
                          </p>
                          <p className="text-xs text-fg-muted">
                            {departmentLabel(entry.department)}
                          </p>
                        </div>
                      </div>
                      <p className="shrink-0 text-right font-bold text-fg">
                        {formatNumber(entry.points)}
                        <span className="block text-xs font-medium text-fg-muted">points</span>
                      </p>
                    </div>
                    <div className="nx-toolbar mt-3">
                      {Number(entry.rank) <= 5 && (
                        <Badge tone="warning">Top 5</Badge>
                      )}
                      {entry.is_me && (
                        <Badge tone="brand">You</Badge>
                      )}
                      <span className="text-xs text-fg-muted">
                        {formatNumber(entry.notes_count)} original notes
                      </span>
                    </div>
                    {(entry.badges ?? []).length > 0 && (
                      <div className="nx-toolbar mt-3">
                        {entry.badges.map((badge) => (
                          <BadgeChip badge={badge} compact key={badge.code} />
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              <Card className="nx-panel--flush mt-4">
                <Pagination
                  loading={loading}
                  meta={meta}
                  onPageChange={(page) => updateFilters({ page }, { resetPage: false })}
                  page={filters.page}
                />
              </Card>
            </>
          )}
        </section>
      )}
    </PageContainer>
  )
}

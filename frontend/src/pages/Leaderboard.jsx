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
      return 'bg-indigo-50 ring-1 ring-inset ring-indigo-200'
    }

    if (Number(entry?.rank) <= 5) {
      return 'bg-amber-50'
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
    <div>
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Community
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
            Leaderboard
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            See who is sharing the most useful material, across the college, a department
            or a subject.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
        </div>
      </section>

      <section
        aria-label="Leaderboard filters"
        className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm font-semibold text-slate-700">
            Scope
            <select
              className={`${fieldClass(false)} mt-1.5`}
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

          <label className="block text-sm font-semibold text-slate-700">
            Period
            <select
              className={`${fieldClass(false)} mt-1.5`}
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
            <label className="block text-sm font-semibold text-slate-700">
              Department
              <select
                className={`${fieldClass(false)} mt-1.5`}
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
            <label className="block text-sm font-semibold text-slate-700">
              Subject
              <select
                className={`${fieldClass(false)} mt-1.5`}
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

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className={secondaryButtonClass} onClick={resetFilters} type="button">
            Reset filters
          </button>
          <p aria-live="polite" className="text-xs text-slate-500">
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
            <p aria-live="polite" className="text-sm text-slate-600">
              {loading
                ? 'Loading leaderboard...'
                : `${formatNumber(meta.total)} ranked student${meta.total === 1 ? '' : 's'} in ${scopeText}`}
            </p>
            {!loading && (
              <p className="text-sm font-semibold text-slate-700">
                {meta.my_rank
                  ? `You are #${formatNumber(meta.my_rank)} with ${formatNumber(meta.my_points)} points`
                  : 'You are not ranked in this view yet'}
              </p>
            )}
          </div>

          {loading ? (
            <div className="mt-4 space-y-3" aria-hidden="true">
              {Array.from({ length: 5 }, (_, index) => (
                <div
                  className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white"
                  key={index}
                />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <h2 className="text-lg font-bold text-slate-950">No ranked students yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                Points from uploaded notes, received ratings and fulfilled requests appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-4 hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <caption className="sr-only">
                    {`${scopeText} leaderboard for ${periodLabel(filters.period)}`}
                  </caption>
                  <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3" scope="col">Rank</th>
                      <th className="px-5 py-3" scope="col">Student</th>
                      <th className="px-5 py-3" scope="col">Department</th>
                      <th className="px-5 py-3" scope="col">Notes</th>
                      <th className="px-5 py-3" scope="col">Badges</th>
                      <th className="px-5 py-3 text-right" scope="col">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {entries.map((entry) => (
                      <tr className={rowClass(entry)} key={entry.user?.id ?? entry.rank}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2">
                            <span className="grid h-8 min-w-8 place-items-center rounded-full bg-slate-100 px-2 text-xs font-bold text-slate-700">
                              #{entry.rank}
                            </span>
                            {Number(entry.rank) <= 5 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                                Top 5
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-semibold text-slate-950">
                            {entry.user?.name || 'Unknown student'}
                          </p>
                          {entry.is_me && (
                            <span className="text-xs font-bold text-indigo-600">You</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-slate-600">
                          {departmentLabel(entry.department)}
                        </td>
                        <td className="px-5 py-3 text-slate-600">
                          {formatNumber(entry.notes_count)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {(entry.badges ?? []).length === 0 ? (
                              <span className="text-xs text-slate-500">None yet</span>
                            ) : (
                              entry.badges.map((badge) => (
                                <BadgeChip badge={badge} compact key={badge.code} />
                              ))
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right font-bold text-slate-950">
                          {formatNumber(entry.points)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul aria-label="Ranked students" className="mt-4 grid gap-3 md:hidden">
                {entries.map((entry) => (
                  <li
                    className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${rowClass(entry)}`}
                    key={entry.user?.id ?? entry.rank}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                          #{entry.rank}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-950">
                            {entry.user?.name || 'Unknown student'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {departmentLabel(entry.department)}
                          </p>
                        </div>
                      </div>
                      <p className="text-right font-bold text-slate-950">
                        {formatNumber(entry.points)}
                        <span className="block text-[11px] font-medium text-slate-500">points</span>
                      </p>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {Number(entry.rank) <= 5 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                          Top 5
                        </span>
                      )}
                      {entry.is_me && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-indigo-700">
                          You
                        </span>
                      )}
                      <span className="text-xs text-slate-500">
                        {formatNumber(entry.notes_count)} original notes
                      </span>
                    </div>
                    {(entry.badges ?? []).length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {entry.badges.map((badge) => (
                          <BadgeChip badge={badge} compact key={badge.code} />
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>

              <div className="mt-4 rounded-3xl border border-slate-200 bg-white shadow-sm">
                <Pagination
                  loading={loading}
                  meta={meta}
                  onPageChange={(page) => updateFilters({ page }, { resetPage: false })}
                  page={filters.page}
                />
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}

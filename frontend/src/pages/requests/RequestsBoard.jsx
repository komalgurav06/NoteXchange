import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { fetchDepartments } from '../../api/departments'
import {
  fetchMyRequests,
  fetchMyUpvotedRequests,
  fetchRequests,
} from '../../api/requests'
import { fetchSubjects } from '../../api/subjects'
import Alert from '../../components/Alert'
import FilterChip from '../../components/notes/FilterChip'
import Pagination from '../../components/Pagination'
import CreateRequestDialog from '../../components/requests/CreateRequestDialog'
import RequestCard from '../../components/requests/RequestCard'
import RequestSkeleton from '../../components/requests/RequestSkeleton'
import { messageForError } from '../../utils/errors'
import { departmentLabel } from '../../utils/format'
import { isObjectId, parsePage } from '../../utils/notes'
import {
  isRequestSort,
  isRequestStatus,
  REQUEST_SORT_OPTIONS,
  REQUEST_STATUS_OPTIONS,
} from '../../utils/requests'
import { fieldClass, primaryButtonClass } from '../../utils/styles'

const EMPTY_META = { current_page: 1, last_page: 1, per_page: 20, total: 0 }
const VIEWS = ['all', 'mine', 'upvoted']

function readFilters(searchParams) {
  const status = searchParams.get('status') ?? 'open'
  const sort = searchParams.get('sort') ?? 'upvotes'
  const view = searchParams.get('view') ?? 'all'
  const departmentId = searchParams.get('department_id') ?? ''
  const semesterId = searchParams.get('semester_id') ?? ''
  const subjectId = searchParams.get('subject_id') ?? ''

  return {
    department_id: isObjectId(departmentId) ? departmentId : '',
    semester_id: isObjectId(semesterId) ? semesterId : '',
    subject_id: isObjectId(subjectId) ? subjectId : '',
    status: isRequestStatus(status) ? status : 'open',
    sort: isRequestSort(sort) ? sort : 'upvotes',
    view: VIEWS.includes(view) ? view : 'all',
    page: parsePage(searchParams.get('page')),
  }
}

function viewLabel(view) {
  if (view === 'mine') {
    return 'My requests'
  }

  if (view === 'upvoted') {
    return 'Requests I upvoted'
  }

  return 'All requests'
}

export default function RequestsBoard() {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const filters = useMemo(() => readFilters(searchParams), [searchParams])

  const [departments, setDepartments] = useState([])
  const [departmentsError, setDepartmentsError] = useState('')
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [subjects, setSubjects] = useState([])
  const [subjectsError, setSubjectsError] = useState('')
  const [subjectsLoading, setSubjectsLoading] = useState(false)
  const [requests, setRequests] = useState([])
  const [meta, setMeta] = useState(EMPTY_META)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)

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
    let active = true

    fetchDepartments()
      .then((response) => {
        if (active) {
          setDepartments(response?.departments ?? [])
          setDepartmentsError('')
        }
      })
      .catch((loadError) => {
        if (active) {
          setDepartmentsError(
            messageForError(loadError, 'Departments could not be loaded.'),
          )
        }
      })
      .finally(() => {
        if (active) {
          setDepartmentsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!filters.department_id || !filters.semester_id) {
      setSubjects([])
      setSubjectsError('')
      setSubjectsLoading(false)
      return undefined
    }

    let active = true

    setSubjectsLoading(true)
    setSubjectsError('')

    fetchSubjects({
      department_id: filters.department_id,
      semester_id: filters.semester_id,
    })
      .then((response) => {
        if (active) {
          setSubjects(response?.data ?? [])
        }
      })
      .catch((loadError) => {
        if (active) {
          setSubjects([])
          setSubjectsError(messageForError(loadError, 'Subjects could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setSubjectsLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [filters.department_id, filters.semester_id])

  useEffect(() => {
    const controller = new AbortController()
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId

    setLoading(true)
    setError('')

    let loader = fetchRequests
    let params = {
      department_id: filters.department_id || undefined,
      semester_id: filters.semester_id || undefined,
      subject_id: filters.subject_id || undefined,
      status: filters.status,
      sort: filters.sort,
      page: filters.page,
    }

    if (filters.view === 'mine') {
      loader = fetchMyRequests
      params = { sort: filters.sort, page: filters.page }
    } else if (filters.view === 'upvoted') {
      loader = fetchMyUpvotedRequests
      params = { page: filters.page }
    }

    loader(params, { signal: controller.signal })
      .then((response) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setRequests(Array.isArray(response?.data) ? response.data : [])
        setMeta(response?.meta ?? { ...EMPTY_META, current_page: filters.page })
      })
      .catch((loadError) => {
        if (loadError?.name === 'AbortError' || requestId !== requestIdRef.current) {
          return
        }

        setRequests([])
        setError(
          loadError instanceof ApiError && loadError.status === 422
            ? 'Some filters are invalid. Clear the filters and try again.'
            : messageForError(loadError, 'Requests could not be loaded. Please try again.'),
        )
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [filters, reloadKey])

  const selectedDepartment = departments.find(
    (department) => department.id === filters.department_id,
  )
  const semesters = selectedDepartment?.semesters ?? []
  const selectedSemester = semesters.find(
    (semester) => semester.id === filters.semester_id,
  )
  const selectedSubject = subjects.find((subject) => subject.id === filters.subject_id)

  const chips = []

  if (filters.view !== 'all') {
    chips.push({
      key: 'view',
      label: viewLabel(filters.view),
      onRemove: () => updateFilters({ view: null }),
    })
  }

  if (filters.department_id) {
    chips.push({
      key: 'department_id',
      label: `Department: ${
        selectedDepartment?.code ?? selectedDepartment?.name ?? 'Selected'
      }`,
      onRemove: () =>
        updateFilters({
          department_id: null,
          semester_id: null,
          subject_id: null,
        }),
    })
  }

  if (filters.semester_id) {
    chips.push({
      key: 'semester_id',
      label: `Semester: ${selectedSemester?.label ?? selectedSemester?.number ?? 'Selected'}`,
      onRemove: () => updateFilters({ semester_id: null, subject_id: null }),
    })
  }

  if (filters.subject_id) {
    chips.push({
      key: 'subject_id',
      label: `Subject: ${selectedSubject?.name ?? 'Selected'}`,
      onRemove: () => updateFilters({ subject_id: null }),
    })
  }

  if (filters.status !== 'open') {
    chips.push({
      key: 'status',
      label: `Status: ${
        REQUEST_STATUS_OPTIONS.find((option) => option.value === filters.status)?.label
      }`,
      onRemove: () => updateFilters({ status: null }),
    })
  }

  if (filters.sort !== 'upvotes') {
    chips.push({
      key: 'sort',
      label: `Sort: ${
        REQUEST_SORT_OPTIONS.find((option) => option.value === filters.sort)?.label
      }`,
      onRemove: () => updateFilters({ sort: null }),
    })
  }

  function updateRequest(patch) {
    if (!patch?.id) {
      return
    }

    setRequests((current) =>
      current.map((item) => (item.id === patch.id ? { ...item, ...patch } : item)),
    )
  }

  function clearAll() {
    setSearchParams(new URLSearchParams())
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Notes request board
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Ask for the notes you need
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Browse open requests, upvote the ones you need too, or submit a new request.
          </p>
        </div>
        <button
          className={primaryButtonClass}
          onClick={() => setCreateOpen(true)}
          type="button"
        >
          Request notes
        </button>
      </div>

      {location.state?.notice && (
        <div className="mt-5">
          <Alert variant="success">{location.state.notice}</Alert>
        </div>
      )}

      <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap gap-2" aria-label="Request list scope">
          {VIEWS.map((view) => (
            <button
              aria-pressed={filters.view === view}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                filters.view === view
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
              key={view}
              onClick={() => updateFilters({ view: view === 'all' ? null : view })}
              type="button"
            >
              {viewLabel(view)}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="request-filter-department"
            >
              Department
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              disabled={departmentsLoading}
              id="request-filter-department"
              onChange={(event) =>
                updateFilters({
                  department_id: event.target.value || null,
                  semester_id: null,
                  subject_id: null,
                })
              }
              value={filters.department_id}
            >
              <option value="">
                {departmentsLoading ? 'Loading...' : 'All departments'}
              </option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {departmentLabel(department)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="request-filter-semester"
            >
              Semester
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              disabled={!filters.department_id}
              id="request-filter-semester"
              onChange={(event) =>
                updateFilters({
                  semester_id: event.target.value || null,
                  subject_id: null,
                })
              }
              value={filters.semester_id}
            >
              <option value="">
                {filters.department_id ? 'All semesters' : 'Select department first'}
              </option>
              {semesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  {semester.label || `Semester ${semester.number}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="request-filter-subject"
            >
              Subject
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              disabled={!filters.department_id || !filters.semester_id || subjectsLoading}
              id="request-filter-subject"
              onChange={(event) =>
                updateFilters({ subject_id: event.target.value || null })
              }
              value={filters.subject_id}
            >
              <option value="">
                {subjectsLoading
                  ? 'Loading subjects...'
                  : filters.department_id && filters.semester_id
                    ? 'All subjects'
                    : 'Select department and semester'}
              </option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="request-filter-status"
            >
              Status
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              id="request-filter-status"
              onChange={(event) =>
                updateFilters({ status: event.target.value === 'open' ? null : event.target.value })
              }
              value={filters.status}
            >
              {REQUEST_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-slate-800"
              htmlFor="request-filter-sort"
            >
              Sort by
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              id="request-filter-sort"
              onChange={(event) =>
                updateFilters({
                  sort: event.target.value === 'upvotes' ? null : event.target.value,
                })
              }
              value={filters.sort}
            >
              {REQUEST_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {subjectsError && (
          <div className="mt-4">
            <Alert variant="warning">{subjectsError}</Alert>
          </div>
        )}
        {departmentsError && (
          <div className="mt-4">
            <Alert variant="warning">{departmentsError}</Alert>
          </div>
        )}

        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            {chips.map((chip) => (
              <FilterChip key={chip.key} label={chip.label} onRemove={chip.onRemove} />
            ))}
            <button
              className="rounded-full px-2.5 py-1 text-xs font-semibold text-slate-500 underline-offset-4 transition hover:text-slate-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              onClick={clearAll}
              type="button"
            >
              Clear all
            </button>
          </div>
        )}
      </section>

      <section aria-live="polite" className="mt-6">
        {loading && (
          <>
            <p className="sr-only" role="status">
              Loading requests...
            </p>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <RequestSkeleton key={item} />
              ))}
            </div>
          </>
        )}

        {!loading && error && (
          <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center" role="alert">
            <p className="text-sm font-medium text-rose-800">{error}</p>
            <button
              className="mt-4 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
              onClick={() => setReloadKey((value) => value + 1)}
              type="button"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && requests.length === 0 && (
          <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
            <h2 className="text-lg font-bold text-slate-950">
              No requests yet. Be the first to request notes.
            </h2>
            <button
              className={`${primaryButtonClass} mt-5`}
              onClick={() => setCreateOpen(true)}
              type="button"
            >
              Request notes
            </button>
          </div>
        )}

        {!loading && !error && requests.length > 0 && (
          <>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {requests.map((request) => (
                <RequestCard
                  key={request.id}
                  onRefresh={() => setReloadKey((value) => value + 1)}
                  onUpdate={updateRequest}
                  request={request}
                />
              ))}
            </div>
            <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <Pagination
                loading={loading}
                meta={meta}
                onPageChange={(nextPage) =>
                  updateFilters(
                    { page: nextPage > 1 ? nextPage : null },
                    { resetPage: false },
                  )
                }
                page={filters.page}
              />
            </div>
          </>
        )}
      </section>

      <CreateRequestDialog
        departments={departments}
        departmentsLoading={departmentsLoading}
        onClose={() => setCreateOpen(false)}
        onCreated={() => setReloadKey((value) => value + 1)}
        open={createOpen}
      />
    </div>
  )
}

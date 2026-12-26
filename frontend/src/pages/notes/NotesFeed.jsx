import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchDepartments } from '../../api/departments'
import { ApiError } from '../../api/client'
import { fetchNotes } from '../../api/notes'
import { fetchSubjects } from '../../api/subjects'
import Alert from '../../components/Alert'
import Pagination from '../../components/Pagination'
import NoteCard from '../../components/notes/NoteCard'
import NoteSkeleton from '../../components/notes/NoteSkeleton'
import FilterChip from '../../components/notes/FilterChip'
import {
  MATERIAL_TYPES,
  SORT_OPTIONS,
  isObjectId,
  materialTypeLabel,
  parsePage,
} from '../../utils/notes'
import { messageForError } from '../../utils/errors'
import { fieldClass, primaryButtonClass } from '../../utils/styles'

const EMPTY_META = { current_page: 1, per_page: 20, total: 0, last_page: 1 }
const VALID_SORTS = SORT_OPTIONS.map((item) => item.value)
const VALID_MATERIAL_TYPES = MATERIAL_TYPES.map((item) => item.value)

function readFilters(searchParams) {
  const sort = searchParams.get('sort') ?? 'newest'
  const materialType = searchParams.get('material_type') ?? ''
  const departmentId = searchParams.get('department_id') ?? ''
  const semesterId = searchParams.get('semester_id') ?? ''
  const subjectId = searchParams.get('subject_id') ?? ''

  return {
    q: (searchParams.get('q') ?? '').slice(0, 100),
    department_id: isObjectId(departmentId) ? departmentId : '',
    semester_id: isObjectId(semesterId) ? semesterId : '',
    subject_id: isObjectId(subjectId) ? subjectId : '',
    material_type: VALID_MATERIAL_TYPES.includes(materialType) ? materialType : '',
    sort: VALID_SORTS.includes(sort) ? sort : 'newest',
    page: parsePage(searchParams.get('page')),
  }
}

export default function NotesFeed() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => readFilters(searchParams), [searchParams])

  const [departments, setDepartments] = useState([])
  const [departmentsError, setDepartmentsError] = useState('')
  const [departmentsLoading, setDepartmentsLoading] = useState(true)
  const [subjects, setSubjects] = useState([])
  const [subjectsLoading, setSubjectsLoading] = useState(false)
  const [subjectsError, setSubjectsError] = useState('')
  const [notes, setNotes] = useState([])
  const [meta, setMeta] = useState(EMPTY_META)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [searchInput, setSearchInput] = useState(filters.q)

  const requestIdRef = useRef(0)
  const lastUrlQueryRef = useRef(filters.q)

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
    if (filters.q !== lastUrlQueryRef.current) {
      lastUrlQueryRef.current = filters.q
      setSearchInput(filters.q)
    }
  }, [filters.q])

  useEffect(() => {
    if (filters.q === searchInput.trim().slice(0, 100)) {
      return undefined
    }

    const timeout = window.setTimeout(() => {
      updateFilters({ q: searchInput.trim().slice(0, 100), page: 1 })
    }, 350)

    return () => window.clearTimeout(timeout)
  }, [searchInput, filters.q, updateFilters])

  useEffect(() => {
    if (!filters.department_id || !filters.semester_id) {
      setSubjects([])
      setSubjectsError('')
      setSubjectsLoading(false)
      return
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
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId

    setLoading(true)
    setError('')

    fetchNotes({
      department_id: filters.department_id || undefined,
      semester_id: filters.semester_id || undefined,
      subject_id: filters.subject_id || undefined,
      material_type: filters.material_type || undefined,
      q: filters.q.trim() || undefined,
      sort: filters.sort,
      page: filters.page,
    })
      .then((response) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setNotes(response?.data ?? [])
        setMeta(response?.meta ?? { ...EMPTY_META, current_page: filters.page })
      })
      .catch((loadError) => {
        if (requestId !== requestIdRef.current) {
          return
        }

        setNotes([])
        setError(
          loadError instanceof ApiError && loadError.status === 422
            ? 'Some filters are invalid. Clear the filters and try again.'
            : messageForError(loadError, 'Notes could not be loaded. Please try again.'),
        )
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setLoading(false)
        }
      })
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

  if (filters.q) {
    chips.push({
      key: 'q',
      label: `Search: ${filters.q}`,
      onRemove: () => {
        setSearchInput('')
        updateFilters({ q: null })
      },
    })
  }

  if (filters.department_id) {
    chips.push({
      key: 'department_id',
      label: `Department: ${selectedDepartment?.code ?? selectedDepartment?.name ?? 'Selected'}`,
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

  if (filters.material_type) {
    chips.push({
      key: 'material_type',
      label: `Type: ${materialTypeLabel(filters.material_type)}`,
      onRemove: () => updateFilters({ material_type: null }),
    })
  }

  if (filters.sort !== 'newest') {
    chips.push({
      key: 'sort',
      label: `Sort: ${SORT_OPTIONS.find((item) => item.value === filters.sort)?.label}`,
      onRemove: () => updateFilters({ sort: null }),
    })
  }

  function clearAll() {
    setSearchInput('')
    setSearchParams(new URLSearchParams())
  }

  const requestSearch = useMemo(() => {
    const params = new URLSearchParams()

    if (filters.q) {
      params.set('q', filters.q)
    }

    if (filters.department_id) {
      params.set('department_id', filters.department_id)
    }

    if (filters.semester_id) {
      params.set('semester_id', filters.semester_id)
    }

    if (filters.subject_id) {
      params.set('subject_id', filters.subject_id)
    }

    const query = params.toString()

    return query ? `/requests?${query}` : '/requests'
  }, [filters.department_id, filters.q, filters.semester_id, filters.subject_id])

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">
            Notes library
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg">
            Find exam-ready notes
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-fg-secondary">
            Search by title, subject or tag, then filter by department, semester,
            subject and material type.
          </p>
        </div>

        <Link className={primaryButtonClass} to="/notes/new">
          Upload notes
        </Link>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <section className="nx-card p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div className="xl:col-span-2">
            <label className="block text-sm font-semibold text-fg" htmlFor="note-search">
              Search notes
            </label>
            <input
              className={`mt-1.5 ${fieldClass(false)}`}
              id="note-search"
              maxLength={100}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Title, subject or tag"
              type="search"
              value={searchInput}
            />
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-fg"
              htmlFor="filter-department"
            >
              Department
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              disabled={departmentsLoading}
              id="filter-department"
              onChange={(event) =>
                updateFilters({
                  department_id: event.target.value || null,
                  semester_id: null,
                  subject_id: null,
                })
              }
              value={filters.department_id}
            >
              <option value="">All departments</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name} ({department.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-fg"
              htmlFor="filter-semester"
            >
              Semester
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              disabled={!filters.department_id}
              id="filter-semester"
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
              className="block text-sm font-semibold text-fg"
              htmlFor="filter-subject"
            >
              Subject
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              disabled={!filters.department_id || !filters.semester_id || subjectsLoading}
              id="filter-subject"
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
              className="block text-sm font-semibold text-fg"
              htmlFor="filter-material"
            >
              Material type
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              id="filter-material"
              onChange={(event) =>
                updateFilters({ material_type: event.target.value || null })
              }
              value={filters.material_type}
            >
              <option value="">All types</option>
              {MATERIAL_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-fg" htmlFor="filter-sort">
              Sort by
            </label>
            <select
              className={`mt-1.5 ${fieldClass(false)}`}
              id="filter-sort"
              onChange={(event) =>
                updateFilters({ sort: event.target.value === 'newest' ? null : event.target.value })
              }
              value={filters.sort}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {subjectsError && <Alert className="mt-4" variant="warning">{subjectsError}</Alert>}
        {departmentsError && (
          <Alert className="mt-4" variant="warning">
            {departmentsError}
          </Alert>
        )}

        {chips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {chips.map((chip) => (
              <FilterChip key={chip.key} label={chip.label} onRemove={chip.onRemove} />
            ))}
            <button
              className="rounded-full px-2.5 py-1 text-xs font-semibold text-fg-muted underline-offset-4 transition hover:text-fg hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              onClick={clearAll}
              type="button"
            >
              Clear all
            </button>
          </div>
        )}
          </section>
        </aside>

        <section aria-live="polite">
        {loading && (
          <>
            <p className="sr-only" role="status">
              Loading notes...
            </p>
            <div className="nx-notes-grid">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <NoteSkeleton key={item} />
              ))}
            </div>
          </>
        )}

        {!loading && error && (
          <div className="rounded-3xl border border-danger-soft bg-danger-soft p-8 text-center" role="alert">
            <p className="text-sm font-medium text-danger">{error}</p>
            <button
              className="mt-4 rounded-xl border border-danger bg-surface-card px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-danger-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-danger"
              onClick={() => setReloadKey((value) => value + 1)}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && notes.length === 0 && (
          <div className="rounded-3xl border border-line bg-surface-card px-6 py-16 text-center shadow-sm">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <svg
                aria-hidden="true"
                className="h-7 w-7"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            </span>
            <h2 className="mt-4 text-lg font-bold text-fg">No notes found</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-fg-secondary">
              Try removing a filter or searching for a different subject.
            </p>
            <p className="mt-5 text-sm font-semibold text-fg">
              Can't find what you need?{' '}
              <Link
                className="font-semibold text-brand-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                to={requestSearch}
              >
                Request these notes
              </Link>
            </p>
            {chips.length > 0 && (
              <button
                className="mt-5 rounded-xl border border-line-strong bg-surface-card px-4 py-2.5 text-sm font-semibold text-fg transition hover:bg-surface-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
                onClick={clearAll}
                type="button"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}

        {!loading && !error && notes.length > 0 && (
          <>
            <div className="nx-notes-grid">
              {notes.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>
            <div className="mt-6 overflow-hidden rounded-3xl border border-line bg-surface-card shadow-sm">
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
      </div>
    </div>
  )
}

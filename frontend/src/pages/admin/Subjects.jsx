import { useEffect, useState } from 'react'
import { fetchAdminSubjects } from '../../api/admin'
import { fetchDepartments } from '../../api/departments'
import Alert from '../../components/Alert'
import Pagination from '../../components/Pagination'
import {
  Badge,
  Card,
  Chip,
  EmptyState,
  PageContainer,
  PageHeader,
  Skeleton,
} from '../../components/ui'
import { messageForError } from '../../utils/errors'
import { formatDate } from '../../utils/notes'
import {
  compactButtonClass,
  compactDangerButtonClass,
  compactPrimaryButtonClass,
  fieldClass,
  filterChipClass,
  primaryButtonClass,
  secondaryButtonClass,
  textButtonClass,
} from '../../utils/styles'
import ApproveSubjectModal from './ApproveSubjectModal'
import RejectSubjectModal from './RejectSubjectModal'
import SubjectFormModal from './SubjectFormModal'

const EMPTY_META = {
  current_page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
}

function suggestionBadgeClass(status) {
  if (status === 'approved') {
    return 'border-transparent bg-success-soft text-success'
  }

  if (status === 'rejected') {
    return 'border-transparent bg-danger-soft text-danger'
  }

  return 'border-transparent bg-warning-soft text-warning'
}

export default function Subjects() {
  const [tab, setTab] = useState('subjects')
  const [departments, setDepartments] = useState([])
  const [departmentsError, setDepartmentsError] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [isActive, setIsActive] = useState('')
  const [suggestionStatus, setSuggestionStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [subjects, setSubjects] = useState([])
  const [meta, setMeta] = useState(EMPTY_META)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [pendingCount, setPendingCount] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const [editSubject, setEditSubject] = useState(null)
  const [approveTarget, setApproveTarget] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)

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

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim())
    }, 350)

    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    let active = true

    fetchAdminSubjects({ suggestion_status: 'pending', page: 1 })
      .then((response) => {
        if (active) {
          setPendingCount(Number(response?.meta?.total ?? 0))
        }
      })
      .catch(() => {
        if (active) {
          setPendingCount(0)
        }
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

    const params = {
      department_id: departmentId,
      semester_id: semesterId,
      q: search,
      page,
    }

    if (tab === 'subjects') {
      params.is_active = isActive
    } else {
      params.suggestion_status = suggestionStatus
    }

    fetchAdminSubjects(params)
      .then((response) => {
        if (active) {
          setSubjects(response?.data ?? [])
          setMeta(response?.meta ?? { ...EMPTY_META, current_page: page })
        }
      })
      .catch((loadError) => {
        if (active) {
          setSubjects([])
          setMeta({ ...EMPTY_META, current_page: page })
          setError(messageForError(loadError, 'Subjects could not be loaded.'))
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
  }, [tab, departmentId, semesterId, isActive, suggestionStatus, search, page, reloadKey])

  const departmentMap = new Map(
    departments.map((department) => [department.id, department]),
  )

  function departmentName(id) {
    const department = departmentMap.get(id)

    return department ? `${department.name} (${department.code})` : 'Unknown department'
  }

  function semesterName(id) {
    for (const department of departments) {
      const semester = (department.semesters ?? []).find((item) => item.id === id)

      if (semester) {
        return semester.label || `Semester ${semester.number}`
      }
    }

    return 'Unknown semester'
  }

  const selectedDepartment = departmentMap.get(departmentId)
  const semesterOptions = selectedDepartment?.semesters ?? []
  const total = meta.total ?? 0

  function switchTab(nextTab) {
    setTab(nextTab)
    setPage(1)
    setNotice('')
  }

  function resetFilters() {
    setSearchInput('')
    setSearch('')
    setDepartmentId('')
    setSemesterId('')
    setIsActive('')
    setSuggestionStatus('pending')
    setPage(1)
  }

  function handleSaved(message) {
    setCreateOpen(false)
    setEditSubject(null)
    setApproveTarget(null)
    setRejectTarget(null)
    setNotice(message)

    if (subjects.length === 1 && page > 1) {
      setPage((value) => value - 1)
    }

    setReloadKey((value) => value + 1)
  }

  const groupedEmpty = tab === 'subjects' ? 'subjects' : 'suggestions'

  return (
    <PageContainer className="space-y-6 px-0" size="admin">
      <PageHeader
        actions={
          <button className={primaryButtonClass} onClick={() => setCreateOpen(true)} type="button">
            Create subject
          </button>
        }
        compact
        description="Maintain the subject list and review suggestions submitted by students."
        eyebrow="Admin panel"
        title="Subject catalog"
      />

      {departmentsError && (
        <Alert variant="warning">
          {departmentsError} Subject placements may show as unknown.
        </Alert>
      )}

      <Card className="nx-panel--flush min-w-0">
        <div className="border-b border-line px-4 sm:px-6">
          <nav aria-label="Subject management" className="nx-tabs gap-2 overflow-x-auto border-b-0">
            <button
              aria-current={tab === 'subjects' ? 'page' : undefined}
              className={`${filterChipClass(tab === 'subjects')} shrink-0 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
              onClick={() => switchTab('subjects')}
              type="button"
            >
              Subjects
            </button>
            <button
              aria-current={tab === 'suggestions' ? 'page' : undefined}
              className={`${filterChipClass(tab === 'suggestions')} inline-flex shrink-0 items-center gap-2 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
              onClick={() => switchTab('suggestions')}
              type="button"
            >
              Suggestions
              {pendingCount > 0 && <Badge tone="warning">{pendingCount}</Badge>}
            </button>
          </nav>
        </div>

        <div className="border-b border-line bg-surface-subtle px-4 py-4 sm:px-6">
          <div className="nx-form-grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="nx-field sm:col-span-2 lg:col-span-1">
              <label className="sr-only" htmlFor="subject-search">
                Search subjects
              </label>
              <input
                className={fieldClass(false)}
                id="subject-search"
                maxLength={100}
                onChange={(event) => {
                  setSearchInput(event.target.value)
                  setPage(1)
                }}
                placeholder="Search code or name"
                type="search"
                value={searchInput}
              />
            </div>

            <div className="nx-field">
              <label className="sr-only" htmlFor="subject-department-filter">
                Filter by department
              </label>
              <select
                className={fieldClass(false)}
                id="subject-department-filter"
                onChange={(event) => {
                  setDepartmentId(event.target.value)
                  setSemesterId('')
                  setPage(1)
                }}
                value={departmentId}
              >
                <option value="">All departments</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="nx-field">
              <label className="sr-only" htmlFor="subject-semester-filter">
                Filter by semester
              </label>
              <select
                className={fieldClass(false)}
                disabled={!departmentId}
                id="subject-semester-filter"
                onChange={(event) => {
                  setSemesterId(event.target.value)
                  setPage(1)
                }}
                value={semesterId}
              >
                <option value="">
                  {departmentId ? 'All semesters' : 'All semesters'}
                </option>
                {semesterOptions.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.label || `Semester ${semester.number}`}
                  </option>
                ))}
              </select>
            </div>

            <div className="nx-field">
              {tab === 'subjects' ? (
                <>
                  <label className="sr-only" htmlFor="subject-active-filter">
                    Filter by status
                  </label>
                  <select
                    className={fieldClass(false)}
                    id="subject-active-filter"
                    onChange={(event) => {
                      setIsActive(event.target.value)
                      setPage(1)
                    }}
                    value={isActive}
                  >
                    <option value="">All statuses</option>
                    <option value="1">Active</option>
                    <option value="0">Inactive</option>
                  </select>
                </>
              ) : (
                <>
                  <label className="sr-only" htmlFor="suggestion-status-filter">
                    Filter suggestions by status
                  </label>
                  <select
                    className={fieldClass(false)}
                    id="suggestion-status-filter"
                    onChange={(event) => {
                      setSuggestionStatus(event.target.value)
                      setPage(1)
                    }}
                    value={suggestionStatus}
                  >
                    <option value="">All suggestions</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="nx-hint">
              {loading
                ? 'Loading...'
                : `${total} ${groupedEmpty === 'subjects' ? 'subject' : 'suggestion'}${total === 1 ? '' : 's'}`}
            </p>
            <button
              className={`${textButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500`}
              onClick={resetFilters}
              type="button"
            >
              Clear filters
            </button>
          </div>
        </div>

        {notice && (
          <div className="px-4 pt-4 sm:px-6">
            <Alert variant="success">{notice}</Alert>
          </div>
        )}

        {loading && (
          <div className="space-y-3 px-4 py-8 sm:px-6" role="status">
            <div className="flex flex-wrap items-center gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-24" />
            </div>
            <p className="text-sm text-fg-secondary">Loading {groupedEmpty}...</p>
          </div>
        )}

        {!loading && error && (
          <div className="px-4 py-12 sm:px-6">
            <Alert variant="error">{error}</Alert>
            <div className="mt-4 text-center">
              <button
                className={secondaryButtonClass}
                onClick={() => setReloadKey((value) => value + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {!loading && !error && subjects.length === 0 && (
          <EmptyState
            className="nx-empty--compact m-4 sm:m-6"
            description="Try clearing the filters or changing the selected tab."
            title={`No ${groupedEmpty} found`}
          />
        )}

        {!loading && !error && subjects.length > 0 && tab === 'subjects' && (
          <>
            <div className="nx-table-wrap">
              <table className="nx-table">
                <thead>
                  <tr>
                    {['Code', 'Subject', 'Placement', 'Status', ''].map((heading) => (
                      <th
                        className="first:pl-6 last:pr-6 last:text-right"
                        key={heading || 'actions'}
                        scope="col"
                      >
                        {heading || <span className="sr-only">Actions</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((subject) => (
                    <tr className="transition hover:bg-surface-subtle" key={subject.id}>
                      <td className="whitespace-nowrap py-4 pl-6 pr-4 font-bold text-fg">
                        {subject.code || '—'}
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-semibold text-fg">{subject.name}</p>
                        {subject.description && (
                          <p className="mt-1 line-clamp-2 max-w-md text-xs text-fg-secondary">
                            {subject.description}
                          </p>
                        )}
                        {subject.suggestion_status && (
                          <Chip className="mt-1.5">Student suggestion</Chip>
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs text-fg-secondary">
                        <p className="font-semibold text-fg">
                          {departmentName(subject.department_id)}
                        </p>
                        <p className="mt-0.5">{semesterName(subject.semester_id)}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <Badge tone={subject.is_active ? 'success' : 'neutral'}>
                          {subject.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                        <button
                          className={`${compactButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                          onClick={() => setEditSubject(subject)}
                          type="button"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="nx-list border-t border-line p-4 md:hidden">
              {subjects.map((subject) => (
                <div className="nx-list-item" key={subject.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-fg">
                        {subject.code || '—'} · {subject.name}
                      </p>
                      <p className="mt-1 text-xs text-fg-muted">
                        {departmentName(subject.department_id)} ·{' '}
                        {semesterName(subject.semester_id)}
                      </p>
                    </div>
                    <Badge tone={subject.is_active ? 'success' : 'neutral'}>
                      {subject.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <button
                    className={`${secondaryButtonClass} mt-3 px-3 py-1.5 text-xs`}
                    onClick={() => setEditSubject(subject)}
                    type="button"
                  >
                    Edit subject
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && !error && subjects.length > 0 && tab === 'suggestions' && (
          <>
            <div className="nx-table-wrap">
              <table className="nx-table">
                <thead>
                  <tr>
                    {['Suggestion', 'Placement', 'Suggested by', 'Status', ''].map(
                      (heading) => (
                        <th
                          className="first:pl-6 last:pr-6 last:text-right"
                          key={heading || 'actions'}
                          scope="col"
                        >
                          {heading || <span className="sr-only">Actions</span>}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((subject) => (
                    <tr className="transition hover:bg-surface-subtle" key={subject.id}>
                      <td className="px-4 py-4 pl-6">
                        <p className="font-semibold text-fg">{subject.name}</p>
                        <p className="mt-1 text-xs text-fg-muted">
                          Suggested {formatDate(subject.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-fg-secondary">
                        <p className="font-semibold text-fg">
                          {departmentName(subject.department_id)}
                        </p>
                        <p className="mt-0.5">{semesterName(subject.semester_id)}</p>
                      </td>
                      <td className="px-4 py-4 text-xs text-fg-secondary">
                        {subject.suggested_by ? (
                          <span title={subject.suggested_by}>
                            Student ID ending {subject.suggested_by.slice(-6)}
                          </span>
                        ) : (
                          'Unknown student'
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`nx-badge capitalize ${suggestionBadgeClass(subject.suggestion_status)}`}
                        >
                          {subject.suggestion_status || 'pending'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                        {subject.suggestion_status === 'pending' && (
                          <div className="nx-toolbar justify-end">
                            <button
                              className={`${compactPrimaryButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                              onClick={() => setApproveTarget(subject)}
                              type="button"
                            >
                              Approve
                            </button>
                            <button
                              className={`${compactDangerButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
                              onClick={() => setRejectTarget(subject)}
                              type="button"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="nx-list border-t border-line p-4 md:hidden">
              {subjects.map((subject) => (
                <div className="nx-list-item" key={subject.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-fg">{subject.name}</p>
                      <p className="mt-1 text-xs text-fg-muted">
                        {departmentName(subject.department_id)} ·{' '}
                        {semesterName(subject.semester_id)}
                      </p>
                      <p className="mt-1 text-xs text-fg-muted">
                        Suggested {formatDate(subject.created_at)}
                      </p>
                    </div>
                    <span
                      className={`nx-badge shrink-0 capitalize ${suggestionBadgeClass(subject.suggestion_status)}`}
                    >
                      {subject.suggestion_status || 'pending'}
                    </span>
                  </div>
                  {subject.suggestion_status === 'pending' && (
                    <div className="nx-toolbar mt-3">
                      <button
                        className={compactPrimaryButtonClass}
                        onClick={() => setApproveTarget(subject)}
                        type="button"
                      >
                        Approve
                      </button>
                      <button
                        className={compactDangerButtonClass}
                        onClick={() => setRejectTarget(subject)}
                        type="button"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && !error && subjects.length > 0 && (
          <Pagination
            loading={loading}
            meta={meta}
            onPageChange={setPage}
            page={page}
          />
        )}
      </Card>

      {createOpen && (
        <SubjectFormModal
          defaultDepartmentId={departmentId}
          defaultSemesterId={semesterId}
          departments={departments}
          mode="create"
          onClose={() => setCreateOpen(false)}
          onSaved={handleSaved}
        />
      )}

      {editSubject && (
        <SubjectFormModal
          departments={departments}
          key={editSubject.id}
          mode="edit"
          onClose={() => setEditSubject(null)}
          onSaved={handleSaved}
          subject={editSubject}
        />
      )}

      {approveTarget && (
        <ApproveSubjectModal
          key={approveTarget.id}
          onClose={() => setApproveTarget(null)}
          onSaved={handleSaved}
          subject={approveTarget}
        />
      )}

      {rejectTarget && (
        <RejectSubjectModal
          key={rejectTarget.id}
          onClose={() => setRejectTarget(null)}
          onSaved={handleSaved}
          subject={rejectTarget}
        />
      )}
    </PageContainer>
  )
}

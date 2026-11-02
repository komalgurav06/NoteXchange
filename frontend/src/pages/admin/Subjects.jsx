import { useEffect, useState } from 'react'
import { fetchAdminSubjects } from '../../api/admin'
import { fetchDepartments } from '../../api/departments'
import Alert from '../../components/Alert'
import Pagination from '../../components/Pagination'
import { messageForError } from '../../utils/errors'
import { formatDate } from '../../utils/notes'
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../../utils/styles'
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
    return 'bg-emerald-50 text-emerald-700'
  }

  if (status === 'rejected') {
    return 'bg-rose-50 text-rose-700'
  }

  return 'bg-amber-50 text-amber-700'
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
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Admin panel
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Subject catalog
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Maintain the subject list and review suggestions submitted by students.
          </p>
        </div>

        <button className={primaryButtonClass} onClick={() => setCreateOpen(true)} type="button">
          Create subject
        </button>
      </div>

      {departmentsError && (
        <Alert className="mt-5" variant="warning">
          {departmentsError} Subject placements may show as unknown.
        </Alert>
      )}

      <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 sm:px-6">
          <nav aria-label="Subject management" className="-mb-px flex gap-1 overflow-x-auto">
            <button
              aria-current={tab === 'subjects' ? 'page' : undefined}
              className={`shrink-0 border-b-2 px-3 py-3.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600 ${
                tab === 'subjects'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
              }`}
              onClick={() => switchTab('subjects')}
              type="button"
            >
              Subjects
            </button>
            <button
              aria-current={tab === 'suggestions' ? 'page' : undefined}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600 ${
                tab === 'suggestions'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
              }`}
              onClick={() => switchTab('suggestions')}
              type="button"
            >
              Suggestions
              {pendingCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                  {pendingCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        <div className="border-b border-slate-200 bg-slate-50/70 px-4 py-4 sm:px-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2 lg:col-span-1">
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

            <div>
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

            <div>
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

            <div>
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
            <p className="text-xs text-slate-500">
              {loading
                ? 'Loading...'
                : `${total} ${groupedEmpty === 'subjects' ? 'subject' : 'suggestion'}${total === 1 ? '' : 's'}`}
            </p>
            <button
              className="rounded-lg px-2 py-1 text-xs font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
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
          <div className="flex items-center justify-center gap-3 px-4 py-16 text-sm text-slate-600" role="status">
            <span
              aria-hidden="true"
              className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
            />
            Loading {groupedEmpty}...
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
          <div className="px-4 py-16 text-center sm:px-6">
            <h2 className="text-lg font-bold text-slate-950">No {groupedEmpty} found</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              Try clearing the filters or changing the selected tab.
            </p>
          </div>
        )}

        {!loading && !error && subjects.length > 0 && tab === 'subjects' && (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    {['Code', 'Subject', 'Placement', 'Status', ''].map((heading) => (
                      <th
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 first:pl-6 last:pr-6 last:text-right"
                        key={heading || 'actions'}
                        scope="col"
                      >
                        {heading || <span className="sr-only">Actions</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((subject) => (
                    <tr className="transition hover:bg-slate-50/70" key={subject.id}>
                      <td className="whitespace-nowrap py-4 pl-6 pr-4 text-sm font-bold text-slate-950">
                        {subject.code || '—'}
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-semibold text-slate-900">
                          {subject.name}
                        </p>
                        {subject.description && (
                          <p className="mt-1 line-clamp-2 max-w-md text-xs text-slate-500">
                            {subject.description}
                          </p>
                        )}
                        {subject.suggestion_status && (
                          <span className="mt-1.5 inline-flex rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                            Student suggestion
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">
                          {departmentName(subject.department_id)}
                        </p>
                        <p className="mt-0.5">{semesterName(subject.semester_id)}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            subject.is_active
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {subject.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                        <button
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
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

            <div className="divide-y divide-slate-100 md:hidden">
              {subjects.map((subject) => (
                <div className="px-4 py-4" key={subject.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-950">
                        {subject.code || '—'} · {subject.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {departmentName(subject.department_id)} ·{' '}
                        {semesterName(subject.semester_id)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                        subject.is_active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {subject.is_active ? 'Active' : 'Inactive'}
                    </span>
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
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    {['Suggestion', 'Placement', 'Suggested by', 'Status', ''].map(
                      (heading) => (
                        <th
                          className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 first:pl-6 last:pr-6 last:text-right"
                          key={heading || 'actions'}
                          scope="col"
                        >
                          {heading || <span className="sr-only">Actions</span>}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((subject) => (
                    <tr className="transition hover:bg-slate-50/70" key={subject.id}>
                      <td className="px-4 py-4 pl-6">
                        <p className="text-sm font-semibold text-slate-900">
                          {subject.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Suggested {formatDate(subject.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800">
                          {departmentName(subject.department_id)}
                        </p>
                        <p className="mt-0.5">{semesterName(subject.semester_id)}</p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-600">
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
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${suggestionBadgeClass(subject.suggestion_status)}`}
                        >
                          {subject.suggestion_status || 'pending'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                        {subject.suggestion_status === 'pending' && (
                          <div className="flex justify-end gap-2">
                            <button
                              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                              onClick={() => setApproveTarget(subject)}
                              type="button"
                            >
                              Approve
                            </button>
                            <button
                              className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2"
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

            <div className="divide-y divide-slate-100 md:hidden">
              {subjects.map((subject) => (
                <div className="px-4 py-4" key={subject.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-950">{subject.name}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {departmentName(subject.department_id)} ·{' '}
                        {semesterName(subject.semester_id)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Suggested {formatDate(subject.created_at)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${suggestionBadgeClass(subject.suggestion_status)}`}
                    >
                      {subject.suggestion_status || 'pending'}
                    </span>
                  </div>
                  {subject.suggestion_status === 'pending' && (
                    <div className="mt-3 flex gap-2">
                      <button
                        className={`${primaryButtonClass} px-3 py-1.5 text-xs`}
                        onClick={() => setApproveTarget(subject)}
                        type="button"
                      >
                        Approve
                      </button>
                      <button
                        className="rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2"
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
      </div>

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
    </div>
  )
}

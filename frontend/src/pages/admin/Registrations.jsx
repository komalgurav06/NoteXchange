import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchRegistrations } from '../../api/admin'
import { ApiError } from '../../api/client'
import StatusBadge from '../../components/StatusBadge'
import { departmentLabel, formatDateTime, semesterLabel } from '../../utils/format'
import RegistrationModal from './RegistrationModal'

const STATUS_TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' },
]

const SUCCESS_MESSAGES = {
  approve: 'Registration approved successfully.',
  reject: 'Registration rejected.',
  suspend: 'Student suspended.',
  reactivate: 'Student reactivated.',
}

const EMPTY_META = {
  current_page: 1,
  per_page: 20,
  total: 0,
  last_page: 1,
}

function parsePage(value) {
  const parsed = Number.parseInt(value ?? '1', 10)

  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
}

export default function Registrations() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedStatus = searchParams.get('status')
  const status = STATUS_TABS.some((tab) => tab.value === requestedStatus)
    ? requestedStatus
    : 'pending'
  const page = parsePage(searchParams.get('page'))

  const [registrations, setRegistrations] = useState([])
  const [meta, setMeta] = useState(EMPTY_META)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState(null)

  const requestIdRef = useRef(0)

  const loadList = useCallback(async () => {
    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId

    setLoading(true)
    setError('')

    try {
      const response = await fetchRegistrations({ status, page })

      if (requestId !== requestIdRef.current) {
        return
      }

      setRegistrations(response?.data ?? [])
      setMeta(response?.meta ?? { ...EMPTY_META, current_page: page })
    } catch (loadError) {
      if (requestId !== requestIdRef.current) {
        return
      }

      if (loadError instanceof ApiError) {
        if (loadError.status === 401) {
          setError('Your session has expired. Please log in again.')
        } else if (loadError.status === 403) {
          setError('You do not have permission to view registrations.')
        } else if (loadError.status === 0) {
          setError('Unable to reach the server. Check your connection and try again.')
        } else {
          setError(
            loadError.message ||
              'Registrations could not be loaded. Please try again.',
          )
        }
      } else {
        setError('Registrations could not be loaded. Please try again.')
      }
      setRegistrations([])
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false)
      }
    }
  }, [status, page])

  useEffect(() => {
    loadList()
  }, [loadList])

  function updateParams({ nextStatus = status, nextPage = page }) {
    const params = new URLSearchParams(searchParams)
    params.set('status', nextStatus)

    if (nextPage > 1) {
      params.set('page', String(nextPage))
    } else {
      params.delete('page')
    }

    setNotice('')
    setSelected(null)
    setSearchParams(params)
  }

  const handleActionSuccess = useCallback(
    async (action) => {
      setSelected(null)

      if (registrations.length === 1 && page > 1) {
        const params = new URLSearchParams(searchParams)
        const nextPage = page - 1

        params.set('status', status)

        if (nextPage > 1) {
          params.set('page', String(nextPage))
        } else {
          params.delete('page')
        }

        setSearchParams(params)
      } else {
        await loadList()
      }

      setNotice(SUCCESS_MESSAGES[action] ?? 'Registration updated.')
    },
    [loadList, page, registrations.length, searchParams, setSearchParams, status],
  )

  const handleConflict = useCallback(() => {
    loadList()
  }, [loadList])

  const lastPage = meta.last_page || 1
  const total = meta.total || 0

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Admin panel
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Student registrations
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Review pending accounts, verify college ID cards and manage student access.
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {STATUS_TABS.find((tab) => tab.value === status)?.label}
          </span>
          <span className="text-2xl font-black text-slate-950">{total}</span>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 sm:px-6">
          <nav
            aria-label="Registration status"
            className="-mb-px flex gap-1 overflow-x-auto"
          >
            {STATUS_TABS.map((tab) => {
              const active = tab.value === status

              return (
                <button
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 border-b-2 px-3 py-3.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600 ${
                    active
                      ? 'border-indigo-600 text-indigo-700'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                  }`}
                  key={tab.value}
                  onClick={() => updateParams({ nextStatus: tab.value, nextPage: 1 })}
                  type="button"
                >
                  {tab.label}
                </button>
              )
            })}
          </nav>
        </div>

        {notice && (
          <div className="mx-4 mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 sm:mx-6">
            <p aria-live="polite" role="status">
              {notice}
            </p>
          </div>
        )}

        {loading && (
          <div
            className="flex items-center justify-center gap-3 px-4 py-16 text-sm text-slate-600"
            role="status"
          >
            <span
              aria-hidden="true"
              className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
            />
            Loading registrations...
          </div>
        )}

        {!loading && error && (
          <div className="px-4 py-12 sm:px-6">
            <div
              className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-rose-50 px-5 py-5 text-center"
              role="alert"
            >
              <p className="text-sm font-medium text-rose-800">{error}</p>
              <button
                className="mt-4 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2"
                onClick={loadList}
                type="button"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        {!loading && !error && registrations.length === 0 && (
          <div className="px-4 py-16 text-center sm:px-6">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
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
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M20 8v6" />
                <path d="M23 11h-6" />
              </svg>
            </span>
            <h2 className="mt-4 text-lg font-bold text-slate-950">
              No {status} registrations
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
              There is nothing to review in this tab right now.
            </p>
          </div>
        )}

        {!loading && !error && registrations.length > 0 && (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-50">
                  <tr>
                    {[
                      'Name',
                      'Email',
                      'Enrollment no.',
                      'Department',
                      'Semester',
                      'Registered',
                      'Status',
                      '',
                    ].map((heading) => (
                      <th
                        className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 first:pl-6 last:pr-6"
                        key={heading || 'actions'}
                        scope="col"
                      >
                        {heading}
                        {heading === '' && <span className="sr-only">Actions</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {registrations.map((registration) => (
                    <tr
                      className="cursor-pointer transition hover:bg-indigo-50/40"
                      key={registration.id}
                      onClick={() => setSelected(registration)}
                    >
                      <td className="whitespace-nowrap py-4 pl-6 pr-4 text-sm font-semibold text-slate-950">
                        {registration.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {registration.email}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {registration.enrollment_number || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {departmentLabel(registration.department)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {semesterLabel(registration.semester)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-600">
                        {formatDateTime(registration.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <StatusBadge status={registration.status} />
                      </td>
                      <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                        <button
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
                          onClick={(event) => {
                            event.stopPropagation()
                            setSelected(registration)
                          }}
                          type="button"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {registrations.map((registration) => (
                <button
                  className="block w-full px-4 py-4 text-left transition hover:bg-indigo-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600"
                  key={registration.id}
                  onClick={() => setSelected(registration)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-950">
                        {registration.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {registration.email}
                      </p>
                    </div>
                    <StatusBadge status={registration.status} />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <dt className="font-medium text-slate-500">Enrollment</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {registration.enrollment_number || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Semester</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {semesterLabel(registration.semester)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Department</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {departmentLabel(registration.department)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-slate-500">Registered</dt>
                      <dd className="mt-0.5 font-semibold text-slate-800">
                        {formatDateTime(registration.created_at)}
                      </dd>
                    </div>
                  </dl>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-slate-500">
                Page {meta.current_page || page} of {lastPage}
                {total > 0 ? ` · ${total} registration${total === 1 ? '' : 's'}` : ''}
              </p>
              <div className="flex gap-2">
                <button
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={loading || page <= 1}
                  onClick={() => updateParams({ nextPage: page - 1 })}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={loading || page >= lastPage}
                  onClick={() => updateParams({ nextPage: page + 1 })}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selected && (
        <RegistrationModal
          key={selected.id}
          onClose={() => setSelected(null)}
          onConflict={handleConflict}
          onSuccess={handleActionSuccess}
          registration={selected}
        />
      )}
    </div>
  )
}

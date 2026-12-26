import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchRegistrations } from '../../api/admin'
import { ApiError } from '../../api/client'
import Alert from '../../components/Alert'
import StatusBadge from '../../components/StatusBadge'
import {
  Card,
  EmptyState,
  PageContainer,
  PageHeader,
  Skeleton,
} from '../../components/ui'
import { departmentLabel, formatDateTime, semesterLabel } from '../../utils/format'
import {
  compactButtonClass,
  filterChipClass,
  secondaryButtonClass,
} from '../../utils/styles'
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
    <PageContainer className="space-y-6 px-0" size="admin">
      <PageHeader
        actions={
          <div className="nx-stat min-w-48">
            <p className="nx-stat__label">
              {STATUS_TABS.find((tab) => tab.value === status)?.label}
            </p>
            <p className="nx-stat__value">{total}</p>
          </div>
        }
        compact
        description="Review pending accounts, verify college ID cards and manage student access."
        eyebrow="Admin panel"
        title="Student registrations"
      />

      <Card className="nx-panel--flush min-w-0">
        <div className="border-b border-line px-4 sm:px-6">
          <nav
            aria-label="Registration status"
            className="nx-tabs gap-2 overflow-x-auto border-b-0"
          >
            {STATUS_TABS.map((tab) => {
              const active = tab.value === status

              return (
                <button
                  aria-current={active ? 'page' : undefined}
                  className={`${filterChipClass(active)} shrink-0 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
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
          <div className="nx-alert nx-alert--success mx-4 mt-4 sm:mx-6">
            <p aria-live="polite" className="font-semibold" role="status">
              {notice}
            </p>
          </div>
        )}

        {loading && (
          <div className="space-y-3 px-4 py-8 sm:px-6" role="status">
            <div className="flex flex-wrap items-center gap-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-40" />
            </div>
            <p className="text-sm text-fg-secondary">Loading registrations...</p>
          </div>
        )}

        {!loading && error && (
          <div className="px-4 py-12 sm:px-6">
            <Alert className="mx-auto max-w-lg text-center" variant="error">
              {error}
              <div className="mt-4">
                <button className={secondaryButtonClass} onClick={loadList} type="button">
                  Try again
                </button>
              </div>
            </Alert>
          </div>
        )}

        {!loading && !error && registrations.length === 0 && (
          <EmptyState
            className="nx-empty--compact m-4 sm:m-6"
            description="There is nothing to review in this tab right now."
            icon={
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
            }
            title={`No ${status} registrations`}
          />
        )}

        {!loading && !error && registrations.length > 0 && (
          <>
            <div className="nx-table-wrap">
              <table className="nx-table">
                <thead>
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
                        className="first:pl-6 last:pr-6"
                        key={heading || 'actions'}
                        scope="col"
                      >
                        {heading}
                        {heading === '' && <span className="sr-only">Actions</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {registrations.map((registration) => (
                    <tr
                      className="cursor-pointer transition hover:bg-surface-subtle"
                      key={registration.id}
                      onClick={() => setSelected(registration)}
                    >
                      <td className="whitespace-nowrap py-4 pl-6 pr-4 font-semibold text-fg">
                        {registration.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-fg-secondary">
                        {registration.email}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-fg-secondary">
                        {registration.enrollment_number || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-fg-secondary">
                        {departmentLabel(registration.department)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-fg-secondary">
                        {semesterLabel(registration.semester)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-fg-secondary">
                        {formatDateTime(registration.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4">
                        <StatusBadge status={registration.status} />
                      </td>
                      <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                        <button
                          className={`${compactButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2`}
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

            <div className="nx-list border-t border-line p-4 md:hidden">
              {registrations.map((registration) => (
                <button
                  className="nx-list-item w-full text-left transition focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
                  key={registration.id}
                  onClick={() => setSelected(registration)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-fg">
                        {registration.name}
                      </p>
                      <p className="truncate text-xs text-fg-muted">
                        {registration.email}
                      </p>
                    </div>
                    <StatusBadge status={registration.status} />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    <div>
                      <dt className="font-semibold text-fg-muted">Enrollment</dt>
                      <dd className="mt-0.5 font-semibold text-fg">
                        {registration.enrollment_number || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-fg-muted">Semester</dt>
                      <dd className="mt-0.5 font-semibold text-fg">
                        {semesterLabel(registration.semester)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-fg-muted">Department</dt>
                      <dd className="mt-0.5 font-semibold text-fg">
                        {departmentLabel(registration.department)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-fg-muted">Registered</dt>
                      <dd className="mt-0.5 font-semibold text-fg">
                        {formatDateTime(registration.created_at)}
                      </dd>
                    </div>
                  </dl>
                </button>
              ))}
            </div>

            <div className="nx-pagination">
              <p className="nx-hint">
                Page {meta.current_page || page} of {lastPage}
                {total > 0 ? ` · ${total} registration${total === 1 ? '' : 's'}` : ''}
              </p>
              <div className="nx-toolbar">
                <button
                  className={`${secondaryButtonClass} px-4 py-2`}
                  disabled={loading || page <= 1}
                  onClick={() => updateParams({ nextPage: page - 1 })}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className={`${secondaryButtonClass} px-4 py-2`}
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
      </Card>

      {selected && (
        <RegistrationModal
          key={selected.id}
          onClose={() => setSelected(null)}
          onConflict={handleConflict}
          onSuccess={handleActionSuccess}
          registration={selected}
        />
      )}
    </PageContainer>
  )
}

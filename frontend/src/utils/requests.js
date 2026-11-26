export const REQUEST_STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'fulfilled', label: 'Fulfilled' },
  { value: 'closed', label: 'Closed' },
]

export const REQUEST_SORT_OPTIONS = [
  { value: 'upvotes', label: 'Most upvoted' },
  { value: 'newest', label: 'Newest' },
]

export function isRequestStatus(value) {
  return REQUEST_STATUS_OPTIONS.some((option) => option.value === value)
}

export function isRequestSort(value) {
  return REQUEST_SORT_OPTIONS.some((option) => option.value === value)
}

export function requestStatusLabel(status) {
  return REQUEST_STATUS_OPTIONS.find((option) => option.value === status)?.label ??
    (status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown')
}

export function requestStatusClass(status) {
  if (status === 'open') {
    return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  }

  if (status === 'fulfilled') {
    return 'bg-indigo-50 text-indigo-700 ring-indigo-100'
  }

  if (status === 'closed') {
    return 'bg-slate-100 text-slate-700 ring-slate-200'
  }

  if (status === 'removed') {
    return 'bg-rose-50 text-rose-700 ring-rose-200'
  }

  return 'bg-slate-100 text-slate-700 ring-slate-200'
}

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
    return 'nx-badge border-transparent bg-success-soft text-success'
  }

  if (status === 'fulfilled') {
    return 'nx-badge border-transparent bg-brand-50 text-brand-700'
  }

  if (status === 'closed') {
    return 'nx-badge border-transparent bg-surface-subtle text-fg-secondary'
  }

  if (status === 'removed') {
    return 'nx-badge border-transparent bg-danger-soft text-danger'
  }

  return 'nx-badge border-transparent bg-surface-subtle text-fg-secondary'
}

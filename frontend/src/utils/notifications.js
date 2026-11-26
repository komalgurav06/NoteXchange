import { formatDateTime } from './format'
import { isObjectId } from './notes'

const ACCENTS = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  danger: 'bg-rose-50 text-rose-700 ring-rose-200',
  info: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
  warning: 'bg-amber-50 text-amber-700 ring-amber-200',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-200',
}

function joinedId(data, key) {
  const value = data?.[key]

  return isObjectId(value) ? value : null
}

export const NOTIFICATION_TYPES = {
  registration_approved: {
    icon: 'check',
    accent: ACCENTS.success,
    label: 'Registration approved',
    target: () => '/dashboard',
  },
  registration_rejected: {
    icon: 'close',
    accent: ACCENTS.danger,
    label: 'Registration rejected',
    target: () => null,
  },
  request_fulfilled: {
    icon: 'check',
    accent: ACCENTS.info,
    label: 'Request fulfilled',
    target: (data) => {
      const requestId = joinedId(data, 'request_id')

      return requestId ? `/requests/${requestId}` : null
    },
  },
  request_removed: {
    icon: 'close',
    accent: ACCENTS.danger,
    label: 'Request removed',
    target: () => '/requests',
  },
  comment_reply: {
    icon: 'chat',
    accent: ACCENTS.warning,
    label: 'Comment reply',
    target: (data) => {
      const noteId = joinedId(data, 'note_id')

      return noteId ? `/notes/${noteId}` : null
    },
  },
  subject_approved: {
    icon: 'check',
    accent: ACCENTS.success,
    label: 'Subject approved',
    target: () => '/notes/new',
  },
  subject_rejected: {
    icon: 'close',
    accent: ACCENTS.danger,
    label: 'Subject rejected',
    target: () => '/notes/new',
  },
  user_suspended: {
    icon: 'shield',
    accent: ACCENTS.warning,
    label: 'Account suspended',
    target: () => null,
  },
  report_resolved: {
    icon: 'check',
    accent: ACCENTS.success,
    label: 'Report resolved',
    target: () => null,
  },
  note_hidden: {
    icon: 'file',
    accent: ACCENTS.warning,
    label: 'Note hidden',
    target: () => null,
  },
  note_restored: {
    icon: 'file',
    accent: ACCENTS.info,
    label: 'Note restored',
    target: () => null,
  },
}

const DEFAULT_TYPE = {
  icon: 'bell',
  accent: ACCENTS.neutral,
  label: 'Notification',
  target: () => null,
}

export function notificationMeta(type) {
  return NOTIFICATION_TYPES[type] ?? DEFAULT_TYPE
}

export function notificationTarget(notification) {
  const meta = notificationMeta(notification?.type)
  const data = notification?.data && typeof notification.data === 'object' ? notification.data : {}

  return typeof meta.target === 'function' ? meta.target(data) : null
}

export function notificationTitle(notification) {
  const title = typeof notification?.title === 'string' ? notification.title.trim() : ''

  return title || 'Notification'
}

export function notificationBody(notification) {
  return typeof notification?.body === 'string' ? notification.body : ''
}

export function isValidDateValue(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return false
  }

  return !Number.isNaN(new Date(value).getTime())
}

export function fullDateTime(value) {
  if (!isValidDateValue(value)) {
    return 'Unknown date'
  }

  const formatted = formatDateTime(value)

  return formatted === '—' ? 'Unknown date' : formatted
}

export function relativeTime(value) {
  if (!isValidDateValue(value)) {
    return 'Unknown date'
  }

  const date = new Date(value)
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000))

  if (seconds < 60) {
    return 'just now'
  }

  const minutes = Math.floor(seconds / 60)

  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  }

  const hours = Math.floor(minutes / 60)

  if (hours < 24) {
    return `${hours} hour${hours === 1 ? '' : 's'} ago`
  }

  const days = Math.floor(hours / 24)

  if (days < 7) {
    return `${days} day${days === 1 ? '' : 's'} ago`
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  }).format(date)
}

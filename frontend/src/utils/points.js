// Keep these values in sync with backend/config/points.php.
export const POINTS = {
  noteUpload: 10,
  rating: {
    highValueMin: 4,
    highPoints: 2,
    midValue: 3,
    midPoints: 1,
    lowPoints: 0,
    capPerNote: 40,
  },
  requestFulfilled: 15,
  leaderboard: {
    perPage: 20,
    maxPages: 5,
    periodDays: 30,
  },
  me: {
    historyLimit: 20,
  },
}

export const SCOPE_OPTIONS = [
  { value: 'college', label: 'College' },
  { value: 'department', label: 'Department' },
  { value: 'subject', label: 'Subject' },
]

export const PERIOD_OPTIONS = [
  { value: 'all', label: 'All time' },
  { value: '30d', label: 'Last 30 days' },
]

const REASON_LABELS = {
  note_upload: 'Note uploaded',
  rating: 'Rating received',
  request_fulfilled: 'Request fulfilled',
  reversal: 'Points reversed',
}

export function reasonLabel(reason) {
  if (REASON_LABELS[reason]) {
    return REASON_LABELS[reason]
  }

  return String(reason ?? '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase())
}

export function formatPoints(value) {
  const number = Number(value)
  const safeNumber = Number.isFinite(number) ? number : 0
  const formatted = new Intl.NumberFormat('en-IN').format(Math.abs(safeNumber))

  if (safeNumber > 0) {
    return `+${formatted}`
  }

  if (safeNumber < 0) {
    return `-${formatted}`
  }

  return formatted
}

export function scopeLabel(scope) {
  return SCOPE_OPTIONS.find((option) => option.value === scope)?.label ?? 'College'
}

export function periodLabel(period) {
  return PERIOD_OPTIONS.find((option) => option.value === period)?.label ?? 'All time'
}

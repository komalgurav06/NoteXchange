export const MATERIAL_TYPES = [
  { value: 'mid_sem', label: 'Mid-Sem' },
  { value: 'end_sem', label: 'End-Sem' },
  { value: 'important_questions', label: 'Important Questions' },
  { value: 'assignments', label: 'Assignments' },
  { value: 'general_notes', label: 'General Notes' },
]

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'downloads', label: 'Most downloaded' },
  { value: 'rating', label: 'Highest rated' },
]

export function materialTypeLabel(value) {
  return MATERIAL_TYPES.find((item) => item.value === value)?.label ?? value ?? 'Unknown'
}

export function noteStatusLabel(value) {
  const labels = {
    published: 'Published',
    hidden: 'Hidden',
    removed: 'Removed',
    deleted: 'Deleted',
  }

  return labels[value] ?? value ?? 'Unknown'
}

export function formatDate(value) {
  if (!value) {
    return 'Unknown date'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unknown date'
  }

  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

export function formatFileSize(bytes) {
  const value = Number(bytes)

  if (!Number.isFinite(value) || value <= 0) {
    return '0 B'
  }

  if (value < 1024) {
    return `${value} B`
  }

  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`
  }

  return `${(value / (1024 * 1024)).toFixed(2)} MB`
}

export function formatNumber(value) {
  const number = Number(value)

  return Number.isFinite(number) ? new Intl.NumberFormat('en-IN').format(number) : '0'
}

export function ratingSummary(note) {
  if (!note || Number(note.rating_count ?? 0) === 0) {
    return { label: 'No ratings yet', average: 0, count: 0 }
  }

  const average = Number(note.rating_average ?? 0)

  return {
    label: `${average.toFixed(1)} (${formatNumber(note.rating_count)})`,
    average,
    count: Number(note.rating_count),
  }
}

export function defaultAcademicYear(now = new Date()) {
  const year = now.getFullYear()
  const start = now.getMonth() >= 5 ? year : year - 1

  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`
}

export function isValidAcademicYear(value) {
  if (!/^(\d{4})-(\d{2})$/.test(value ?? '')) {
    return false
  }

  const [startText, endText] = value.split('-')
  const start = Number(startText)
  const end = Number(endText)

  return start >= 2000 && start <= 2100 && end === (start + 1) % 100
}

export function safePdfFilename(title) {
  const withoutControlCharacters = Array.from(String(title ?? '').normalize('NFKD'))
    .filter((character) => {
      const code = character.codePointAt(0)

      return code >= 32 && code !== 127
    })
    .join('')

  const cleaned = withoutControlCharacters
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, 120)

  return `${cleaned || 'note'}.pdf`
}

export function parsePage(value) {
  const page = Number.parseInt(value ?? '1', 10)

  return Number.isFinite(page) && page > 0 ? page : 1
}

export function isObjectId(value) {
  return typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value)
}

export function isNoteOwner(note, user) {
  return Boolean(note?.uploader?.id && user?.id && String(note.uploader.id) === String(user.id))
}

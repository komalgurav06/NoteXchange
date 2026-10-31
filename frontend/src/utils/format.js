export function formatDateTime(value) {
  if (!value) {
    return '—'
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return '—'
  }

  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function departmentLabel(department) {
  if (!department) {
    return '—'
  }

  if (department.name && department.code) {
    return `${department.name} (${department.code})`
  }

  return department.name || department.code || '—'
}

export function semesterLabel(semester) {
  if (!semester) {
    return '—'
  }

  if (semester.label) {
    return semester.label
  }

  return semester.number ? `Semester ${semester.number}` : '—'
}

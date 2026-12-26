const STATUS_STYLES = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  suspended: 'neutral',
}

const STATUS_CLASSES = {
  warning: 'border-transparent bg-warning-soft text-warning',
  success: 'border-transparent bg-success-soft text-success',
  danger: 'border-transparent bg-danger-soft text-danger',
  neutral: 'border-transparent bg-surface-subtle text-fg-secondary',
}

export default function StatusBadge({ status }) {
  const tone = STATUS_STYLES[status] ?? 'neutral'
  const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown'

  return (
    <span
      className={`nx-badge ${STATUS_CLASSES[tone]}`}
    >
      {label}
    </span>
  )
}

import { Badge } from './ui'

const BADGE_STYLES = {
  exam_savior: 'danger',
  consistent_contributor: 'warning',
  subject_expert: 'brand',
}

function BadgeIcon({ code, className }) {
  if (code === 'exam_savior') {
    return (
      <svg aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" viewBox="0 0 24 24">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-3-7 3V4a1 1 0 0 1 1-1Z" />
        <path d="m9 10 2 2 4-4" />
      </svg>
    )
  }

  if (code === 'consistent_contributor') {
    return (
      <svg aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" viewBox="0 0 24 24">
        <rect height="16" rx="2" width="18" x="3" y="5" />
        <path d="M8 3v4M16 3v4M3 10h18" />
        <path d="m9 15 2 2 4-4" />
      </svg>
    )
  }

  if (code === 'subject_expert') {
    return (
      <svg aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" viewBox="0 0 24 24">
        <path d="m12 3 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.4l-5.3 2.8 1.1-5.9L3.5 9.2l5.9-.8L12 3Z" />
      </svg>
    )
  }

  return (
    <svg aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  )
}

export default function BadgeChip({ badge, earned = true, compact = false }) {
  const code = String(badge?.code ?? '')
  const name = badge?.name || 'Badge'
  const tone = BADGE_STYLES[code] ?? 'neutral'

  return (
    <Badge className={earned ? 'font-semibold' : 'border-dashed opacity-75'} tone={tone}>
      <BadgeIcon className="h-4 w-4 shrink-0" code={code} />
      <span className="truncate">{name}</span>
      {compact ? null : (
        <span className="sr-only">{earned ? ' — earned' : ' — locked'}</span>
      )}
    </Badge>
  )
}

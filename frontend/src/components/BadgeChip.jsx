const BADGE_STYLES = {
  exam_savior: 'border-rose-200 bg-rose-50 text-rose-700 ring-rose-100',
  consistent_contributor: 'border-amber-200 bg-amber-50 text-amber-700 ring-amber-100',
  subject_expert: 'border-indigo-200 bg-indigo-50 text-indigo-700 ring-indigo-100',
}

const DEFAULT_STYLE = 'border-slate-200 bg-slate-100 text-slate-700 ring-slate-200'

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
  const style = BADGE_STYLES[code] ?? DEFAULT_STYLE

  return (
    <span
      className={`inline-flex max-w-full items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${style} ${
        earned ? '' : 'opacity-60'
      }`}
    >
      <BadgeIcon className="h-3.5 w-3.5 shrink-0" code={code} />
      <span className="truncate">{name}</span>
      {compact ? null : (
        <span className="sr-only">{earned ? ' — earned' : ' — locked'}</span>
      )}
    </span>
  )
}

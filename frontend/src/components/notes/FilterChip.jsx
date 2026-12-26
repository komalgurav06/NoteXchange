import { filterChipClass } from '../../utils/styles'

export default function FilterChip({ label, onRemove }) {
  return (
    <button
      className={`${filterChipClass(true)} max-w-full focus-visible:ring-2 focus-visible:ring-brand-500`}
      onClick={onRemove}
      type="button"
    >
      <span className="truncate">{label}</span>
      <svg
        aria-hidden="true"
        className="h-3.5 w-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
      <span className="sr-only">Remove filter</span>
    </button>
  )
}

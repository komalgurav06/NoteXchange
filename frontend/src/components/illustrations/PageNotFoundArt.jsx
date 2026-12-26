export default function PageNotFoundArt({ className = '' }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      focusable="false"
      viewBox="0 0 240 190"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="120" cy="96" fill="var(--nx-brand-50)" r="84" />
      <rect
        fill="var(--nx-surface-card)"
        height="126"
        rx="18"
        stroke="var(--nx-border)"
        strokeWidth="2"
        width="104"
        x="68"
        y="34"
      />
      <path
        d="M154 34h8a18 18 0 0 1 18 18v18h-26V34Z"
        fill="var(--nx-surface-subtle)"
      />
      <path
        d="M94 88c0-12 9-20 20-20s19 7 19 18c0 8-5 12-12 17-4 3-6 5-6 10"
        fill="none"
        stroke="var(--nx-brand-600)"
        strokeLinecap="round"
        strokeWidth="7"
      />
      <circle cx="115" cy="137" fill="var(--nx-accent-500)" r="5" />
      <path
        d="M32 146c-8-18-4-38 10-52M208 44c8 18 4 38-10 52"
        fill="none"
        stroke="var(--nx-accent-600)"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
  )
}

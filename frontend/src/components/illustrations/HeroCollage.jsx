export default function HeroCollage({ className = '' }) {
  return (
    <svg
      aria-label="Illustration of shared note cards, a PDF page, a star rating and a verified badge"
      className={className}
      role="img"
      viewBox="0 0 640 520"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="330" cy="250" fill="var(--nx-brand-100)" opacity="0.55" r="220" />

      <g transform="rotate(-7 190 260)">
        <rect
          fill="var(--nx-surface-card)"
          height="300"
          rx="26"
          stroke="var(--nx-border)"
          strokeWidth="2"
          width="250"
          x="70"
          y="110"
        />
        <rect fill="var(--nx-brand-50)" height="34" rx="12" width="120" x="98" y="140" />
        <g fill="var(--nx-border-strong)" opacity="0.7">
          <rect height="9" rx="4.5" width="150" x="98" y="196" />
          <rect height="9" rx="4.5" width="178" x="98" y="222" />
          <rect height="9" rx="4.5" width="132" x="98" y="248" />
          <rect height="9" rx="4.5" width="164" x="98" y="274" />
        </g>
        <g fill="var(--nx-accent-100)">
          <rect height="28" rx="10" width="52" x="98" y="326" />
          <rect height="28" rx="10" width="66" x="160" y="326" />
        </g>
      </g>

      <g transform="rotate(5 390 250)">
        <rect
          fill="var(--nx-surface-card)"
          height="348"
          rx="28"
          stroke="var(--nx-border)"
          strokeWidth="2"
          width="268"
          x="304"
          y="76"
        />
        <path
          d="M486 76h58a28 28 0 0 1 28 28v42h-58a28 28 0 0 1-28-28V76Z"
          fill="var(--nx-surface-subtle)"
        />
        <path
          d="M486 146h58a28 28 0 0 0 28-28v-2h-58a28 28 0 0 1-28 28v2Z"
          fill="var(--nx-border)"
          opacity="0.55"
        />
        <rect fill="var(--nx-danger-soft)" height="30" rx="10" width="80" x="332" y="168" />
        <g transform="translate(344 176)">
          <path d="M0 7h4V2H0v5Zm2-5 2 2V2L2 2Z" fill="var(--nx-danger)" />
          <path
            d="M8 2h8M8 5h6M8 8h7"
            stroke="var(--nx-danger)"
            strokeLinecap="round"
            strokeWidth="1.7"
          />
        </g>
        <g fill="var(--nx-border-strong)" opacity="0.65">
          <rect height="10" rx="5" width="196" x="332" y="230" />
          <rect height="10" rx="5" width="166" x="332" y="256" />
          <rect height="10" rx="5" width="188" x="332" y="282" />
          <rect height="10" rx="5" width="132" x="332" y="308" />
        </g>
        <rect fill="var(--nx-brand-600)" height="42" rx="14" width="116" x="332" y="356" />
        <path
          d="m357 377 7 7 13-15"
          fill="none"
          stroke="var(--nx-on-brand)"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="4"
        />
      </g>

      <g transform="translate(176 54)">
        <rect
          fill="var(--nx-surface-card)"
          height="66"
          rx="20"
          stroke="var(--nx-border)"
          strokeWidth="2"
          width="212"
        />
        {[0, 1, 2, 3, 4].map((index) => (
          <path
            d={`M${28 + index * 35} 20l3.3 6.7 7.4 1-5.3 5.2 1.2 7.4-6.6-3.5-6.6 3.5 1.2-7.4-5.3-5.2 7.4-1L${28 + index * 35} 20Z`}
            fill="var(--nx-warning)"
            key={index}
          />
        ))}
        <path d="M22 53h62" stroke="var(--nx-border-strong)" strokeLinecap="round" strokeWidth="5" />
      </g>

      <g transform="translate(74 430)">
        <circle cx="44" cy="44" fill="var(--nx-accent-500)" r="44" />
        <circle cx="44" cy="44" fill="none" opacity="0.45" r="36" stroke="var(--nx-on-brand)" strokeWidth="2" />
        <path
          d="m25 44 13 13 23-26"
          fill="none"
          stroke="var(--nx-on-brand)"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="7"
        />
        <path d="M88 40h118" stroke="var(--nx-border-strong)" strokeLinecap="round" strokeWidth="8" />
        <path d="M88 58h86" opacity="0.55" stroke="var(--nx-border-strong)" strokeLinecap="round" strokeWidth="6" />
      </g>

      <g fill="none" stroke="var(--nx-accent-600)" strokeLinecap="round" strokeWidth="4">
        <path d="M250 402c-36 8-66-6-76-32" />
        <path d="M174 370l-6-18 18 6" />
        <path d="M420 26c38-4 66 12 72 38" />
        <path d="M492 64l4 18-18-7" />
      </g>
    </svg>
  )
}

const SIZES = {
  xs: 18,
  sm: 22,
  md: 28,
  lg: 36,
  xl: 48,
  '2xl': 64,
}

const TONES = {
  auto: {},
  light: {
    '--nx-navy': '#1a5b78',
    '--nx-teal': '#2bb6bd',
  },
  dark: {
    '--nx-navy': '#8fd3ea',
    '--nx-teal': '#34c3cc',
  },
}

const NAVY_STROKE = { stroke: 'var(--nx-navy)' }
const TEAL_STROKE = { stroke: 'var(--nx-teal)' }
const NAVY_FILL = { fill: 'var(--nx-navy)' }
const TEAL_FILL = { fill: 'var(--nx-teal)' }

function Mark({ size }) {
  return (
    <svg
      aria-hidden="true"
      className="nx-logo__mark"
      height={size}
      viewBox="0 0 120 100"
      width={size}
    >
      <path d="M20 84V18" fill="none" strokeLinecap="round" strokeWidth="13" style={NAVY_STROKE} />
      <path d="M20 18 64 60" fill="none" strokeLinecap="round" strokeWidth="13" style={NAVY_STROKE} />
      <path d="M64 18v66" fill="none" strokeLinecap="round" strokeWidth="13" style={NAVY_STROKE} />
      <path d="M70 26 104 74" fill="none" strokeLinecap="round" strokeWidth="12" style={TEAL_STROKE} />
      <path d="M104 26 70 74" fill="none" strokeLinecap="round" strokeWidth="12" style={TEAL_STROKE} />
      <circle cx="20" cy="84" r="6.5" style={NAVY_FILL} />
      <circle cx="104" cy="74" r="6.5" style={TEAL_FILL} />
    </svg>
  )
}

function Wordmark({ size }) {
  return (
    <span
      aria-hidden="true"
      className="nx-logo__word"
      style={{ fontSize: `${Math.max(14, Math.round(size * 0.62))}px` }}
    >
      Note
      <span className="nx-logo__word-strong">
        <span className="nx-logo__x">X</span>change
      </span>
    </span>
  )
}

export default function Logo({
  variant = 'horizontal',
  size = 'md',
  label = 'NoteXchange',
  tone = 'auto',
  className = '',
}) {
  const resolvedTone =
    tone === 'default' ? 'auto' : tone === 'inverse' ? 'dark' : tone
  const markSize = typeof size === 'number' ? size : (SIZES[size] ?? SIZES.md)
  const stackedSize = variant === 'stacked' ? Math.round(markSize * 1.15) : markSize

  return (
    <span
      aria-label={label}
      className={`nx-logo nx-logo--${variant} nx-logo--${resolvedTone} ${className}`.trim()}
      role="img"
      style={TONES[resolvedTone] ?? TONES.auto}
    >
      <Mark size={stackedSize} />
      {variant !== 'mark' && <Wordmark size={stackedSize} />}
    </span>
  )
}

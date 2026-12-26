import { useId } from 'react'

function Defs({ ids }) {
  return (
    <defs>
      <radialGradient cx="14%" cy="8%" id={ids.glow} r="82%">
        <stop stopColor="var(--nx-teal)" stopOpacity="0.42" />
        <stop offset="0.5" stopColor="var(--nx-navy)" stopOpacity="0.16" />
        <stop offset="1" stopColor="var(--nx-navy)" stopOpacity="0" />
      </radialGradient>
      <radialGradient cx="50%" cy="0%" id={ids.fade} r="88%">
        <stop offset="0.06" stopColor="#fff" />
        <stop offset="0.62" stopColor="#fff" stopOpacity="0.7" />
        <stop offset="1" stopColor="#000" />
      </radialGradient>
      <mask id={ids.mask} maskUnits="userSpaceOnUse" x="0" y="0" width="1440" height="900">
        <rect fill={`url(#${ids.fade})`} height="900" width="1440" />
      </mask>
      <pattern height="48" id={ids.grid} patternUnits="userSpaceOnUse" width="48">
        <path
          d="M48 0H0V48"
          fill="none"
          stroke="currentColor"
          strokeWidth="0.8"
          vectorEffect="non-scaling-stroke"
        />
      </pattern>
      <pattern height="48" id={ids.dots} patternUnits="userSpaceOnUse" width="48">
        <circle cx="2" cy="2" fill="currentColor" r="1.5" />
      </pattern>
    </defs>
  )
}

function Contours({ strong = false }) {
  return (
    <g
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth={strong ? 1.5 : 1.15}
      vectorEffect="non-scaling-stroke"
    >
      <path d="M-100 620C140 430 330 690 570 500s360-330 610-140 310-20 430-150" />
      <path d="M-80 700C160 520 350 770 590 590s350-320 600-130 290-20 410-140" opacity="0.78" />
      <path d="M-90 780C160 610 350 850 600 670s350-310 590-130 280-20 400-130" opacity="0.55" />
      <path d="M110 -60c100 170 290 130 400 290s60 280 230 370 320 80 430 250" opacity="0.62" />
      <path d="M210 -80c100 170 290 130 400 290s60 270 230 360 310 80 420 240" opacity="0.4" />
    </g>
  )
}

function Arcs() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke">
      <circle cx="1300" cy="150" r="170" />
      <circle cx="1300" cy="150" r="250" opacity="0.72" />
      <circle cx="120" cy="780" r="150" opacity="0.8" />
      <path d="M1120 150h360M1300 -30v360" opacity="0.55" />
    </g>
  )
}

function HeroArt({ ids }) {
  return (
    <>
      <rect fill={`url(#${ids.glow})`} height="900" width="1440" />
      <g mask={`url(#${ids.mask})`}>
        <rect fill={`url(#${ids.grid})`} height="900" opacity="0.32" width="1440" />
        <rect fill={`url(#${ids.dots})`} height="900" opacity="0.36" width="1440" />
        <Contours strong />
        <Arcs />
      </g>
    </>
  )
}

function AppArt({ ids }) {
  return (
    <g mask={`url(#${ids.mask})`}>
      <rect fill={`url(#${ids.grid})`} height="900" opacity="0.62" width="1440" />
      <rect fill={`url(#${ids.dots})`} height="900" opacity="0.42" width="1440" />
      <Contours />
      <Arcs />
    </g>
  )
}

function AdminArt({ ids }) {
  return (
    <g mask={`url(#${ids.mask})`}>
      <rect fill={`url(#${ids.grid})`} height="900" opacity="0.72" width="1440" />
      <rect fill={`url(#${ids.dots})`} height="900" opacity="0.38" width="1440" />
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        vectorEffect="non-scaling-stroke"
      >
        <path d="M0 96h1440M0 240h1440M0 384h1440" opacity="0.5" />
        <path d="M240 0v480M1200 0v480" opacity="0.65" />
        <circle cx="1200" cy="240" r="160" />
        <circle cx="240" cy="240" r="96" />
        <path d="M0 480h1440" />
      </g>
      <Contours />
    </g>
  )
}

export default function BackgroundPattern({ variant = 'app', className = '' }) {
  const rawId = useId()
  const suffix = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
  const ids = {
    glow: `nx-pattern-glow-${suffix}`,
    fade: `nx-pattern-fade-${suffix}`,
    mask: `nx-pattern-mask-${suffix}`,
    grid: `nx-pattern-grid-${suffix}`,
    dots: `nx-pattern-dots-${suffix}`,
  }

  return (
    <div
      aria-hidden="true"
      className={`nx-background nx-background--${variant} ${className}`.trim()}
    >
      <svg
        focusable="false"
        preserveAspectRatio="xMidYMid slice"
        viewBox="0 0 1440 900"
        xmlns="http://www.w3.org/2000/svg"
      >
        <Defs ids={ids} />
        {variant === 'hero' && <HeroArt ids={ids} />}
        {variant === 'admin' && <AdminArt ids={ids} />}
        {variant !== 'hero' && variant !== 'admin' && <AppArt ids={ids} />}
      </svg>
    </div>
  )
}

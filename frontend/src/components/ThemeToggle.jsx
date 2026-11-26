import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../theme/useTheme'

function SunIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42" />
    </svg>
  )
}

function MoonIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" />
    </svg>
  )
}

function MonitorIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      <rect height="12" rx="2" width="18" x="3" y="4" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="m5 13 4 4L19 7" />
    </svg>
  )
}

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: SunIcon },
  { value: 'dark', label: 'Dark', Icon: MoonIcon },
  { value: 'system', label: 'System', Icon: MonitorIcon },
]

export default function ThemeToggle() {
  const { preference, theme, setPreference } = useTheme()
  const [open, setOpen] = useState(false)
  const containerRef = useRef(null)
  const buttonRef = useRef(null)
  const itemRefs = useRef([])

  const activeIndex = OPTIONS.findIndex((option) => option.value === preference)
  const activeLabel = preference === 'system' ? 'System' : theme === 'dark' ? 'Dark' : 'Light'
  const ButtonIcon =
    preference === 'system' ? MonitorIcon : theme === 'dark' ? MoonIcon : SunIcon

  useEffect(() => {
    if (!open) {
      return undefined
    }

    itemRefs.current[Math.max(activeIndex, 0)]?.focus()

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Tab') {
        setOpen(false)
        return
      }

      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, activeIndex])

  function closeMenu() {
    setOpen(false)
    buttonRef.current?.focus()
  }

  function handleButtonKeyDown(event) {
    if (
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === 'Enter' ||
      event.key === ' '
    ) {
      event.preventDefault()
      setOpen(true)
    }
  }

  function handleItemKeyDown(event, index) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      itemRefs.current[(index + 1) % OPTIONS.length]?.focus()
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      itemRefs.current[(index - 1 + OPTIONS.length) % OPTIONS.length]?.focus()
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      itemRefs.current[0]?.focus()
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      itemRefs.current[OPTIONS.length - 1]?.focus()
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu()
    }
  }

  function handleSelect(option) {
    setPreference(option.value)
    closeMenu()
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Theme: ${activeLabel}`}
        className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={handleButtonKeyDown}
        ref={buttonRef}
        title={`Theme: ${activeLabel}`}
        type="button"
      >
        <ButtonIcon className="h-4 w-4" />
      </button>

      {open && (
        <div
          aria-label="Theme"
          className="absolute right-0 top-full z-50 mt-2 w-40 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10 ring-1 ring-slate-200/60"
          role="menu"
        >
          {OPTIONS.map((option, index) => {
            const selected = option.value === preference
            const Icon = option.Icon

            return (
              <button
                aria-checked={selected}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  selected ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700'
                }`}
                key={option.value}
                onClick={() => handleSelect(option)}
                onKeyDown={(event) => handleItemKeyDown(event, index)}
                ref={(node) => {
                  itemRefs.current[index] = node
                }}
                role="menuitemradio"
                type="button"
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{option.label}</span>
                {selected && <CheckIcon />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

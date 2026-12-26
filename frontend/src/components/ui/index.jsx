import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

export function PageContainer({
  as: Component = 'div',
  size = 'default',
  className = '',
  children,
  ...props
}) {
  const sizeClass =
    size === 'wide' || size === 'admin' ? 'nx-container--admin' : ''

  return (
    <Component
      className={`nx-container ${sizeClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </Component>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  titleId,
  compact = false,
  className = '',
  children,
}) {
  const titleClass = compact ? 'nx-title nx-title--compact' : 'nx-title'
  const descriptionClass = compact
    ? 'mt-2 max-w-3xl text-sm leading-6 text-fg-secondary sm:text-base'
    : 'mt-3 max-w-2xl text-sm leading-7 text-fg-secondary sm:text-base'

  return (
    <header
      className={`nx-entrance flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${className}`.trim()}
    >
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="nx-eyebrow">{eyebrow}</p>}
        <h1 className={`${titleClass} mt-2 text-fg`} id={titleId}>
          {title}
        </h1>
        {description && <p className={descriptionClass}>{description}</p>}
        {children}
      </div>
      {actions && <div className="nx-toolbar shrink-0">{actions}</div>}
    </header>
  )
}

export function Section({ className = '', children, ...props }) {
  return (
    <section className={`nx-section ${className}`.trim()} {...props}>
      {children}
    </section>
  )
}

export function Card({ className = '', raised = false, children, ...props }) {
  return (
    <div
      className={`nx-card ${raised ? 'nx-card--raised' : ''} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  )
}

export function Badge({ tone = 'neutral', className = '', children }) {
  const toneClass =
    tone === 'success'
      ? 'border-transparent bg-success-soft text-success'
      : tone === 'warning'
        ? 'border-transparent bg-warning-soft text-warning'
        : tone === 'danger'
          ? 'border-transparent bg-danger-soft text-danger'
          : tone === 'brand'
            ? 'border-transparent bg-brand-50 text-brand-700'
            : ''

  return (
    <span className={`nx-badge ${toneClass} ${className}`.trim()}>{children}</span>
  )
}

export function Chip({ className = '', children }) {
  return <span className={`nx-chip ${className}`.trim()}>{children}</span>
}

export function Divider({ className = '' }) {
  return <hr className={`nx-divider ${className}`.trim()} />
}

export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`nx-skeleton ${className}`.trim()} />
}

export function EmptyState({ icon, title, description, actions, className = '' }) {
  return (
    <div className={`nx-empty ${className}`.trim()}>
      {icon && <div className="mb-4 text-brand-600">{icon}</div>}
      {title && <h2 className="text-lg font-bold text-fg">{title}</h2>}
      {description && (
        <p className="mt-1 max-w-md text-sm leading-6 text-fg-secondary">
          {description}
        </p>
      )}
      {actions && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}

export function Tabs({ tabs, value, onChange, label = 'Tabs', className = '' }) {
  function handleKeyDown(event, index) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
      return
    }

    event.preventDefault()
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : (index - 1 + tabs.length) % tabs.length

    onChange(tabs[nextIndex].value)
  }

  return (
    <div aria-label={label} className={`nx-tabs ${className}`.trim()} role="tablist">
      {tabs.map((tab, index) => (
        <button
          aria-selected={tab.value === value}
          className="nx-tab"
          key={tab.value}
          onClick={() => onChange(tab.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          role="tab"
          tabIndex={tab.value === value ? 0 : -1}
          type="button"
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

export function UserMenu({
  name = '',
  items = [],
  onLogout,
  loggingOut = false,
  label = 'Account menu',
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const itemRefs = useRef([])

  useEffect(() => {
    if (!open) {
      return undefined
    }

    itemRefs.current[0]?.focus()

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    const handleKeyDown = (event) => {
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
  }, [open])

  function handleTriggerKeyDown(event) {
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
    const count = items.length + 1

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      itemRefs.current[(index + 1) % count]?.focus()
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      itemRefs.current[(index - 1 + count) % count]?.focus()
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      itemRefs.current[0]?.focus()
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      itemRefs.current[count - 1]?.focus()
    }
  }

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'NX'

  return (
    <div className="relative" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${label}: ${name}`}
        className="nx-user-trigger"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={handleTriggerKeyDown}
        ref={buttonRef}
        type="button"
      >
        <span aria-hidden="true" className="nx-user-avatar">
          {initials}
        </span>
        <span className="hidden max-w-32 truncate sm:inline">{name}</span>
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.8"
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          aria-label={label}
          className="nx-user-menu"
          role="menu"
        >
          {items.map((item, index) => (
            <Link
              key={item.to}
              onClick={() => setOpen(false)}
              onKeyDown={(event) => handleItemKeyDown(event, index)}
              ref={(node) => {
                itemRefs.current[index] = node
              }}
              role="menuitem"
              to={item.to}
            >
              {item.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-line" role="separator" />
          <button
            disabled={loggingOut}
            onClick={() => {
              setOpen(false)
              onLogout()
            }}
            onKeyDown={(event) => handleItemKeyDown(event, items.length)}
            ref={(node) => {
              itemRefs.current[items.length] = node
            }}
            role="menuitem"
            type="button"
          >
            {loggingOut ? 'Logging out...' : 'Logout'}
          </button>
        </div>
      )}
    </div>
  )
}

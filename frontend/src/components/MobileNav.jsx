import { useId, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { NavLink } from 'react-router-dom'
import { navClass } from '../layouts/navigation'
import Logo from './Logo'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function visibleFocusableElements(dialog) {
  return Array.from(dialog.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (element) => element.getClientRects().length > 0,
  )
}

export default function MobileNav({
  open,
  onClose,
  links = [],
  label = 'Navigation',
  triggerRef,
  footer,
  id,
}) {
  const panelRef = useRef(null)
  const rawId = useId()
  const titleId = `nx-mobile-nav-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  useEffect(() => {
    if (!open) {
      return undefined
    }

    const previouslyFocused = document.activeElement
    const trigger = triggerRef?.current
    const panel = panelRef.current
    const firstFocusable = panel ? visibleFocusableElements(panel)[0] : null

    ;(firstFocusable ?? panel)?.focus()

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab' || !panel) {
        return
      }

      const items = visibleFocusableElements(panel)

      if (items.length === 0) {
        event.preventDefault()
        panel.focus()
        return
      }

      const firstItem = items[0]
      const lastItem = items[items.length - 1]

      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow

      const returnTarget = trigger ?? previouslyFocused

      if (returnTarget instanceof HTMLElement) {
        returnTarget.focus()
      }
    }
  }, [open, onClose, triggerRef])

  if (!open) {
    return null
  }

  return createPortal(
    <div className="fixed inset-0 z-40 lg:hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-scrim backdrop-blur-sm"
        onClick={onClose}
      />

      <div
        aria-labelledby={titleId}
        id={id}
        aria-modal="true"
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col border-l border-line bg-surface-card shadow-panel focus:outline-none"
        ref={panelRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-4">
          <h2 className="sr-only" id={titleId}>
            {label}
          </h2>
          <Logo size={36} variant="horizontal" />
          <button
            aria-label="Close navigation"
            className="nx-btn nx-btn-icon"
            onClick={onClose}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
              viewBox="0 0 24 24"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <nav aria-label={label} className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-1">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  className={(state) => `${navClass(state)} w-full justify-start`}
                  end={link.end}
                  onClick={onClose}
                  to={link.to}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        {footer && (
          <div className="border-t border-line px-4 py-4">
            <div className="flex flex-col gap-3">{footer}</div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

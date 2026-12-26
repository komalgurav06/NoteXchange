export const inputBaseClass = 'nx-input disabled:cursor-not-allowed'

export const primaryButtonClass = 'nx-btn nx-btn-primary'

export const secondaryButtonClass = 'nx-btn nx-btn-secondary'

export const dangerButtonClass = 'nx-btn nx-btn-danger'

export const ghostButtonClass = 'nx-btn nx-btn-ghost'

export const iconButtonClass = 'nx-btn nx-btn-icon'

export const linkButtonClass = 'nx-link-button'

export const textButtonClass = 'nx-text-button'

export const dangerTextButtonClass = 'nx-text-button nx-text-button--danger'

export const compactButtonClass = 'nx-btn nx-btn-secondary px-3 py-1.5 text-xs'

export const compactPrimaryButtonClass = 'nx-btn nx-btn-primary px-3 py-1.5 text-xs'

export const compactDangerButtonClass = 'nx-btn nx-btn-danger px-3 py-1.5 text-xs'

export function fieldClass(hasError) {
  return `${inputBaseClass} ${
    hasError ? 'border-danger focus:border-danger' : ''
  }`.trim()
}

export function filterChipClass(active = false) {
  return `nx-filter-chip ${active ? 'nx-filter-chip--active' : ''}`.trim()
}

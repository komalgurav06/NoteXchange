const VARIANTS = {
  error: 'nx-alert--error',
  success: 'nx-alert--success',
  warning: 'nx-alert--warning',
  info: 'nx-alert--info',
}

export default function Alert({ variant = 'info', children, className = '' }) {
  return (
    <div
      className={`nx-alert ${VARIANTS[variant] ?? VARIANTS.info} ${className}`.trim()}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}

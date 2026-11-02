const VARIANTS = {
  error: 'border-rose-200 bg-rose-50 text-rose-700',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  info: 'border-indigo-200 bg-indigo-50 text-indigo-700',
}

export default function Alert({ variant = 'info', children, className = '' }) {
  return (
    <div
      className={`rounded-2xl border px-4 py-3 text-sm font-medium ${VARIANTS[variant] ?? VARIANTS.info} ${className}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}

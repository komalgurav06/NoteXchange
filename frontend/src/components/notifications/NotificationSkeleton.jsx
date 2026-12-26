export default function NotificationSkeleton({ count = 3, compact = false }) {
  return (
    <div aria-hidden="true" className="nx-list">
      {Array.from({ length: count }, (_, index) => (
        <div
          className={`nx-list-item flex gap-3 ${compact ? 'p-3' : 'p-4'}`}
          key={index}
        >
          <div
            className={`nx-skeleton shrink-0 rounded-full ${compact ? 'h-9 w-9' : 'h-11 w-11'}`}
          />
          <div className="min-w-0 flex-1">
            <div className="nx-skeleton h-4 w-3/5" />
            <div className="nx-skeleton mt-2 h-3 w-full" />
            <div className="nx-skeleton mt-2 h-3 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

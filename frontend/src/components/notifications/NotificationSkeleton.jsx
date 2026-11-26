export default function NotificationSkeleton({ count = 3, compact = false }) {
  return (
    <div aria-hidden="true" className="space-y-2">
      {Array.from({ length: count }, (_, index) => (
        <div
          className={`flex gap-3 rounded-xl border border-slate-200 bg-white ${compact ? 'p-3' : 'p-4'}`}
          key={index}
        >
          <div
            className={`${compact ? 'h-8 w-8' : 'h-11 w-11'} motion-safe:animate-pulse shrink-0 rounded-full bg-slate-100`}
          />
          <div className="min-w-0 flex-1">
            <div className="h-4 w-3/5 motion-safe:animate-pulse rounded bg-slate-100" />
            <div className="mt-2 h-3 w-full motion-safe:animate-pulse rounded bg-slate-100" />
            <div className="mt-2 h-3 w-2/5 motion-safe:animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function RequestSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="nx-card p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="nx-skeleton h-6 w-20" />
        <div className="nx-skeleton h-4 w-24" />
      </div>
      <div className="nx-skeleton mt-4 h-6 w-4/5" />
      <div className="mt-3 flex gap-2">
        <div className="nx-skeleton h-6 w-24" />
        <div className="nx-skeleton h-6 w-20" />
      </div>
      <div className="nx-skeleton mt-4 h-4 w-full" />
      <div className="nx-skeleton mt-2 h-4 w-2/3" />
      <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
        <div className="nx-skeleton h-4 w-32" />
        <div className="nx-skeleton h-12 w-16" />
      </div>
    </div>
  )
}

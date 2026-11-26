export default function RequestSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="h-6 w-20 rounded-full bg-slate-100" />
        <div className="h-4 w-24 rounded bg-slate-100" />
      </div>
      <div className="mt-4 h-6 w-4/5 rounded bg-slate-100" />
      <div className="mt-3 flex gap-2">
        <div className="h-6 w-24 rounded-full bg-slate-100" />
        <div className="h-6 w-20 rounded-full bg-slate-100" />
      </div>
      <div className="mt-4 h-4 w-full rounded bg-slate-100" />
      <div className="mt-2 h-4 w-2/3 rounded bg-slate-100" />
      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="h-4 w-32 rounded bg-slate-100" />
        <div className="h-12 w-16 rounded-xl bg-slate-100" />
      </div>
    </div>
  )
}

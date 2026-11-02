export default function NoteSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="h-5 w-24 rounded-full bg-slate-100" />
      <div className="mt-4 h-5 w-4/5 rounded bg-slate-100" />
      <div className="mt-2 h-4 w-2/5 rounded bg-slate-100" />
      <div className="mt-4 flex gap-2">
        <div className="h-5 w-14 rounded bg-slate-100" />
        <div className="h-5 w-16 rounded bg-slate-100" />
      </div>
      <div className="mt-6 h-4 w-1/2 rounded bg-slate-100" />
      <div className="mt-6 h-4 w-3/4 rounded bg-slate-100" />
    </div>
  )
}

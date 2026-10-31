export default function FullPageLoader({ label = 'Loading NoteXchange...' }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-sm ring-1 ring-slate-200">
        <span
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
        />
        <span className="text-sm font-medium text-slate-700" role="status">
          {label}
        </span>
      </div>
    </div>
  )
}

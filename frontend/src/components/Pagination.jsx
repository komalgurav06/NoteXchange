import { secondaryButtonClass } from '../utils/styles'

export default function Pagination({ meta, page, onPageChange, loading = false }) {
  const currentPage = meta?.current_page ?? page
  const lastPage = meta?.last_page ?? currentPage
  const total = meta?.total ?? 0

  if (lastPage <= 1 && total === 0) {
    return null
  }

  function goTo(nextPage) {
    if (loading || nextPage < 1 || nextPage > lastPage) {
      return
    }

    onPageChange(nextPage)
  }

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <p className="text-xs text-slate-500">
        Page {currentPage} of {lastPage}
        {total > 0 ? ` · ${total} item${total === 1 ? '' : 's'}` : ''}
      </p>
      <div className="flex gap-2">
        <button
          className={`${secondaryButtonClass} px-4 py-2`}
          disabled={loading || currentPage <= 1}
          onClick={() => goTo(currentPage - 1)}
          type="button"
        >
          Previous
        </button>
        <button
          className={`${secondaryButtonClass} px-4 py-2`}
          disabled={loading || currentPage >= lastPage}
          onClick={() => goTo(currentPage + 1)}
          type="button"
        >
          Next
        </button>
      </div>
    </div>
  )
}

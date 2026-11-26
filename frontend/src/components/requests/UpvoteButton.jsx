import { useRef, useState } from 'react'
import { ApiError } from '../../api/client'
import { removeUpvote, upvoteRequest } from '../../api/requests'
import { messageForError } from '../../utils/errors'
import { formatNumber } from '../../utils/notes'

export default function UpvoteButton({ request, onUpdate, onRefresh, compact = false }) {
  const [busy, setBusy] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const busyRef = useRef(false)

  const isMine = Boolean(request.is_mine)
  const isOpen = request.status === 'open'
  const upvoted = Boolean(request.my_upvoted)
  const count = Math.max(0, Number(request.upvote_count ?? 0))
  const disabledReason = isMine
    ? 'You cannot upvote your own request'
    : !isOpen
      ? 'Voting is closed for this request'
      : ''

  async function handleClick() {
    if (busyRef.current || isMine || !isOpen) {
      return
    }

    busyRef.current = true
    setBusy(true)
    setAnnouncement('')

    const original = { upvote_count: count, my_upvoted: upvoted }
    const optimisticCount = Math.max(0, count + (upvoted ? -1 : 1))

    onUpdate?.({ id: request.id, upvote_count: optimisticCount, my_upvoted: !upvoted })

    try {
      const response = upvoted
        ? await removeUpvote(request.id)
        : await upvoteRequest(request.id)
      const updated = response?.data

      if (updated?.id) {
        onUpdate?.(updated)
      } else {
        onUpdate?.({ id: request.id, ...original })
      }

      setAnnouncement(upvoted ? 'Upvote removed.' : 'Upvote added.')
    } catch (error) {
      if (error?.name !== 'AbortError') {
        onUpdate?.({ id: request.id, ...original })
        setAnnouncement(`Upvote failed. ${messageForError(error, 'Please try again.')}`)

        if (error instanceof ApiError && [403, 404, 409].includes(error.status)) {
          onRefresh?.()
        }
      }
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const padding = compact ? 'px-3 py-2' : 'px-4 py-3'
  const activeClass = upvoted
    ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
    : 'border-slate-300 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700'

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        aria-label={upvoted ? 'Remove upvote' : 'Upvote this request'}
        aria-pressed={upvoted}
        className={`inline-flex items-center gap-2 rounded-xl border font-semibold shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${padding} ${activeClass}`}
        disabled={busy || isMine || !isOpen}
        onClick={handleClick}
        title={disabledReason || (upvoted ? 'Remove your upvote' : 'Upvote this request')}
        type="button"
      >
        <svg
          aria-hidden="true"
          className={compact ? 'h-4 w-4' : 'h-5 w-5'}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M12 19V5" />
          <path d="m6 11 6-6 6 6" />
        </svg>
        <span className={compact ? 'text-sm' : 'text-lg'}>{formatNumber(count)}</span>
      </button>

      {disabledReason ? (
        <span className="max-w-40 text-center text-[11px] font-medium text-slate-500">
          {disabledReason}
        </span>
      ) : (
        <span className="text-[11px] font-medium text-slate-500">
          {upvoted ? 'Upvoted' : 'Upvote'}
        </span>
      )}

      <span aria-live="polite" className="sr-only" role="status">
        {announcement}
      </span>
    </div>
  )
}

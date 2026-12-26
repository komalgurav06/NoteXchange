import { Badge } from './ui'
import { ratingSummary } from '../utils/notes'

function Star({ filled, index }) {
  return (
    <svg
      aria-hidden="true"
      className={`h-4 w-4 ${filled ? 'text-warning' : 'text-fg-muted'}`}
      fill="currentColor"
      viewBox="0 0 20 20"
    >
      <title>{`Star ${index + 1}`}</title>
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.958a1 1 0 0 0 .95.69h4.162c.969 0 1.371 1.24.588 1.81l-3.367 2.446a1 1 0 0 0-.363 1.118l1.287 3.957c.3.922-.755 1.688-1.538 1.118l-3.367-2.446a1 1 0 0 0-1.176 0l-3.367 2.446c-.783.57-1.838-.196-1.538-1.118l1.287-3.957a1 1 0 0 0-.363-1.118L2.039 9.385c-.783-.57-.38-1.81.588-1.81h4.162a1 1 0 0 0 .95-.69l1.31-3.958Z" />
    </svg>
  )
}

export default function StarRating({ note, showLabel = true }) {
  const summary = ratingSummary(note)
  const filledStars = Math.round(summary.average)

  return (
    <Badge className="gap-1.5 px-2.5 py-1">
      <span
        aria-label={
          summary.count > 0
            ? `Rated ${summary.average.toFixed(1)} out of 5 from ${summary.count} ratings`
            : 'No ratings yet'
        }
        className="inline-flex items-center gap-0.5"
        role="img"
      >
        {[0, 1, 2, 3, 4].map((index) => (
          <Star filled={index < filledStars} index={index} key={index} />
        ))}
      </span>
      {showLabel && (
        <span className="text-xs font-semibold text-fg-secondary">
          {summary.count > 0 ? summary.label : 'No ratings yet'}
        </span>
      )}
    </Badge>
  )
}

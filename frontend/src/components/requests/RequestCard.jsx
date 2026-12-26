import { Link } from 'react-router-dom'
import { formatDateTime } from '../../utils/format'
import RequestStatusBadge from './RequestStatusBadge'
import RequestTaxonomyChips from './RequestTaxonomyChips'
import UpvoteButton from './UpvoteButton'

export default function RequestCard({ request, onUpdate, onRefresh }) {
  return (
    <article className="nx-card group flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lifted">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RequestStatusBadge status={request.status} />
        <span className="nx-hint">{formatDateTime(request.created_at)}</span>
      </div>

      <Link
        className="mt-3 rounded-md text-lg font-bold tracking-tight text-fg transition hover:text-brand-700 focus-visible:ring-2 focus-visible:ring-brand-500"
        to={`/requests/${request.id}`}
      >
        {request.topic}
      </Link>

      <RequestTaxonomyChips request={request} />

      {request.description && (
        <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-fg-secondary">
          {request.description}
        </p>
      )}

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="nx-hint">
            Requested by{' '}
            <span className="font-semibold text-fg-secondary">
              {request.requester?.name || 'Unknown student'}
            </span>
          </p>
          <UpvoteButton
            onRefresh={onRefresh}
            onUpdate={onUpdate}
            request={request}
          />
        </div>
      </div>
    </article>
  )
}

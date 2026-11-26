import { Link } from 'react-router-dom'
import { formatDateTime } from '../../utils/format'
import RequestStatusBadge from './RequestStatusBadge'
import RequestTaxonomyChips from './RequestTaxonomyChips'
import UpvoteButton from './UpvoteButton'

export default function RequestCard({ request, onUpdate, onRefresh }) {
  return (
    <article className="flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RequestStatusBadge status={request.status} />
        <span className="text-xs text-slate-500">{formatDateTime(request.created_at)}</span>
      </div>

      <Link
        className="mt-3 text-lg font-bold tracking-tight text-slate-950 transition hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
        to={`/requests/${request.id}`}
      >
        {request.topic}
      </Link>

      <RequestTaxonomyChips request={request} />

      {request.description && (
        <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">
          {request.description}
        </p>
      )}

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Requested by{' '}
            <span className="font-semibold text-slate-700">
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

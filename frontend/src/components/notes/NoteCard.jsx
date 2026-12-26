import { Link } from 'react-router-dom'
import { Badge, Chip } from '../ui'
import {
  formatDate,
  formatNumber,
  materialTypeLabel,
} from '../../utils/notes'
import StarRating from '../StarRating'

export default function NoteCard({ note }) {
  const tags = Array.isArray(note.tags) ? note.tags.slice(0, 3) : []
  const copiesCount = Number(note.copies_count ?? 0)

  return (
    <Link
      className="nx-card nx-entrance group flex h-full min-w-0 flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lifted focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      to={`/notes/${note.id}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand">{materialTypeLabel(note.material_type)}</Badge>
        {copiesCount > 0 && (
          <Badge tone="warning">
            +{copiesCount} more upload{copiesCount === 1 ? '' : 's'} of this file
          </Badge>
        )}
      </div>

      <h2 className="mt-4 line-clamp-2 text-lg font-bold tracking-tight text-fg group-hover:text-brand-700">
        {note.title}
      </h2>
      <p className="mt-1 text-sm font-medium text-fg-secondary">
        {note.subject?.name || 'Unknown subject'}
      </p>

      {tags.length > 0 && (
        <ul aria-label="Tags" className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li className="min-w-0" key={tag}>
              <Chip className="px-2 py-0.5">{tag}</Chip>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
          <span className="min-w-0 truncate font-semibold text-fg">
            {note.uploader?.name || 'Unknown uploader'}
          </span>
          <span>{note.academic_year || 'Year not set'}</span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
          <StarRating note={note} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
          <span>{formatNumber(note.download_count)} downloads</span>
          <span aria-hidden="true">·</span>
          <span>{formatDate(note.created_at)}</span>
        </div>
      </div>
    </Link>
  )
}

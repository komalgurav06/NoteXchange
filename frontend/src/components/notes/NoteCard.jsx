import { Link } from 'react-router-dom'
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
      className="group flex h-full flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
      to={`/notes/${note.id}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-100">
          {materialTypeLabel(note.material_type)}
        </span>
        {copiesCount > 0 && (
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
            +{copiesCount} more upload{copiesCount === 1 ? '' : 's'} of this file
          </span>
        )}
      </div>

      <h2 className="mt-3 line-clamp-2 text-lg font-bold tracking-tight text-slate-950 group-hover:text-indigo-700">
        {note.title}
      </h2>
      <p className="mt-1 text-sm font-medium text-slate-600">
        {note.subject?.name || 'Unknown subject'}
      </p>

      {tags.length > 0 && (
        <ul aria-label="Tags" className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <li
              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
              key={tag}
            >
              {tag}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700">
            {note.uploader?.name || 'Unknown uploader'}
          </span>
          <span>{note.academic_year || 'Year not set'}</span>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <StarRating note={note} />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>{formatNumber(note.download_count)} downloads</span>
          <span aria-hidden="true">·</span>
          <span>{formatDate(note.created_at)}</span>
        </div>
      </div>
    </Link>
  )
}

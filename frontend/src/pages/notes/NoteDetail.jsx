import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../api/client'
import {
  deleteNote,
  downloadNoteFile,
  fetchNote,
  fetchNoteCopies,
} from '../../api/notes'
import Alert from '../../components/Alert'
import ConfirmDialog from '../../components/ConfirmDialog'
import StarRating from '../../components/StarRating'
import NoteRating from '../../components/notes/NoteRating'
import NoteComments from '../../components/notes/NoteComments'
import PdfPreview from '../../components/notes/PdfPreview'
import { useAuth } from '../../auth/useAuth'
import { messageForError } from '../../utils/errors'
import {
  formatDate,
  formatFileSize,
  formatNumber,
  isNoteOwner,
  materialTypeLabel,
  noteStatusLabel,
  safePdfFilename,
} from '../../utils/notes'
import { primaryButtonClass, secondaryButtonClass } from '../../utils/styles'

function DetailItem({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-slate-900">{children}</dd>
    </div>
  )
}

export default function NoteDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [note, setNote] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [downloadState, setDownloadState] = useState({ busy: false, error: '' })
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [copies, setCopies] = useState([])
  const [copiesMeta, setCopiesMeta] = useState(null)
  const [copiesLoading, setCopiesLoading] = useState(false)
  const [copiesError, setCopiesError] = useState('')

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')
    setNotFound(false)
    setNote(null)

    fetchNote(id)
      .then((response) => {
        if (active) {
          setNote(response?.data ?? null)
        }
      })
      .catch((loadError) => {
        if (!active) {
          return
        }

        if (loadError instanceof ApiError && loadError.status === 404) {
          setNotFound(true)
        } else {
          setError(messageForError(loadError, 'The note could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [id, reloadKey])

  const noteId = note?.id
  const isCopy = Boolean(note?.is_copy)
  const copiesCount = Number(note?.copies_count ?? 0)

  useEffect(() => {
    if (!noteId || isCopy) {
      setCopies([])
      setCopiesMeta(null)
      return undefined
    }

    let active = true

    setCopiesLoading(true)
    setCopiesError('')

    fetchNoteCopies(noteId, { page: 1 })
      .then((response) => {
        if (active) {
          setCopies(response?.data ?? [])
          setCopiesMeta(response?.meta ?? null)
        }
      })
      .catch((loadError) => {
        if (active) {
          setCopiesError(messageForError(loadError, 'Other uploads could not be loaded.'))
        }
      })
      .finally(() => {
        if (active) {
          setCopiesLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [noteId, isCopy])

  async function loadMoreCopies() {
    if (!copiesMeta || copiesLoading) {
      return
    }

    setCopiesLoading(true)
    setCopiesError('')

    try {
      const response = await fetchNoteCopies(noteId, {
        page: Number(copiesMeta.current_page ?? 1) + 1,
      })
      setCopies((previous) => [...previous, ...(response?.data ?? [])])
      setCopiesMeta(response?.meta ?? copiesMeta)
    } catch (loadError) {
      setCopiesError(messageForError(loadError, 'Other uploads could not be loaded.'))
    } finally {
      setCopiesLoading(false)
    }
  }

  async function handleDownload() {
    setDownloadState({ busy: true, error: '' })

    try {
      const blob = await downloadNoteFile(note.id)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = safePdfFilename(note.title)
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setDownloadState({ busy: false, error: '' })
    } catch (downloadError) {
      setDownloadState({
        busy: false,
        error: messageForError(downloadError, 'The PDF could not be downloaded.'),
      })
    }
  }

  async function handleDelete() {
    setDeleteBusy(true)
    setDeleteError('')

    try {
      await deleteNote(note.id)
      navigate(user?.role === 'super_admin' ? '/notes' : '/my-notes', {
        replace: true,
      })
    } catch (deleteFailure) {
      setDeleteError(messageForError(deleteFailure, 'The note could not be deleted.'))
      setDeleteBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm" role="status">
        <span className="text-sm font-medium text-slate-600">Loading note...</span>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-950">Note not found</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          This note may have been removed or the link is incorrect.
        </p>
        <Link className={`${primaryButtonClass} mt-6`} to="/notes">
          Back to notes
        </Link>
      </div>
    )
  }

  if (error || !note) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center" role="alert">
        <p className="text-sm font-medium text-rose-800">
          {error || 'The note could not be loaded.'}
        </p>
        <button
          className={`${secondaryButtonClass} mt-4`}
          onClick={() => setReloadKey((value) => value + 1)}
          type="button"
        >
          Try again
        </button>
      </div>
    )
  }

  const owner = isNoteOwner(note, user)
  const isAdmin = user?.role === 'super_admin'
  const canDelete = owner || isAdmin
  const notice =
    typeof location.state?.notice === 'string' ? location.state.notice : ''

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          className="text-sm font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
          to="/notes"
        >
          Back to notes
        </Link>
        <div className="flex flex-wrap gap-2">
          {owner && (
            <Link className={secondaryButtonClass} to={`/notes/${note.id}/edit`}>
              Edit
            </Link>
          )}
          {canDelete && (
            <button
              className="inline-flex items-center justify-center rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2"
              onClick={() => {
                setDeleteError('')
                setDeleteOpen(true)
              }}
              type="button"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {notice && <Alert className="mt-4" variant="success">{notice}</Alert>}

      {note.is_copy && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This is another upload of{' '}
          {note.original ? (
            <Link
              className="font-semibold underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              to={`/notes/${note.original.id}`}
            >
              {note.original.title}
            </Link>
          ) : (
            'the original file'
          )}
          .
        </div>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-[1.55fr_0.45fr]">
        <div>
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-100">
                {materialTypeLabel(note.material_type)}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                {noteStatusLabel(note.status)}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              {note.title}
            </h1>
            <p className="mt-2 text-sm font-semibold text-slate-600">
              {note.subject?.name || 'Unknown subject'}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <StarRating note={note} />
              <span className="text-xs text-slate-500">
                {formatNumber(note.download_count)} downloads
              </span>
              <span className="text-xs text-slate-500">
                {formatNumber(note.view_count)} views
              </span>
            </div>

            {Array.isArray(note.tags) && note.tags.length > 0 && (
              <ul aria-label="Tags" className="mt-4 flex flex-wrap gap-1.5">
                {note.tags.map((tag) => (
                  <li
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
                    key={tag}
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}

            {note.description && (
              <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {note.description}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
              <button
                className={primaryButtonClass}
                disabled={downloadState.busy}
                onClick={handleDownload}
                type="button"
              >
                {downloadState.busy ? 'Preparing download...' : 'Download PDF'}
              </button>
              <Link className={secondaryButtonClass} to="/notes/new">
                Upload notes
              </Link>
            </div>

            {downloadState.error && (
              <Alert className="mt-4" variant="error">
                {downloadState.error}
              </Alert>
            )}
          </div>

          <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-bold text-slate-950">PDF preview</h2>
            <p className="mt-1 text-sm text-slate-500">
              The file is loaded securely from your session.
            </p>
            <div className="mt-4">
              <PdfPreview noteId={note.id} />
            </div>
          </section>

          <div className="mt-6">
            <NoteRating
              note={note}
              user={user}
              onUpdate={(data) => {
                if (!data) return
                setNote((prev) =>
                  prev
                    ? {
                        ...prev,
                        my_rating: data.my_rating,
                        rating_count: data.rating_count,
                        rating_average: data.rating_average,
                      }
                    : prev,
                )
              }}
            />
          </div>

          <div className="mt-6">
            <NoteComments
              note={note}
              user={user}
              onCountChange={(delta) => {
                setNote((prev) =>
                  prev
                    ? {
                        ...prev,
                        comment_count: Math.max(0, Number(prev.comment_count ?? 0) + delta),
                      }
                    : prev,
                )
              }}
            />
          </div>
        </div>

        <aside className="space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-slate-950">Note details</h2>
            <dl className="mt-4 grid gap-4">
              <DetailItem label="Department">
                {note.department?.name || 'Unknown'}
              </DetailItem>
              <DetailItem label="Semester">
                {note.semester?.label ||
                  (note.semester?.number ? `Semester ${note.semester.number}` : 'Unknown')}
              </DetailItem>
              <DetailItem label="Academic year">
                {note.academic_year || 'Not set'}
              </DetailItem>
              <DetailItem label="Professor">
                {note.professor_name || 'Not provided'}
              </DetailItem>
              <DetailItem label="Uploaded by">
                {note.uploader?.name || 'Unknown'}
              </DetailItem>
              <DetailItem label="Uploaded on">{formatDate(note.created_at)}</DetailItem>
              <DetailItem label="File size">{formatFileSize(note.file_size)}</DetailItem>
              <DetailItem label="Pages">
                {note.page_count ? formatNumber(note.page_count) : 'Not available'}
              </DetailItem>
            </dl>
          </section>

          {!note.is_copy && copiesCount > 0 && (
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-base font-bold text-slate-950">
                Other uploads of this file
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {copiesCount} other upload{copiesCount === 1 ? '' : 's'} available.
              </p>

              {copiesError && (
                <Alert className="mt-3" variant="warning">
                  {copiesError}
                </Alert>
              )}

              <ul className="mt-4 space-y-3">
                {copies.map((copy) => (
                  <li
                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
                    key={copy.id}
                  >
                    <Link
                      className="block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                      to={`/notes/${copy.id}`}
                    >
                      <p className="line-clamp-2 text-sm font-semibold text-slate-900">
                        {copy.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {copy.uploader?.name || 'Unknown uploader'} ·{' '}
                        {formatDate(copy.created_at)} ·{' '}
                        {formatNumber(copy.download_count)} downloads
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>

              {copiesLoading && copies.length === 0 && (
                <p className="mt-3 text-sm text-slate-500" role="status">
                  Loading other uploads...
                </p>
              )}

              {copiesMeta && copiesMeta.current_page < copiesMeta.last_page && (
                <button
                  className={`${secondaryButtonClass} mt-4 w-full`}
                  disabled={copiesLoading}
                  onClick={loadMoreCopies}
                  type="button"
                >
                  {copiesLoading ? 'Loading...' : 'Load more'}
                </button>
              )}
            </section>
          )}
        </aside>
      </div>

      <ConfirmDialog
        busy={deleteBusy}
        confirmLabel="Delete note"
        description={
          isAdmin && !note.is_copy
            ? 'Deleting this original removes all of its copies too. This action cannot be undone.'
            : 'This action cannot be undone. The note and its stored file will be removed.'
        }
        error={deleteError}
        onCancel={() => {
          if (!deleteBusy) {
            setDeleteOpen(false)
          }
        }}
        onConfirm={handleDelete}
        open={deleteOpen}
        title="Delete this note?"
      />
    </div>
  )
}

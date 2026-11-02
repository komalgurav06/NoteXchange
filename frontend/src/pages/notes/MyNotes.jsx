import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteNote, fetchMyNotes } from '../../api/notes'
import Alert from '../../components/Alert'
import ConfirmDialog from '../../components/ConfirmDialog'
import Pagination from '../../components/Pagination'
import { messageForError } from '../../utils/errors'
import {
  formatDate,
  formatFileSize,
  materialTypeLabel,
  noteStatusLabel,
} from '../../utils/notes'
import { primaryButtonClass, secondaryButtonClass } from '../../utils/styles'

export default function MyNotes() {
  const [notes, setNotes] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [toDelete, setToDelete] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

    fetchMyNotes({ page })
      .then((response) => {
        if (active) {
          setNotes(response?.data ?? [])
          setMeta(response?.meta ?? null)
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(messageForError(loadError, 'Your notes could not be loaded.'))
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
  }, [page, reloadKey])

  async function handleDelete() {
    if (!toDelete) {
      return
    }

    setDeleteBusy(true)
    setDeleteError('')

    try {
      await deleteNote(toDelete.id)
      setToDelete(null)
      setReloadKey((value) => value + 1)
    } catch (deleteFailure) {
      setDeleteError(messageForError(deleteFailure, 'The note could not be deleted.'))
      setDeleteBusy(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Your uploads
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            My notes
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage the notes you have shared on NoteXchange.
          </p>
        </div>
        <Link className={primaryButtonClass} to="/notes/new">
          Upload new note
        </Link>
      </div>

      {error && (
        <Alert className="mt-5" variant="error">
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm" role="status">
          <span className="text-sm font-medium text-slate-600">Loading your notes...</span>
        </div>
      ) : notes.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
          <h2 className="text-xl font-bold text-slate-950">You haven't uploaded anything yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            Start by uploading a PDF to help your classmates find useful material.
          </p>
          <Link className={`${primaryButtonClass} mt-6`} to="/notes/new">
            Upload your first note
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50/80">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500" scope="col">
                    Note
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500" scope="col">
                    Details
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500" scope="col">
                    Status
                  </th>
                  <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500" scope="col">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {notes.map((note) => (
                  <tr className="transition hover:bg-slate-50/70" key={note.id}>
                    <td className="px-5 py-4 align-top">
                      <div className="flex flex-col">
                        <Link
                          className="text-sm font-semibold text-slate-950 underline-offset-4 hover:text-indigo-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                          to={`/notes/${note.id}`}
                        >
                          {note.title}
                        </Link>
                        <p className="mt-1 text-xs text-slate-500">
                          {note.subject?.name || 'Unknown subject'} · {note.academic_year || 'N/A'}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {materialTypeLabel(note.material_type)}
                          </span>
                          {note.is_copy && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                              Copy
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 align-top text-xs text-slate-500">
                      <div className="flex flex-col gap-1">
                        <span>{formatFileSize(note.file_size)}</span>
                        <span>{formatDate(note.created_at)}</span>
                        <span>{note.download_count ?? 0} downloads</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 align-top">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                          note.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : note.status === 'rejected'
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {noteStatusLabel(note.status)}
                      </span>
                    </td>
                    <td className="px-5 py-4 align-top">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Link className={secondaryButtonClass} to={`/notes/${note.id}`}>
                          View
                        </Link>
                        <Link className={secondaryButtonClass} to={`/notes/${note.id}/edit`}>
                          Edit
                        </Link>
                        <button
                          className="inline-flex items-center justify-center rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2"
                          onClick={() => {
                            setDeleteError('')
                            setToDelete(note)
                          }}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {meta && meta.last_page > 1 && (
        <div className="mt-6">
          <Pagination
            loading={loading}
            meta={meta}
            onPageChange={setPage}
            page={page}
          />
        </div>
      )}

      <ConfirmDialog
        busy={deleteBusy}
        confirmLabel="Delete note"
        description={
          toDelete?.is_copy
            ? 'This copy will be removed. The original note will remain available.'
            : 'Deleting this original note may remove its copies. This action cannot be undone.'
        }
        error={deleteError}
        onCancel={() => {
          if (!deleteBusy) {
            setToDelete(null)
            setDeleteError('')
          }
        }}
        onConfirm={handleDelete}
        open={Boolean(toDelete)}
        title="Delete this note?"
      />
    </div>
  )
}

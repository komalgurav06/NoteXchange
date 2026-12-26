import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteNote, fetchMyNotes } from '../../api/notes'
import Alert from '../../components/Alert'
import ConfirmDialog from '../../components/ConfirmDialog'
import Pagination from '../../components/Pagination'
import { Badge, Card, EmptyState, PageHeader } from '../../components/ui'
import { messageForError } from '../../utils/errors'
import {
  formatDate,
  formatFileSize,
  materialTypeLabel,
  noteStatusLabel,
} from '../../utils/notes'
import {
  dangerButtonClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../../utils/styles'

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
      <PageHeader
        compact
        actions={
          <Link className={primaryButtonClass} to="/notes/new">
            Upload new note
          </Link>
        }
        description="Manage the notes you have shared on NoteXchange."
        eyebrow="Your uploads"
        title="My notes"
      />

      {error && (
        <Alert className="mt-5" variant="error">
          {error}
        </Alert>
      )}

      {loading ? (
        <Card className="nx-entrance mt-6 p-8 text-center" role="status">
          <span className="text-sm font-medium text-fg-secondary">Loading your notes...</span>
        </Card>
      ) : notes.length === 0 ? (
        <EmptyState
          actions={
            <Link className={primaryButtonClass} to="/notes/new">
              Upload your first note
            </Link>
          }
          className="mt-6"
          description="Start by uploading a PDF to help your classmates find useful material."
          title="You haven't uploaded anything yet"
        />
      ) : (
        <Card className="nx-panel--flush mt-6 overflow-hidden">
          <div className="nx-table-wrap">
            <table className="nx-table">
              <thead>
                <tr>
                  <th scope="col">Note</th>
                  <th scope="col">Details</th>
                  <th scope="col">Status</th>
                  <th className="text-right" scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {notes.map((note) => (
                  <tr key={note.id}>
                    <td className="align-top">
                      <div className="flex min-w-0 flex-col">
                        <Link
                          className="w-fit max-w-full rounded-md font-semibold text-fg underline-offset-4 hover:text-brand-700 hover:underline focus-visible:ring-2 focus-visible:ring-brand-500"
                          to={`/notes/${note.id}`}
                        >
                          {note.title}
                        </Link>
                        <p className="mt-1 text-xs text-fg-muted">
                          {note.subject?.name || 'Unknown subject'} · {note.academic_year || 'N/A'}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <Badge tone="brand">{materialTypeLabel(note.material_type)}</Badge>
                          {note.is_copy && <Badge tone="warning">Copy</Badge>}
                        </div>
                      </div>
                    </td>
                    <td className="align-top text-xs text-fg-muted">
                      <div className="flex flex-col gap-1">
                        <span>{formatFileSize(note.file_size)}</span>
                        <span>{formatDate(note.created_at)}</span>
                        <span>{note.download_count ?? 0} downloads</span>
                      </div>
                    </td>
                    <td className="align-top">
                      <Badge
                        tone={
                          note.status === 'approved'
                            ? 'success'
                            : note.status === 'rejected'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {noteStatusLabel(note.status)}
                      </Badge>
                    </td>
                    <td className="align-top">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Link className={secondaryButtonClass} to={`/notes/${note.id}`}>
                          View
                        </Link>
                        <Link className={secondaryButtonClass} to={`/notes/${note.id}/edit`}>
                          Edit
                        </Link>
                        <button
                          className={dangerButtonClass}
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
        </Card>
      )}

      {meta && meta.last_page > 1 && (
        <Card className="nx-panel--flush mt-6 overflow-hidden">
          <Pagination
            loading={loading}
            meta={meta}
            onPageChange={setPage}
            page={page}
          />
        </Card>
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

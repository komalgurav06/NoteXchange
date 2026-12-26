import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api/client'
import { createNoteComment, deleteComment, fetchNoteComments, updateComment } from '../../api/notes'
import ConfirmDialog from '../ConfirmDialog'
import { Skeleton } from '../ui'
import { formatDate } from '../../utils/notes'
import {
  dangerTextButtonClass,
  fieldClass,
  primaryButtonClass,
  secondaryButtonClass,
  textButtonClass,
} from '../../utils/styles'

function CommentItem(props) {
  const comment = props.comment || {}
  const isAdmin = props.isAdmin
  const onReply = props.onReply
  const onEdit = props.onEdit
  const onDelete = props.onDelete
  const replyFormFor = props.replyFormFor
  const replyText = props.replyText
  const setReplyText = props.setReplyText
  const onSubmitReply = props.onSubmitReply
  const replySending = props.replySending
  const replyError = props.replyError

  const showReplyButton = !comment.parent_id && comment.deleted !== true
  const replies = Array.isArray(comment.replies) ? comment.replies : []
  const canEdit = comment.is_mine && !comment.deleted
  const canDelete = comment.is_mine || isAdmin

  return (
    <article className="nx-list-item min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="max-w-full truncate text-sm font-semibold text-fg">{comment.user && comment.user.name ? comment.user.name : 'Unknown'}</span>
          <span className="text-xs text-fg-muted">{formatDate(comment.created_at)}</span>
          {comment.edited_at ? <span className="text-xs text-fg-muted">edited</span> : null}
        </div>
        <div className="nx-toolbar">
          {canEdit ? <button type="button" className={`${textButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500`} onClick={function(){ onEdit(comment) }}>Edit</button> : null}
          {canDelete ? <button type="button" className={`${dangerTextButtonClass} focus-visible:ring-2 focus-visible:ring-brand-500`} onClick={function(){ onDelete(comment) }}>Delete</button> : null}
        </div>
      </div>
      {comment.deleted ? <p className="nx-hint mt-2">This comment was deleted.</p> : <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-fg-secondary">{comment.body}</p>}
      {showReplyButton ? <button type="button" className={`${textButtonClass} mt-2`} onClick={function(){ onReply(comment) }}>Reply</button> : null}
      {replyFormFor === comment.id ? (
        <div className="nx-field mt-3 rounded-card border border-line bg-surface-subtle p-3">
          <label className="nx-label" htmlFor={'reply-' + comment.id}>Reply</label>
          <textarea id={'reply-' + comment.id} className={fieldClass(Boolean(replyError))} rows={3} maxLength={1000} value={replyText} onChange={function(e){ setReplyText(e.target.value) }} />
          <div className="nx-toolbar mt-2">
            <button type="button" className={primaryButtonClass} disabled={replySending || replyText.trim() === ''} onClick={function(){ onSubmitReply(comment) }}>{replySending ? 'Sending...' : 'Reply'}</button>
            <button type="button" className={secondaryButtonClass} onClick={function(){ onReply(null) }}>Cancel</button>
          </div>
          {replyError ? <p className="nx-field-error" role="alert">{replyError}</p> : null}
        </div>
      ) : null}
      {replies.length > 0 ? (
        <div className="mt-4 border-l-2 border-line pl-4">
          <div className="nx-list">
            {replies.map(function(reply) {
              return (
                <article key={reply.id} className="nx-list-item bg-surface-subtle">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="max-w-full truncate text-sm font-semibold text-fg">{reply.user && reply.user.name ? reply.user.name : 'Unknown'}</span>
                      <span className="text-xs text-fg-muted">{formatDate(reply.created_at)}</span>
                      {reply.edited_at ? <span className="text-xs text-fg-muted">edited</span> : null}
                    </div>
                  </div>
                  {reply.deleted ? <p className="nx-hint mt-2">This comment was deleted.</p> : <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-fg-secondary">{reply.body}</p>}
                </article>
              )
            })}
          </div>
          {typeof comment.replies_count === 'number' && comment.replies_count > replies.length ? <p className="nx-hint mt-2">Showing the first 20 replies</p> : null}
        </div>
      ) : null}
    </article>
  )
}

export default function NoteComments({ note, user, onCountChange }) {
  const [comments, setComments] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [formText, setFormText] = useState('')
  const [sending, setSending] = useState(false)
  const [formError, setFormError] = useState('')
  const [postedMsg, setPostedMsg] = useState('')
  const [replyFormFor, setReplyFormFor] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [replySending, setReplySending] = useState(false)
  const [replyError, setReplyError] = useState('')
  const [editFor, setEditFor] = useState(null)
  const [editText, setEditText] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const requestRef = useRef({ page: 1, id: note && note.id ? note.id : null })
  const formRef = useRef(null)
  const onCountChangeRef = useRef(onCountChange)
  const isAdmin = user && user.role === 'super_admin'
  const count = typeof (note && note.comment_count) === 'number' ? note.comment_count : 0

  useEffect(function() { onCountChangeRef.current = onCountChange }, [onCountChange])
  useEffect(function() { requestRef.current = { page: page, id: note && note.id ? note.id : null } }, [page, note && note.id])

  useEffect(function() {
    if (!note || !note.id) { return }
    var active = true
    var controller = new AbortController()
    setLoading(true)
    setError('')
    fetchNoteComments(note.id, { page: page, signal: controller.signal })
      .then(function(response) {
        if (!active) { return }
        if (requestRef.current.page !== page || requestRef.current.id !== note.id) { return }
        var data = response && Array.isArray(response.data) ? response.data : []
        if (page === 1) {
          setComments(data)
        } else {
          setComments(function(prev) { return prev.concat(data) })
        }
        setMeta(response && response.meta ? response.meta : null)
      })
      .catch(function(loadError) {
        if (!active || (loadError && loadError.name === 'AbortError')) { return }
        if (requestRef.current.page !== page || requestRef.current.id !== note.id) { return }
        if (loadError instanceof ApiError && loadError.status === 0) {
          setError('Unable to reach the server. Check your connection and try again.')
        } else if (loadError instanceof ApiError && loadError.status === 401) {
          setError('Your session has expired. Please log in again.')
        } else if (loadError instanceof ApiError && loadError.status === 404) {
          setError('Note not found.')
        } else {
          setError('Comments could not be loaded.')
        }
      })
      .finally(function() { if (active) { setLoading(false) } })
    return function() { active = false; controller.abort() }
  }, [note && note.id, page, reloadKey])

  function submitForm(e) {
    e.preventDefault()
    if (sending) { return }
    var text = formText.trim()
    if (text === '') { return }
    if (text.length > 1000) { setFormError('Comment must be 1000 characters or less.'); return }
    setSending(true)
    setFormError('')
    setPostedMsg('')
    createNoteComment(note.id, { body: text })
      .then(function(res) {
        var newComment = res && res.data ? res.data : null
        if (newComment) {
          if (page === 1) {
            setComments(function(prev) { return [newComment].concat(prev) })
          }
          setFormText('')
          setPostedMsg('Comment posted.')
          if (onCountChangeRef.current) { onCountChangeRef.current(1) }
          if (formRef.current) { formRef.current.focus() }
          setTimeout(function(){ setPostedMsg('') }, 2000)
        }
      })
      .catch(function(err) {
        if (err instanceof ApiError) {
          if (err.status === 422) { setFormError(err.message || 'Please review the highlighted fields and try again.') }
          else if (err.status === 429) { setFormError('You are commenting too fast, please wait a moment') }
          else { setFormError(err.message || 'Comment could not be posted.') }
        } else { setFormError('Unable to reach the server. Check your connection and try again.') }
      })
      .finally(function(){ setSending(false) })
  }

  function openReply(c) {
    if (!c) { setReplyFormFor(null); setReplyText(''); setReplyError(''); return }
    setReplyFormFor(c.id); setReplyText(''); setReplyError('')
  }

  function submitReply(c) {
    if (replySending) { return }
    var text = replyText.trim()
    if (text === '') { return }
    if (text.length > 1000) { setReplyError('Comment must be 1000 characters or less.'); return }
    setReplySending(true)
    setReplyError('')
    createNoteComment(note.id, { body: text, parent_id: c.id })
      .then(function(res) {
        var newReply = res && res.data ? res.data : null
        if (newReply) {
          setComments(function(prev) {
            return prev.map(function(pc) {
              if (pc.id === c.id) {
                var replies = Array.isArray(pc.replies) ? pc.replies.concat([newReply]) : [newReply]
                return { ...pc, replies: replies, replies_count: (pc.replies_count || 0) + 1 }
              }
              return pc
            })
          })
          setReplyFormFor(null)
          setReplyText('')
        }
      })
      .catch(function(err) {
        if (err instanceof ApiError) {
          if (err.status === 422) { setReplyError(err.message || 'Please review the highlighted fields and try again.') }
          else if (err.status === 429) { setReplyError(err.message || 'You are commenting too fast, please wait a moment') }
          else { setReplyError(err.message || 'Reply could not be posted.') }
        } else { setReplyError('Unable to reach the server. Check your connection and try again.') }
      })
      .finally(function(){ setReplySending(false) })
  }

  function startEdit(c) {
    if (c.deleted) { return }
    setEditFor(c.id); setEditText(c.body || ''); setEditError('')
  }
  function cancelEdit() { setEditFor(null); setEditText(''); setEditError('') }

  function saveEdit(c) {
    if (editSaving) { return }
    var text = editText.trim()
    if (text === '') { setEditError('Comment cannot be empty.'); return }
    if (text.length > 1000) { setEditError('Comment must be 1000 characters or less.'); return }
    setEditSaving(true)
    setEditError('')
    updateComment(c.id, { body: text })
      .then(function(res) {
        var updated = res && res.data ? res.data : null
        if (updated) {
          setComments(function(prev) {
            return prev.map(function(pc) {
              if (pc.id === c.id) {
                return { ...pc, body: updated.body, edited_at: updated.edited_at }
              }
              if (Array.isArray(pc.replies)) {
                return { ...pc, replies: pc.replies.map(function(r) { return r.id === c.id ? { ...r, body: updated.body, edited_at: updated.edited_at } : r }) }
              }
              return pc
            })
          })
          cancelEdit()
        }
      })
      .catch(function(err) {
        if (err instanceof ApiError) {
          if (err.status === 422) { setEditError(err.message || 'Please review the highlighted fields and try again.') }
          else if (err.status === 403) { setEditError('Forbidden.') }
          else { setEditError(err.message || 'Comment could not be updated.') }
        } else { setEditError('Unable to reach the server. Check your connection and try again.') }
      })
      .finally(function(){ setEditSaving(false) })
  }

  function requestDelete(c) { setDeleteTarget(c); setDeleteError('') }
  function confirmDelete() {
    if (!deleteTarget || deleteBusy) { return }
    setDeleteBusy(true)
    setDeleteError('')
    deleteComment(deleteTarget.id)
      .then(function() {
        setComments(function(prev) {
          var next = []
          for (var i = 0; i < prev.length; i += 1) {
            var pc = prev[i]
            if (pc.id === deleteTarget.id) {
              if (Array.isArray(pc.replies) && pc.replies.length > 0) {
                if (onCountChangeRef.current) { onCountChangeRef.current(-1) }
                next.push({ ...pc, deleted: true, body: null })
                continue
              }
              if (onCountChangeRef.current) { onCountChangeRef.current(-1) }
              continue
            }
            next.push(pc)
          }
          return next
        })
        setDeleteTarget(null)
      })
      .catch(function(err) {
        if (err instanceof ApiError) {
          if (err.status === 403) { setDeleteError('Forbidden.') }
          else { setDeleteError(err.message || 'Comment could not be deleted.') }
        } else { setDeleteError('Unable to reach the server. Check your connection and try again.') }
        setDeleteBusy(false)
        return
      })
      .then(function(){ setDeleteBusy(false) })
  }

  return (
    <section className="nx-panel mt-6">
      <div className="nx-panel-head">
        <div>
          <p className="nx-eyebrow">Conversation</p>
          <h2 className="nx-panel-title mt-1">Discussion ({count})</h2>
        </div>
      </div>
      <div className="nx-panel__body">
        <form onSubmit={submitForm} className="nx-field">
          <label className="nx-label" htmlFor="comment-form">Add a comment</label>
          <textarea id="comment-form" ref={formRef} className={fieldClass(Boolean(formError))} rows={4} maxLength={1000} placeholder="Share your thoughts..." value={formText} onChange={function(e){ setFormText(e.target.value); setFormError('') }} aria-describedby="comment-counter comment-form-error" />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span id="comment-counter" className="nx-hint">{formText.length}/1000</span>
            <button type="submit" className={primaryButtonClass} disabled={sending || formText.trim() === ''}>{sending ? 'Posting...' : 'Post comment'}</button>
          </div>
          {formError ? <p id="comment-form-error" className="nx-field-error" role="alert" aria-live="polite">{formError}</p> : null}
          {postedMsg ? <p className="nx-hint text-success" aria-live="polite">{postedMsg}</p> : null}
        </form>
        <div className="nx-list mt-6" aria-live="polite">
          {loading && page === 1 ? (
            <div className="nx-list" aria-live="polite" role="status">
              <span className="sr-only">Loading comments...</span>
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </div>
          ) : null}
          {!loading && error ? (
            <div className="nx-alert nx-alert--error flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-danger">{error}</p>
              <button type="button" className={secondaryButtonClass} onClick={function(){ setReloadKey(function(k){ return k+1 }) }}>Retry</button>
            </div>
          ) : null}
          {!loading && !error && comments.length === 0 ? <p className="text-sm text-fg-secondary">No comments yet. Start the discussion.</p> : null}
          {!loading && !error ? comments.map(function(c) {
            return (
              <div key={c.id} className="min-w-0">
                {editFor === c.id && !c.deleted ? (
                  <div className="nx-list-item nx-field">
                    <textarea className={fieldClass(Boolean(editError))} rows={3} maxLength={1000} value={editText} onChange={function(e){ setEditText(e.target.value) }} aria-label="Edit comment" />
                    <div className="nx-toolbar">
                      <button type="button" className={primaryButtonClass} disabled={editSaving || editText.trim() === ''} onClick={function(){ saveEdit(c) }}>{editSaving ? 'Saving...' : 'Save'}</button>
                      <button type="button" className={secondaryButtonClass} onClick={cancelEdit}>Cancel</button>
                    </div>
                    {editError ? <p className="nx-field-error" role="alert">{editError}</p> : null}
                  </div>
                ) : (
                  <CommentItem comment={c} isAdmin={isAdmin} onReply={openReply} onEdit={startEdit} onDelete={requestDelete} replyFormFor={replyFormFor} replyText={replyText} setReplyText={setReplyText} onSubmitReply={submitReply} replySending={replySending} replyError={replyError} />
                )}
              </div>
            )
          }) : null}
          {meta && meta.current_page < meta.last_page ? (
            <button type="button" className={secondaryButtonClass} disabled={loading} onClick={function(){ setPage(function(p){ return p+1 }) }}>{loading ? 'Loading...' : 'Load more comments'}</button>
          ) : null}
        </div>
      </div>
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete comment?" description="This action cannot be undone." confirmLabel="Delete" busy={deleteBusy} error={deleteError} onCancel={function(){ if (!deleteBusy) { setDeleteTarget(null); setDeleteError('') } }} onConfirm={confirmDelete} />
    </section>
  )
}

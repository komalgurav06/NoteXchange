import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api/client'
import { createNoteComment, deleteComment, fetchNoteComments, updateComment } from '../../api/notes'
import ConfirmDialog from '../ConfirmDialog'
import { formatDate } from '../../utils/notes'
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../../utils/styles'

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
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">{comment.user && comment.user.name ? comment.user.name : 'Unknown'}</span>
          <span className="text-xs text-slate-500">{formatDate(comment.created_at)}</span>
          {comment.edited_at ? <span className="text-xs text-slate-500">edited</span> : null}
        </div>
        <div className="flex items-center gap-2">
          {canEdit ? <button type="button" className="text-xs font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600" onClick={function(){ onEdit(comment) }}>Edit</button> : null}
          {canDelete ? <button type="button" className="text-xs font-semibold text-rose-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600" onClick={function(){ onDelete(comment) }}>Delete</button> : null}
        </div>
      </div>
      {comment.deleted ? <p className="mt-2 text-sm text-slate-600">This comment was deleted.</p> : <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{comment.body}</p>}
      {showReplyButton ? <button type="button" className="mt-2 text-xs font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600" onClick={function(){ onReply(comment) }}>Reply</button> : null}
      {replyFormFor === comment.id ? (
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <label className="block text-sm font-semibold text-slate-800" htmlFor={'reply-' + comment.id}>Reply</label>
          <textarea id={'reply-' + comment.id} className={'mt-1.5 ' + fieldClass(Boolean(replyError))} rows={3} maxLength={1000} value={replyText} onChange={function(e){ setReplyText(e.target.value) }} />
          <div className="mt-2 flex items-center gap-2">
            <button type="button" className={primaryButtonClass} disabled={replySending || replyText.trim() === ''} onClick={function(){ onSubmitReply(comment) }}>{replySending ? 'Sending...' : 'Reply'}</button>
            <button type="button" className={secondaryButtonClass} onClick={function(){ onReply(null) }}>Cancel</button>
          </div>
          {replyError ? <p className="mt-2 text-sm text-rose-700" role="alert">{replyError}</p> : null}
        </div>
      ) : null}
      {replies.length > 0 ? (
        <div className="mt-4 border-l-2 border-slate-200 pl-4">
          <div className="space-y-3">
            {replies.map(function(reply) {
              return (
                <article key={reply.id} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{reply.user && reply.user.name ? reply.user.name : 'Unknown'}</span>
                      <span className="text-xs text-slate-500">{formatDate(reply.created_at)}</span>
                      {reply.edited_at ? <span className="text-xs text-slate-500">edited</span> : null}
                    </div>
                  </div>
                  {reply.deleted ? <p className="mt-2 text-sm text-slate-600">This comment was deleted.</p> : <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{reply.body}</p>}
                </article>
              )
            })}
          </div>
          {typeof comment.replies_count === 'number' && comment.replies_count > replies.length ? <p className="mt-2 text-xs text-slate-500">Showing the first 20 replies</p> : null}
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
          else if (err.status === 429) { setReplyError('You are commenting too fast, please wait a moment') }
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
    <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-slate-950">Discussion ({count})</h2>
      <form onSubmit={submitForm} className="mt-4">
        <label className="block text-sm font-semibold text-slate-800" htmlFor="comment-form">Add a comment</label>
        <textarea id="comment-form" ref={formRef} className={'mt-1.5 ' + fieldClass(Boolean(formError))} rows={4} maxLength={1000} placeholder="Share your thoughts..." value={formText} onChange={function(e){ setFormText(e.target.value); setFormError('') }} aria-describedby="comment-counter comment-form-error" />
        <div className="mt-2 flex items-center justify-between">
          <span id="comment-counter" className="text-xs text-slate-500">{formText.length}/1000</span>
          <button type="submit" className={primaryButtonClass} disabled={sending || formText.trim() === ''}>{sending ? 'Posting...' : 'Post comment'}</button>
        </div>
        {formError ? <p id="comment-form-error" className="mt-2 text-sm text-rose-700" role="alert" aria-live="polite">{formError}</p> : null}
        {postedMsg ? <p className="mt-2 text-sm text-emerald-700" aria-live="polite">{postedMsg}</p> : null}
      </form>
      <div className="mt-6 space-y-4" aria-live="polite">
        {loading && page === 1 ? (
          <div className="space-y-3" aria-live="polite" role="status">
            <span className="sr-only">Loading comments...</span>
            <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : null}
        {!loading && error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center">
            <p className="text-sm text-rose-700">{error}</p>
            <button type="button" className={secondaryButtonClass} onClick={function(){ setReloadKey(function(k){ return k+1 }) }}>Retry</button>
          </div>
        ) : null}
        {!loading && !error && comments.length === 0 ? <p className="text-sm text-slate-600">No comments yet. Start the discussion.</p> : null}
        {!loading && !error ? comments.map(function(c) {
          return (
            <div key={c.id}>
              {editFor === c.id && !c.deleted ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <textarea className={fieldClass(Boolean(editError))} rows={3} maxLength={1000} value={editText} onChange={function(e){ setEditText(e.target.value) }} aria-label="Edit comment" />
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" className={primaryButtonClass} disabled={editSaving || editText.trim() === ''} onClick={function(){ saveEdit(c) }}>{editSaving ? 'Saving...' : 'Save'}</button>
                    <button type="button" className={secondaryButtonClass} onClick={cancelEdit}>Cancel</button>
                  </div>
                  {editError ? <p className="mt-2 text-sm text-rose-700" role="alert">{editError}</p> : null}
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
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete comment?" description="This action cannot be undone." confirmLabel="Delete" busy={deleteBusy} error={deleteError} onCancel={function(){ if (!deleteBusy) { setDeleteTarget(null); setDeleteError('') } }} onConfirm={confirmDelete} />
    </section>
  )
}

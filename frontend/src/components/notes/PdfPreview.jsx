import { useEffect, useState } from 'react'
import { fetchNoteFile } from '../../api/notes'
import { messageForError } from '../../utils/errors'
import { secondaryButtonClass } from '../../utils/styles'

export default function PdfPreview({ noteId }) {
  const [retryKey, setRetryKey] = useState(0)
  const [state, setState] = useState({ status: 'loading', url: '', error: '' })

  useEffect(() => {
    let active = true

    setState({ status: 'loading', url: '', error: '' })

    fetchNoteFile(noteId)
      .then((blob) => {
        if (!active) {
          return
        }

        const url = URL.createObjectURL(blob)
        setState({ status: 'ready', url, error: '' })
      })
      .catch((error) => {
        if (!active) {
          return
        }

        setState({
          status: 'error',
          url: '',
          error: messageForError(error, 'The PDF preview could not be loaded.'),
        })
      })

    return () => {
      active = false
    }
  }, [noteId, retryKey])

  useEffect(() => {
    return () => {
      if (state.url) {
        URL.revokeObjectURL(state.url)
      }
    }
  }, [state.url])

  if (state.status === 'loading') {
    return (
      <div
        className="flex min-h-80 animate-pulse items-center justify-center rounded-2xl border border-slate-200 bg-slate-100"
        role="status"
      >
        <span className="text-sm font-medium text-slate-500">Loading PDF preview...</span>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5" role="alert">
        <p className="text-sm font-medium text-rose-700">{state.error}</p>
        <button
          className={`${secondaryButtonClass} mt-3`}
          onClick={() => setRetryKey((value) => value + 1)}
          type="button"
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <div>
      <iframe
        className="nx-keep-white h-[65vh] min-h-80 w-full rounded-2xl border border-slate-200 bg-white"
        src={state.url}
        title="PDF preview"
      />
      <div className="mt-2 flex justify-end">
        <a
          className="text-sm font-semibold text-indigo-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
          href={state.url}
          rel="noreferrer"
          target="_blank"
        >
          Open in new tab
        </a>
      </div>
    </div>
  )
}

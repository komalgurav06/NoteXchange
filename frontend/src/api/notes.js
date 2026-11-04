import { apiRequest } from './client'

export function fetchNotes(params = {}) {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null && item !== '') {
          searchParams.append(key, String(item))
        }
      }

      continue
    }

    searchParams.append(key, String(value))
  }

  const query = searchParams.toString()

  return apiRequest(`/api/notes${query ? `?${query}` : ''}`)
}

export function fetchMyNotes(params = {}) {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue
    }

    searchParams.append(key, String(value))
  }

  const query = searchParams.toString()

  return apiRequest(`/api/my/notes${query ? `?${query}` : ''}`)
}

export function fetchNote(id) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}`)
}

export function fetchNoteCopies(id, params = {}) {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue
    }

    searchParams.append(key, String(value))
  }

  const query = searchParams.toString()

  return apiRequest(`/api/notes/${encodeURIComponent(id)}/copies${query ? `?${query}` : ''}`)
}

export function fetchNoteFile(id) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}/file`, {
    responseType: 'blob',
    cache: 'no-store',
  })
}

export function downloadNoteFile(id) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}/download`, {
    responseType: 'blob',
    cache: 'no-store',
  })
}

export function createNote(formData) {
  return apiRequest('/api/notes', {
    method: 'POST',
    body: formData,
  })
}

export function updateNote(id, body) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  })
}

export function deleteNote(id) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export function updateNoteRating(id, value) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}/rating`, {
    method: 'PUT',
    body: { value },
  })
}

export function removeNoteRating(id) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}/rating`, {
    method: 'DELETE',
  })
}

export function fetchNoteComments(id, params = {}) {
  const searchParams = new URLSearchParams()

  const { signal, ...rest } = params || {}

  for (const [key, value] of Object.entries(rest)) {
    if (value === undefined || value === null || value === '') {
      continue
    }

    searchParams.append(key, String(value))
  }

  const query = searchParams.toString()

  return apiRequest(
    `/api/notes/${encodeURIComponent(id)}/comments${query ? `?${query}` : ''}`,
    { signal },
  )
}

export function createNoteComment(id, body) {
  return apiRequest(`/api/notes/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    body,
  })
}

export function updateComment(id, body) {
  return apiRequest(`/api/comments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  })
}

export function deleteComment(id) {
  return apiRequest(`/api/comments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

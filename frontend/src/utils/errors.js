import { ApiError } from '../api/client'

export function messageForError(error, fallback) {
  if (error instanceof ApiError) {
    if (error.status === 0) {
      return 'Unable to reach the server. Check your connection and try again.'
    }

    if (error.status === 429) {
      return 'Too many requests. Please wait a moment and try again.'
    }

    return error.message || fallback
  }

  return fallback
}

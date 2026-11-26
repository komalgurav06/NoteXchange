import { apiRequest } from './client'

function withQuery(path, params, options = {}) {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue
    }

    searchParams.append(key, String(value))
  }

  const query = searchParams.toString()

  return apiRequest(`${path}${query ? `?${query}` : ''}`, options)
}

export function fetchRequests(params = {}, options = {}) {
  return withQuery('/api/requests', params, options)
}

export function fetchMyRequests(params = {}, options = {}) {
  return withQuery('/api/requests/my', params, options)
}

export function fetchMyUpvotedRequests(params = {}, options = {}) {
  return withQuery('/api/requests/my-upvoted', params, options)
}

export function fetchRequest(id, options = {}) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}`, options)
}

export function createRequest(body) {
  return apiRequest('/api/requests', { method: 'POST', body })
}

export function upvoteRequest(id) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/upvote`, { method: 'PUT' })
}

export function removeUpvote(id) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/upvote`, { method: 'DELETE' })
}

export function fulfillRequest(id, noteId) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/fulfill`, {
    method: 'POST',
    body: { note_id: noteId },
  })
}

export function closeRequest(id) {
  return apiRequest(`/api/requests/${encodeURIComponent(id)}/close`, { method: 'POST' })
}

export function removeRequest(id, reason) {
  return apiRequest(`/api/admin/requests/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: { reason },
  })
}

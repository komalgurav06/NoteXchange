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

export function fetchNotifications(params = {}, options = {}) {
  return withQuery('/api/notifications', params, options)
}

export function fetchUnreadCount(options = {}) {
  return apiRequest('/api/notifications/unread-count', options)
}

export function markNotificationRead(id) {
  return apiRequest(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: 'POST',
  })
}

export function markAllNotificationsRead() {
  return apiRequest('/api/notifications/read-all', { method: 'POST' })
}

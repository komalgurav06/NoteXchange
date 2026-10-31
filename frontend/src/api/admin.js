import { apiRequest } from './client'

function registrationPath(id) {
  return `/api/admin/registrations/${encodeURIComponent(id)}`
}

function actionPath(id, action) {
  return `/api/admin/users/${encodeURIComponent(id)}/${action}`
}

export function fetchRegistrations({ status = 'pending', page = 1 } = {}) {
  const params = new URLSearchParams()

  if (status) {
    params.set('status', status)
  }

  if (page > 1) {
    params.set('page', String(page))
  }

  const query = params.toString()

  return apiRequest(`/api/admin/registrations${query ? `?${query}` : ''}`)
}

export function fetchRegistration(id) {
  return apiRequest(registrationPath(id))
}

export function fetchIdCard(id) {
  return apiRequest(`/api/admin/users/${encodeURIComponent(id)}/id-card`, {
    responseType: 'blob',
    cache: 'no-store',
  })
}

export function approveUser(id) {
  return apiRequest(actionPath(id, 'approve'), { method: 'POST' })
}

export function rejectUser(id, reason) {
  return apiRequest(actionPath(id, 'reject'), {
    method: 'POST',
    body: { reason },
  })
}

export function suspendUser(id, reason) {
  return apiRequest(actionPath(id, 'suspend'), {
    method: 'POST',
    body: { reason },
  })
}

export function reactivateUser(id) {
  return apiRequest(actionPath(id, 'reactivate'), { method: 'POST' })
}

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

function subjectPath(id, action = '') {
  return `/api/admin/subjects/${encodeURIComponent(id)}${action ? `/${action}` : ''}`
}

function withQuery(path, params) {
  const searchParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue
    }

    searchParams.set(key, String(value))
  }

  const query = searchParams.toString()

  return `${path}${query ? `?${query}` : ''}`
}

export function fetchAdminSubjects({
  department_id = '',
  semester_id = '',
  suggestion_status = '',
  is_active = '',
  q = '',
  page = 1,
} = {}) {
  return apiRequest(
    withQuery('/api/admin/subjects', {
      department_id,
      semester_id,
      suggestion_status,
      is_active,
      q,
      page,
    }),
  )
}

export function createSubject(body) {
  return apiRequest('/api/admin/subjects', {
    method: 'POST',
    body,
  })
}

export function updateSubject(id, body) {
  return apiRequest(subjectPath(id), {
    method: 'PATCH',
    body,
  })
}

export function approveSubject(id, body) {
  return apiRequest(subjectPath(id, 'approve'), {
    method: 'POST',
    body,
  })
}

export function rejectSubject(id, reason) {
  return apiRequest(subjectPath(id, 'reject'), {
    method: 'POST',
    body: { reason },
  })
}

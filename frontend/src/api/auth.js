import { apiRequest } from './client'

export function fetchMe() {
  return apiRequest('/api/me')
}

export function loginRequest(email, password) {
  return apiRequest('/api/login', {
    method: 'POST',
    body: { email, password },
  })
}

export function logoutRequest() {
  return apiRequest('/api/logout', { method: 'POST' })
}

export function registerStudent(formData) {
  return apiRequest('/api/register', {
    method: 'POST',
    body: formData,
  })
}

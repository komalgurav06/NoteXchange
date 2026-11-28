import { apiRequest } from './client'

export function fetchSubjects(
  { department_id = '', semester_id = '' } = {},
  options = {},
) {
  const params = new URLSearchParams()

  if (department_id) {
    params.set('department_id', department_id)
  }

  if (semester_id) {
    params.set('semester_id', semester_id)
  }

  const query = params.toString()

  return apiRequest(`/api/subjects${query ? `?${query}` : ''}`, options)
}

export function suggestSubject({ department_id, semester_id, name }) {
  return apiRequest('/api/subjects/suggest', {
    method: 'POST',
    body: { department_id, semester_id, name },
  })
}

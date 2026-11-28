import { apiRequest } from './client'

export function fetchDepartments(options = {}) {
  return apiRequest('/api/departments', options)
}

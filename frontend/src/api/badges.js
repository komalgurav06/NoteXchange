import { apiRequest } from './client'

export function fetchBadges(options = {}) {
  return apiRequest('/api/badges', options)
}

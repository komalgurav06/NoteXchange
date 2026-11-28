import { apiRequest } from './client'
import { isObjectId } from '../utils/notes'
import { PERIOD_OPTIONS, SCOPE_OPTIONS } from '../utils/points'

const SCOPES = SCOPE_OPTIONS.map((option) => option.value)
const PERIODS = PERIOD_OPTIONS.map((option) => option.value)

function withQuery(path, params, options) {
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

export function fetchLeaderboard(params = {}, options = {}) {
  const scope = SCOPES.includes(params.scope) ? params.scope : 'college'
  const period = PERIODS.includes(params.period) ? params.period : 'all'
  const parsedPage = Number.parseInt(params.page ?? '1', 10)
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.min(parsedPage, 5) : 1

  const query = { scope, period, page }

  if (scope === 'department' && isObjectId(params.department_id)) {
    query.department_id = params.department_id
  }

  if (scope === 'subject' && isObjectId(params.subject_id)) {
    query.subject_id = params.subject_id
  }

  return withQuery('/api/leaderboard', query, options)
}

export function fetchMyLeaderboard(options = {}) {
  return apiRequest('/api/leaderboard/me', options)
}

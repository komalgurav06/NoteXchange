const rawBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '')

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

const DEFAULT_ERROR_MESSAGES = {
  0: 'Unable to reach the server. Check your connection and try again.',
  401: 'Your session has expired. Please log in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  409: 'This action could not be completed because the record has changed.',
  419: 'Your session expired. Please refresh the page and try again.',
  422: 'Please review the highlighted fields and try again.',
  429: 'Too many attempts. Please wait a moment and try again.',
  500: 'Something went wrong on the server. Please try again.',
}

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null, retryAfter = null, data = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.retryAfter = retryAfter
    this.data = data
  }

  fieldError(field) {
    return this.errors?.[field]?.[0] ?? ''
  }
}

function notifyAuthFailure(path, error) {
  if (typeof window === 'undefined' || path.startsWith('/api/login')) {
    return
  }

  if (error.status === 401) {
    window.dispatchEvent(new CustomEvent('notexchange:auth-lost'))
  } else if (error.status === 403 && /not approved/i.test(error.message)) {
    window.dispatchEvent(
      new CustomEvent('notexchange:account-suspended', {
        detail: { message: error.message },
      }),
    )
  }
}

function readCookie(name) {
  const prefix = `${name}=`
  const entry = document.cookie.split('; ').find((item) => item.startsWith(prefix))

  if (!entry) {
    return null
  }

  const value = entry.slice(prefix.length)

  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

let csrfCookieRequest = null

async function requestCsrfCookie() {
  let response

  try {
    response = await fetch(`${API_BASE_URL}/sanctum/csrf-cookie`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
  } catch {
    throw new ApiError(DEFAULT_ERROR_MESSAGES[0], { status: 0 })
  }

  if (!response.ok) {
    throw new ApiError(
      'Unable to start a secure session. Please refresh the page and try again.',
      { status: response.status },
    )
  }

  return readCookie('XSRF-TOKEN')
}

async function csrfToken({ force = false } = {}) {
  const existingToken = readCookie('XSRF-TOKEN')

  if (existingToken && !force) {
    return existingToken
  }

  if (!csrfCookieRequest) {
    csrfCookieRequest = requestCsrfCookie().finally(() => {
      csrfCookieRequest = null
    })
  }

  return csrfCookieRequest
}

async function toApiError(response) {
  const text = await response.text()
  let data = null

  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  const message =
    (typeof data?.message === 'string' && data.message.trim()) ||
    DEFAULT_ERROR_MESSAGES[response.status] ||
    `Request failed with status ${response.status}.`

  const errors =
    data?.errors && typeof data.errors === 'object' ? data.errors : null

  return new ApiError(message, {
    status: response.status,
    errors,
    retryAfter: response.headers.get('Retry-After'),
    data,
  })
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers,
    responseType = 'json',
    retry = true,
    signal,
    cache,
  } = options

  const upperMethod = method.toUpperCase()
  const isStateChanging = STATE_CHANGING_METHODS.has(upperMethod)
  const requestHeaders = { Accept: 'application/json', ...headers }

  let payload = body

  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    requestHeaders['Content-Type'] = 'application/json'
    payload = typeof body === 'string' ? body : JSON.stringify(body)
  }

  if (isStateChanging) {
    const token = await csrfToken()

    if (token) {
      requestHeaders['X-XSRF-TOKEN'] = token
    }
  }

  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: upperMethod,
      credentials: 'include',
      headers: requestHeaders,
      body: payload,
      signal,
      cache,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw error
    }

    throw new ApiError(DEFAULT_ERROR_MESSAGES[0], { status: 0 })
  }

  if (response.status === 419 && isStateChanging && retry) {
    await csrfToken({ force: true })

    return apiRequest(path, { ...options, retry: false })
  }

  if (!response.ok) {
    const error = await toApiError(response)
    notifyAuthFailure(path, error)
    throw error
  }

  if (response.status === 204) {
    return null
  }

  if (responseType === 'blob') {
    return response.blob()
  }

  const contentType = response.headers.get('content-type') ?? ''

  if (contentType.includes('application/json')) {
    return response.json()
  }

  return response.text()
}

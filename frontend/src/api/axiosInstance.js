import axios from 'axios'

export const ACCESS_TOKEN_STORAGE_KEY = 'access_token'

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export function getStoredAccessToken() {
  return sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY)
}

export function setStoredAccessToken(token) {
  sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token)
}

export function clearStoredAccessToken() {
  sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY)
}

export function extractApiErrorMessage(error) {
  if (!error || !error.response) {
    if (error?.code === 'ECONNABORTED') {
      return 'Request timed out. Please try again.'
    }
    return 'Unable to connect to the server. Please verify the backend is running and try again.'
  }

  const { status, data } = error.response
  const detail = data?.detail

  if (status === 422) {
    if (Array.isArray(detail) && detail.length > 0) {
      const messages = detail
        .map((item) => (typeof item?.msg === 'string' ? item.msg : null))
        .filter(Boolean)
      if (messages.length > 0) {
        return messages.join(' ')
      }
    }
    if (typeof detail === 'string' && detail.trim()) {
      return detail
    }
    return 'Please check your input and try again.'
  }

  if (status === 400) {
    return typeof detail === 'string' && detail.trim()
      ? detail
      : 'Invalid request. Please check your input.'
  }

  if (status === 401) {
    return typeof detail === 'string' && detail.trim()
      ? detail
      : 'Authentication failed. Please sign in again.'
  }

  if (status === 403) {
    return typeof detail === 'string' && detail.trim()
      ? detail
      : 'You do not have permission to perform this action.'
  }

  if (status === 404) {
    return typeof detail === 'string' && detail.trim()
      ? detail
      : 'The requested resource was not found.'
  }

  if (status === 409) {
    return typeof detail === 'string' && detail.trim()
      ? detail
      : 'This action conflicts with existing records.'
  }

  if (status >= 500) {
    return 'A server error occurred. Please try again later.'
  }

  return typeof detail === 'string' && detail.trim()
    ? detail
    : 'An unexpected error occurred. Please try again.'
}

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

axiosInstance.interceptors.request.use(
  (config) => {
    const token = getStoredAccessToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const requestUrl = error?.config?.url || ''
    const isLoginRequest = requestUrl.endsWith('/auth/login')
    const hadAuthHeader = Boolean(error?.config?.headers?.Authorization)

    if (status === 401 && !isLoginRequest && hadAuthHeader) {
      clearStoredAccessToken()
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler()
      }
    }

    error.userMessage = extractApiErrorMessage(error)
    return Promise.reject(error)
  },
)

export default axiosInstance

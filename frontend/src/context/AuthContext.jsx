import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { changePasswordRequest, loginRequest } from '../api/authApi'
import {
  clearStoredAccessToken,
  getStoredAccessToken,
  setStoredAccessToken,
  setUnauthorizedHandler,
} from '../api/axiosInstance'
import { getEmployeeById, getEmployeeRoles } from '../api/employeeApi'
import { AuthContext } from './authContextObject'

function parseJwtPayload(token) {
  if (!token || typeof token !== 'string') {
    return null
  }

  const parts = token.split('.')
  if (parts.length !== 3) {
    return null
  }

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

function isJwtStructurallyValidAndUnexpired(token) {
  const payload = parseJwtPayload(token)
  if (!payload || !payload.sub || !payload.credential_version || typeof payload.exp !== 'number') {
    return false
  }
  return Date.now() < payload.exp * 1000
}

function getTokenSubject(token) {
  const payload = parseJwtPayload(token)
  return typeof payload?.sub === 'string' ? payload.sub : null
}

function loadInitialToken() {
  const stored = getStoredAccessToken()
  if (!stored) {
    return null
  }
  if (!isJwtStructurallyValidAndUnexpired(stored)) {
    clearStoredAccessToken()
    return null
  }
  return stored
}

export function AuthProvider({ children }) {
  const [accessToken, setAccessToken] = useState(() => loadInitialToken())
  const [authNotice, setAuthNotice] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)
  const [currentUserRoles, setCurrentUserRoles] = useState([])
  const hasTokenRef = useRef(Boolean(accessToken))

  useEffect(() => {
    hasTokenRef.current = Boolean(accessToken)
  }, [accessToken])

  useEffect(() => {
    if (!accessToken) {
      return
    }

    const employeeId = getTokenSubject(accessToken)
    if (!employeeId) {
      return
    }

    let cancelled = false

    async function loadSessionIdentity() {
      const [profileResult, rolesResult] = await Promise.allSettled([
        getEmployeeById(employeeId),
        getEmployeeRoles(employeeId),
      ])

      if (cancelled) {
        return
      }

      if (profileResult.status === 'fulfilled') {
        setCurrentUser(profileResult.value)
      } else {
        setCurrentUser(null)
      }

      if (rolesResult.status === 'fulfilled' && Array.isArray(rolesResult.value)) {
        setCurrentUserRoles(rolesResult.value)
      } else {
        setCurrentUserRoles([])
      }
    }

    loadSessionIdentity()

    return () => {
      cancelled = true
    }
  }, [accessToken])

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null)
  }, [])

  const logout = useCallback((notice = null) => {
    clearStoredAccessToken()
    setAccessToken(null)
    setCurrentUser(null)
    setCurrentUserRoles([])
    setAuthNotice(notice)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!hasTokenRef.current) {
        return
      }
      setAccessToken(null)
      setCurrentUser(null)
      setCurrentUserRoles([])
      setAuthNotice({
        type: 'error',
        text: 'Your session has expired or is invalid. Please sign in again.',
      })
    })

    return () => {
      setUnauthorizedHandler(null)
    }
  }, [])

  const login = useCallback(async ({ email, password }) => {
    const data = await loginRequest({
      email: email.trim(),
      password,
    })

    if (!data?.access_token) {
      throw new Error('Authentication response did not include an access token.')
    }

    setStoredAccessToken(data.access_token)
    setAccessToken(data.access_token)
    setAuthNotice(null)
    return data
  }, [])

  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    const data = await changePasswordRequest({
      currentPassword,
      newPassword,
    })

    clearStoredAccessToken()
    setAccessToken(null)
    setCurrentUser(null)
    setCurrentUserRoles([])
    setAuthNotice({
      type: 'success',
      text: data?.message || 'Password updated successfully. Please log in again.',
    })
    return data
  }, [])

  const value = useMemo(
    () => ({
      accessToken,
      isAuthenticated: Boolean(accessToken),
      currentUser,
      currentUserRoles,
      authNotice,
      clearAuthNotice,
      login,
      logout,
      changePassword,
    }),
    [
      accessToken,
      currentUser,
      currentUserRoles,
      authNotice,
      clearAuthNotice,
      login,
      logout,
      changePassword,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

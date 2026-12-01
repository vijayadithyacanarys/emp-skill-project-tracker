import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getAllocations } from '../api/allocationApi'
import {
  getActiveAssignments,
  getManagerAssignmentSummaries,
} from '../api/assessmentApi'
import { changePasswordRequest, loginRequest } from '../api/authApi'
import {
  clearStoredAccessToken,
  extractApiErrorMessage,
  getStoredAccessToken,
  setStoredAccessToken,
  setUnauthorizedHandler,
} from '../api/axiosInstance'
import { getEmployeeById, getEmployees } from '../api/employeeApi'
import { getActiveModules } from '../api/moduleApi'
import { getProjects } from '../api/projectApi'
import { getEmployeeRoles } from '../api/roleApi'
import { getSkills } from '../api/skillApi'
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
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '=',
    )
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

function isJwtStructurallyValidAndUnexpired(token) {
  const payload = parseJwtPayload(token)
  if (
    !payload ||
    !payload.sub ||
    !payload.credential_version ||
    typeof payload.exp !== 'number'
  ) {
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

function isUnexpectedProbeError(result) {
  if (!result || result.status === 'fulfilled') return false
  const status = result.reason?.response?.status
  return status !== 403 && status !== 404
}

function getProbeErrorMessage(reason) {
  if (typeof reason?.userMessage === 'string') {
    return reason.userMessage
  }
  return extractApiErrorMessage(reason)
}

const DEFAULT_CAPABILITIES = {
  projects: false,
  employees: false,
  allocations: false,
  skills: false,
  trainingModules: false,
  trainingAssessments: false,
  mySkillGapModules: false,
  myAssignments: false,
}

const ADMIN_CAPABILITIES = {
  projects: true,
  employees: true,
  allocations: true,
  skills: true,
  trainingModules: true,
  trainingAssessments: true,
  mySkillGapModules: true,
  myAssignments: true,
}

export function AuthProvider({ children }) {
  const [accessToken, setAccessToken] = useState(() => loadInitialToken())
  const [authNotice, setAuthNotice] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)
  const [currentUserRoles, setCurrentUserRoles] = useState([])
  const [isManagerRole, setIsManagerRole] = useState(false)
  const [workspaceRole, setWorkspaceRole] = useState('unknown')
  const [capabilities, setCapabilities] = useState(DEFAULT_CAPABILITIES)
  const [identityError, setIdentityError] = useState(null)
  const [identityAttempt, setIdentityAttempt] = useState(0)
  const [identityLoading, setIdentityLoading] = useState(() =>
    Boolean(loadInitialToken()),
  )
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
      Promise.resolve().then(() => {
        clearStoredAccessToken()
        setAccessToken(null)
        setCurrentUser(null)
        setCurrentUserRoles([])
        setIsManagerRole(false)
        setWorkspaceRole('unknown')
        setCapabilities(DEFAULT_CAPABILITIES)
        setIdentityError(null)
        setIdentityLoading(false)
      })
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
        setCurrentUser({ employee_id: employeeId })
      }

      if (rolesResult.status === 'fulfilled') {
        const loadedRoles = Array.isArray(rolesResult.value)
          ? rolesResult.value
          : []
        setCurrentUserRoles(loadedRoles)

        const hasAdmin = loadedRoles.some((role) => role.role_name === 'Admin')
        const hasManager = loadedRoles.some(
          (role) => role.role_name === 'Manager',
        )
        const hasEmployee = loadedRoles.some(
          (role) => role.role_name === 'Employee',
        )

        if (hasAdmin) {
          setWorkspaceRole('admin')
          setIsManagerRole(hasManager)
          setCapabilities(ADMIN_CAPABILITIES)
          setIdentityError(null)
          setIdentityLoading(false)
          return
        }

        if (hasManager) {
          setWorkspaceRole('manager')
          setIsManagerRole(true)
          setIdentityLoading(false)
          const [
            modulesRes,
            assignmentsRes,
            reportsRes,
            projectsRes,
            employeesRes,
            allocationsRes,
            skillsRes,
          ] = await Promise.allSettled([
            getActiveModules(),
            getActiveAssignments(),
            getManagerAssignmentSummaries(),
            getProjects(),
            getEmployees(),
            getAllocations(),
            getSkills(),
          ])

          if (cancelled) {
            return
          }

          const unexpectedCapabilityError = [
            modulesRes,
            assignmentsRes,
            reportsRes,
            projectsRes,
            employeesRes,
            allocationsRes,
            skillsRes,
          ].find(isUnexpectedProbeError)

          setCapabilities({
            projects: projectsRes.status === 'fulfilled',
            employees: employeesRes.status === 'fulfilled',
            allocations: allocationsRes.status === 'fulfilled',
            skills: skillsRes.status === 'fulfilled',
            trainingModules: modulesRes.status === 'fulfilled',
            trainingAssessments:
              assignmentsRes.status === 'fulfilled' ||
              reportsRes.status === 'fulfilled',
            mySkillGapModules: false,
            myAssignments: false,
          })
          setIdentityError(
            unexpectedCapabilityError
              ? `Unable to verify all permissions (${getProbeErrorMessage(unexpectedCapabilityError.reason)}).`
              : null,
          )
          setIdentityLoading(false)
          return
        }

        setWorkspaceRole(hasEmployee ? 'employee' : 'unknown')
        setIsManagerRole(false)
        setCapabilities(DEFAULT_CAPABILITIES)
        setIdentityError(null)
        setIdentityLoading(false)
        return
      }

      setCurrentUserRoles([])
      setWorkspaceRole('unknown')
      setIsManagerRole(false)
      setIdentityLoading(false)

      const roleRequestStatus = rolesResult.reason?.response?.status
      if (roleRequestStatus === 401) {
        setCapabilities(DEFAULT_CAPABILITIES)
        setIdentityLoading(false)
        return
      }
      const roleRequestError = isUnexpectedProbeError(rolesResult)
        ? `Unable to verify your session roles (${getProbeErrorMessage(rolesResult.reason)}). Please retry.`
        : null
      if (roleRequestError) setIdentityError(roleRequestError)

      const [
        modulesRes,
        assignmentsRes,
        reportsRes,
        projectsRes,
        employeesRes,
        allocationsRes,
        skillsRes,
      ] = await Promise.allSettled([
        getActiveModules(),
        getActiveAssignments(),
        getManagerAssignmentSummaries(),
        getProjects(),
        getEmployees(),
        getAllocations(),
        getSkills(),
      ])

      if (cancelled) {
        return
      }

      const managerConfirmedFromApi =
        modulesRes.status === 'fulfilled' ||
        assignmentsRes.status === 'fulfilled' ||
        reportsRes.status === 'fulfilled'

      const unexpectedManagerProbeError = [
        modulesRes,
        assignmentsRes,
        reportsRes,
      ].find(isUnexpectedProbeError)

      if (!managerConfirmedFromApi && unexpectedManagerProbeError) {
        setCapabilities(DEFAULT_CAPABILITIES)
        setIdentityError(
          roleRequestError ||
            `Unable to verify your workspace role (${getProbeErrorMessage(unexpectedManagerProbeError.reason)}). Please retry.`,
        )
        setIdentityLoading(false)
        return
      }

      if (!managerConfirmedFromApi) {
        setIsManagerRole(false)
        setWorkspaceRole('unknown')
        setCapabilities(DEFAULT_CAPABILITIES)
        setIdentityError(roleRequestError)
        setIdentityLoading(false)
        return
      }

      const unexpectedResourceError = [
        projectsRes,
        employeesRes,
        allocationsRes,
        skillsRes,
      ].find(isUnexpectedProbeError)

      setIsManagerRole(managerConfirmedFromApi)
      if (managerConfirmedFromApi) setWorkspaceRole('manager')
      setCapabilities({
        projects: projectsRes.status === 'fulfilled',
        employees:
          profileResult.status === 'fulfilled' ||
          employeesRes.status === 'fulfilled',
        allocations: allocationsRes.status === 'fulfilled',
        skills: skillsRes.status === 'fulfilled',
        trainingModules: modulesRes.status === 'fulfilled',
        trainingAssessments:
          assignmentsRes.status === 'fulfilled' ||
          reportsRes.status === 'fulfilled',
        mySkillGapModules: false,
        myAssignments: false,
      })
      setIdentityError(
        unexpectedResourceError
          ? `Unable to verify all workspace permissions (${getProbeErrorMessage(unexpectedResourceError.reason)}). Please retry.`
          : roleRequestError,
      )
      setIdentityLoading(false)
    }

    loadSessionIdentity()

    return () => {
      cancelled = true
    }
  }, [accessToken, identityAttempt])

  const clearAuthNotice = useCallback(() => {
    setAuthNotice(null)
  }, [])

  const resetIdentityState = useCallback(() => {
    setCurrentUser(null)
    setCurrentUserRoles([])
    setIsManagerRole(false)
    setWorkspaceRole('unknown')
    setCapabilities(DEFAULT_CAPABILITIES)
    setIdentityError(null)
    setIdentityLoading(false)
  }, [])

  const retryIdentityCheck = useCallback(() => {
    if (!accessToken) return
    setIdentityError(null)
    setIdentityLoading(true)
    setIdentityAttempt((count) => count + 1)
  }, [accessToken])

  const updateCurrentUserData = useCallback((updatedProfile) => {
    if (updatedProfile) {
      setCurrentUser(updatedProfile)
    }
  }, [])

  const logout = useCallback(
    (notice = null) => {
      clearStoredAccessToken()
      setAccessToken(null)
      resetIdentityState()
      setAuthNotice(notice)
    },
    [resetIdentityState],
  )

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (!hasTokenRef.current) {
        return
      }
      setAccessToken(null)
      resetIdentityState()
      setAuthNotice({
        type: 'error',
        text: 'Your session has expired or is invalid. Please sign in again.',
      })
    })

    return () => {
      setUnauthorizedHandler(null)
    }
  }, [resetIdentityState])

  const login = useCallback(async ({ email, password }) => {
    const data = await loginRequest({
      email: email.trim(),
      password,
    })

    if (!data?.access_token) {
      throw new Error('Authentication response did not include an access token.')
    }

    setStoredAccessToken(data.access_token)
    setIdentityError(null)
    setIdentityLoading(true)
    setAccessToken(data.access_token)
    setAuthNotice(null)
    return data
  }, [])

  const changePassword = useCallback(
    async ({ currentPassword, newPassword }) => {
      const data = await changePasswordRequest({
        currentPassword,
        newPassword,
      })

      clearStoredAccessToken()
      setAccessToken(null)
      resetIdentityState()
      setAuthNotice({
        type: 'success',
        text: data?.message || 'Password updated successfully. Please log in again.',
      })
      return data
    },
    [resetIdentityState],
  )

  const isAdmin = useMemo(
    () => currentUserRoles.some((role) => role.role_name === 'Admin'),
    [currentUserRoles],
  )

  const isManager = useMemo(
    () => !isAdmin && isManagerRole,
    [isAdmin, isManagerRole],
  )

  const isEmployee = useMemo(
    () =>
      !isAdmin &&
      !isManagerRole &&
      currentUserRoles.some((role) => role.role_name === 'Employee'),
    [isAdmin, isManagerRole, currentUserRoles],
  )

  const canAccessEmployeeWorkspace = useMemo(
    () => !isAdmin && !isManager,
    [isAdmin, isManager],
  )

  const value = useMemo(
    () => ({
      accessToken,
      isAuthenticated: Boolean(accessToken),
      identityLoading,
      identityError,
      retryIdentityCheck,
      currentUser,
      updateCurrentUserData,
      currentUserRoles,
      isAdmin,
      isManager,
      isEmployee,
      workspaceRole,
      canAccessEmployeeWorkspace,
      capabilities,
      authNotice,
      clearAuthNotice,
      login,
      logout,
      changePassword,
    }),
    [
      accessToken,
      identityLoading,
      identityError,
      retryIdentityCheck,
      currentUser,
      updateCurrentUserData,
      currentUserRoles,
      isAdmin,
      isManager,
      isEmployee,
      workspaceRole,
      canAccessEmployeeWorkspace,
      capabilities,
      authNotice,
      clearAuthNotice,
      login,
      logout,
      changePassword,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

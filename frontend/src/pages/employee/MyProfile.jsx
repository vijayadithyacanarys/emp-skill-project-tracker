import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployeeById, updateEmployee } from '../../api/employeeApi'
import { Button } from '../../components/common/Button'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { Input } from '../../components/common/Input'
import { Loader } from '../../components/common/Loader'
import { PageHeader } from '../../components/common/PageHeader'
import { StatusBadge } from '../../components/common/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import '../ManagementPages.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

export function MyProfile() {
  const {
    currentUser,
    updateCurrentUserData,
    currentUserRoles,
    isAdmin,
    isManager,
    workspaceRole,
  } = useAuth()
  const employeeId = currentUser?.employee_id || null

  const hasProfileDetails = Boolean(currentUser?.name && currentUser?.email)
  const [profile, setProfile] = useState(
    hasProfileDetails ? currentUser : null,
  )
  const [isLoading, setIsLoading] = useState(!hasProfileDetails)
  const [loadError, setLoadError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState(currentUser?.name || '')
  const [email, setEmail] = useState(currentUser?.email || '')
  const [validationErrors, setValidationErrors] = useState({})
  const [saveError, setSaveError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    if (!employeeId) return undefined
    let isCurrent = true

    getEmployeeById(employeeId)
      .then((data) => {
        if (!isCurrent) return
        setProfile(data)
        setName(data.name || '')
        setEmail(data.email || '')
        setLoadError(null)
        setIsLoading(false)
      })
      .catch((error) => {
        if (!isCurrent) return
        setLoadError(getErrorMessage(error))
        setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [employeeId, reloadCount])

  const roleLabel =
    currentUserRoles.length > 0
      ? currentUserRoles.map((r) => r.role_name).join(', ')
      : isAdmin
        ? 'Admin'
        : isManager
          ? 'Manager'
          : workspaceRole === 'employee'
            ? 'Employee'
            : 'Workspace unverified'

  const startEditing = () => {
    setName(profile?.name || '')
    setEmail(profile?.email || '')
    setValidationErrors({})
    setSaveError(null)
    setSuccessMessage(null)
    setIsEditing(true)
  }

  const cancelEditing = () => {
    setName(profile?.name || '')
    setEmail(profile?.email || '')
    setValidationErrors({})
    setSaveError(null)
    setIsEditing(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!profile?.employee_id) return

    const trimmedName = name.trim()
    const trimmedEmail = email.trim()
    const nextErrors = {}

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      nextErrors.name = 'Name must be between 2 and 100 characters.'
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setValidationErrors(nextErrors)
      return
    }

    setValidationErrors({})
    setSaveError(null)
    setSuccessMessage(null)
    setIsSaving(true)

    try {
      // Backend restricts non-Admins to updating only name and email on their own record.
      const updated = await updateEmployee(profile.employee_id, {
        name: trimmedName,
        email: trimmedEmail,
      })
      setProfile(updated)
      updateCurrentUserData(updated)
      setName(updated.name || '')
      setEmail(updated.email || '')
      setIsEditing(false)
      setSuccessMessage('Profile updated successfully.')
    } catch (error) {
      setSaveError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="management-page">
      <PageHeader
        title="My Profile"
        description="View your employee profile and update permitted contact details."
        actions={
          <div className="management-page__toolbar-actions">
            <Link to="/change-password" className="btn btn--secondary btn--sm">
              Change Password
            </Link>
            {profile && !isEditing && (
              <Button type="button" size="sm" onClick={startEditing}>
                Edit profile
              </Button>
            )}
          </div>
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}

      {loadError && (
        <ErrorMessage
          message={loadError}
          onRetry={() => {
            setIsLoading(true)
            setReloadCount((c) => c + 1)
          }}
        />
      )}

      {isLoading ? (
        <div className="data-table-state">
          <Loader size="md" label="Loading profile" />
          <p className="data-table-state__text">Loading your profile...</p>
        </div>
      ) : (
        profile && (
          <section className="card management-page__card">
            <div className="management-page__section-header">
              <div>
                <h2 className="management-page__section-title">
                  Personal details
                </h2>
                <p className="management-page__section-description">
                  Experience years, account status, and role assignments are
                  administrator-managed.
                </p>
              </div>
            </div>

            {isEditing ? (
              <form className="management-page__form" onSubmit={handleSubmit}>
                {saveError && <ErrorMessage message={saveError} />}

                <div className="management-page__form-grid">
                  <Input
                    label="Full name"
                    name="name"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value)
                      setValidationErrors((prev) => ({ ...prev, name: '' }))
                    }}
                    error={validationErrors.name}
                    required
                  />
                  <Input
                    label="Email address"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      setValidationErrors((prev) => ({ ...prev, email: '' }))
                    }}
                    error={validationErrors.email}
                    required
                  />
                </div>

                <dl className="management-page__detail-grid">
                  <div>
                    <dt>Experience</dt>
                    <dd>{profile.experience_years} years (read-only)</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>
                      <StatusBadge status={profile.status} />
                    </dd>
                  </div>
                </dl>

                <div className="management-page__toolbar-actions">
                  <Button type="submit" loading={isSaving}>
                    Save changes
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={cancelEditing}
                    disabled={isSaving}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <dl className="management-page__detail-grid">
                <div>
                  <dt>Full name</dt>
                  <dd>{profile.name}</dd>
                </div>
                <div>
                  <dt>Email address</dt>
                  <dd>{profile.email}</dd>
                </div>
                <div>
                  <dt>Experience</dt>
                  <dd>{profile.experience_years} years</dd>
                </div>
                <div>
                  <dt>Account status</dt>
                  <dd>
                    <StatusBadge status={profile.status} />
                  </dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>{roleLabel}</dd>
                </div>
                <div>
                  <dt>Employee ID</dt>
                  <dd className="management-page__mono">
                    {profile.employee_id}
                  </dd>
                </div>
              </dl>
            )}
          </section>
        )
      )}
    </div>
  )
}

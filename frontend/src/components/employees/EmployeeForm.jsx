import { useId, useState } from 'react'
import { Button } from '../common/Button'
import { EmptyState } from '../common/EmptyState'
import { ErrorMessage } from '../common/ErrorMessage'
import { Input } from '../common/Input'
import { Loader } from '../common/Loader'

export function EmployeeForm({
  employee = null,
  canEditPrivilegedFields = false,
  roles = [],
  rolesLoading = false,
  rolesError = null,
  onRetryRoles,
  isSubmitting = false,
  submitError = null,
  onSubmit,
}) {
  const formId = useId()
  const isEditing = Boolean(employee)
  const [name, setName] = useState(() => employee?.name || '')
  const [email, setEmail] = useState(() => employee?.email || '')
  const [experienceYears, setExperienceYears] = useState(() =>
    String(employee?.experience_years ?? 0),
  )
  const [roleIds, setRoleIds] = useState([])
  const [validationErrors, setValidationErrors] = useState({})

  const handleSubmit = (event) => {
    event.preventDefault()

    const nextErrors = {}
    const normalizedName = name.trim()
    const normalizedEmail = email.trim()
    const shouldSubmitExperience =
      !isEditing || canEditPrivilegedFields
    const experience = Number(experienceYears)

    if (normalizedName.length < 2 || normalizedName.length > 100) {
      nextErrors.name = 'Name must be between 2 and 100 characters.'
    }
    if (
      shouldSubmitExperience &&
      (!Number.isFinite(experience) || experience < 0)
    ) {
      nextErrors.experienceYears = 'Experience must be zero or greater.'
    }
    if (!isEditing && roleIds.length === 0) {
      nextErrors.roleIds = 'Select at least one role.'
    }

    setValidationErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      return
    }

    const employeeData = {
      name: normalizedName,
      email: normalizedEmail,
    }

    if (shouldSubmitExperience) {
      employeeData.experience_years = experience
    }

    if (!isEditing) {
      employeeData.role_ids = roleIds.map(Number)
      employeeData.status = 'active'
    }

    onSubmit(employeeData)
  }

  const handleRoleChange = (event) => {
    setRoleIds(
      Array.from(event.target.selectedOptions, (option) => option.value),
    )
    setValidationErrors((current) => ({ ...current, roleIds: null }))
  }

  const canCreate =
    isEditing || (!rolesLoading && !rolesError && roles.length > 0)

  return (
    <form id={formId} className="employee-form" onSubmit={handleSubmit}>
      {submitError && <ErrorMessage message={submitError} />}

      <Input
        label="Name"
        name="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        autoComplete="name"
        error={validationErrors.name}
        required
      />

      <Input
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="email"
        required
      />

      {(!isEditing || canEditPrivilegedFields) && (
        <div className="field-group">
          <label className="field-label" htmlFor={`${formId}-experience`}>
            Experience (years)
          </label>
          <input
            id={`${formId}-experience`}
            className={`field-input${validationErrors.experienceYears ? ' field-input--error' : ''}`}
            name="experience_years"
            type="number"
            min="0"
            step="any"
            value={experienceYears}
            onChange={(event) => setExperienceYears(event.target.value)}
            aria-invalid={Boolean(validationErrors.experienceYears)}
            aria-describedby={
              validationErrors.experienceYears
                ? `${formId}-experience-error`
                : undefined
            }
            required
          />
          {validationErrors.experienceYears && (
            <p
              id={`${formId}-experience-error`}
              className="field-error"
              role="alert"
            >
              {validationErrors.experienceYears}
            </p>
          )}
        </div>
      )}

      {isEditing && !canEditPrivilegedFields && (
        <p className="field-hint">
          Experience: {employee.experience_years} years. Only an Admin can
          update this field.
        </p>
      )}

      {!isEditing && (
        <div className="field-group">
          <label className="field-label" htmlFor={`${formId}-roles`}>
            Initial roles
          </label>
          {rolesLoading ? (
            <div className="employee-form__role-loading">
              <Loader size="sm" label="Loading roles" />
              <span>Loading available roles...</span>
            </div>
          ) : rolesError ? (
            <ErrorMessage message={rolesError} onRetry={onRetryRoles} />
          ) : roles.length === 0 ? (
            <EmptyState
              title="No roles available"
              description="The employee creation endpoint requires at least one role."
            />
          ) : (
            <>
              <select
                id={`${formId}-roles`}
                className={`field-input employee-form__roles${validationErrors.roleIds ? ' field-input--error' : ''}`}
                value={roleIds}
                onChange={handleRoleChange}
                multiple
                size={Math.min(roles.length, 5)}
                required
                aria-invalid={Boolean(validationErrors.roleIds)}
                aria-describedby={
                  validationErrors.roleIds
                    ? `${formId}-roles-error`
                    : `${formId}-roles-hint`
                }
              >
                {roles.map((role) => (
                  <option key={role.role_id} value={role.role_id}>
                    {role.role_name}
                  </option>
                ))}
              </select>
              <p id={`${formId}-roles-hint`} className="field-hint">
                Select one or more roles for the new employee.
              </p>
              {validationErrors.roleIds && (
                <p
                  id={`${formId}-roles-error`}
                  className="field-error"
                  role="alert"
                >
                  {validationErrors.roleIds}
                </p>
              )}
            </>
          )}
        </div>
      )}

      <Button
        type="submit"
        loading={isSubmitting}
        disabled={!canCreate}
        fullWidth
      >
        {isEditing ? 'Save changes' : 'Create employee'}
      </Button>
    </form>
  )
}

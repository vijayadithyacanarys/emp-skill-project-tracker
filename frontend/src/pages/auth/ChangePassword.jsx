import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { PasswordInput } from '../../components/common/PasswordInput'
import { useAuth } from '../../hooks/useAuth'
import { validateChangePasswordForm } from '../../utils/validators'
import './ChangePassword.css'

export function ChangePassword() {
  const { changePassword } = useAuth()
  const navigate = useNavigate()

  const [formValues, setFormValues] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormValues((prev) => ({ ...prev, [name]: value }))

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }))
    }
    if (apiError) {
      setApiError('')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setApiError('')

    const errors = validateChangePasswordForm(formValues)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      await changePassword({
        currentPassword: formValues.currentPassword,
        newPassword: formValues.newPassword,
      })
      navigate('/login', { replace: true })
    } catch (error) {
      setApiError(
        error?.userMessage ||
          error?.message ||
          'Unable to update password. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="auth-page auth-page--embedded">
      <section
        className="auth-card"
        aria-labelledby="change-password-heading"
      >
        <header className="auth-header">
          <p className="auth-eyebrow">Account Security</p>
          <h1 id="change-password-heading" className="auth-title">
            Change password
          </h1>
          <p className="auth-subtitle">
            Updating your password will sign you out so you can log in with your
            new credentials.
          </p>
        </header>

        {apiError && (
          <div className="alert alert--error" role="alert">
            {apiError}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <PasswordInput
            id="current-password"
            name="currentPassword"
            label="Current password"
            placeholder="Enter current password"
            autoComplete="current-password"
            value={formValues.currentPassword}
            onChange={handleChange}
            error={fieldErrors.currentPassword}
            disabled={isSubmitting}
            required
          />

          <PasswordInput
            id="new-password"
            name="newPassword"
            label="New password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            hint="Use at least 8 characters, different from your current password."
            value={formValues.newPassword}
            onChange={handleChange}
            error={fieldErrors.newPassword}
            disabled={isSubmitting}
            required
          />

          <PasswordInput
            id="confirm-password"
            name="confirmPassword"
            label="Confirm new password"
            placeholder="Re-enter new password"
            autoComplete="new-password"
            value={formValues.confirmPassword}
            onChange={handleChange}
            error={fieldErrors.confirmPassword}
            disabled={isSubmitting}
            required
          />

          <div className="change-password-actions">
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
              fullWidth
            >
              {isSubmitting ? 'Updating password...' : 'Update password'}
            </Button>

            <Link
              to="/dashboard"
              className="back-link"
              aria-disabled={isSubmitting}
              onClick={(event) => {
                if (isSubmitting) {
                  event.preventDefault()
                }
              }}
            >
              Back to dashboard
            </Link>
          </div>
        </form>
      </section>
    </div>
  )
}

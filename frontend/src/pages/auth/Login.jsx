import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { PasswordInput } from '../../components/common/PasswordInput'
import { useAuth } from '../../hooks/useAuth'
import { validateLoginForm } from '../../utils/validators'
import './Login.css'

const FORGOT_PASSWORD_MESSAGE =
  'Self-service password recovery is not available. Please contact your administrator.'

export function Login() {
  const { login, authNotice, clearAuthNotice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [formValues, setFormValues] = useState({
    email: '',
    password: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [showForgotMessage, setShowForgotMessage] = useState(false)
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
    if (authNotice) {
      clearAuthNotice()
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setApiError('')
    setShowForgotMessage(false)
    if (authNotice) {
      clearAuthNotice()
    }

    const errors = validateLoginForm(formValues)
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      await login(formValues)
      const requestedPath = location.state?.from?.pathname
      const targetPath =
        requestedPath && requestedPath !== '/login' ? requestedPath : '/dashboard'
      navigate(targetPath, { replace: true })
    } catch (error) {
      setApiError(
        error?.userMessage ||
          error?.message ||
          'Unable to sign in. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-heading">
        <header className="auth-header">
          <p className="auth-eyebrow">Employee Skill &amp; Project Tracker</p>
          <h1 id="login-heading" className="auth-title">
            Sign in
          </h1>
          <p className="auth-subtitle">
            Enter your work email and password to access your account.
          </p>
        </header>

        {authNotice && (
          <div
            className={`alert alert--${authNotice.type}`}
            role={authNotice.type === 'error' ? 'alert' : 'status'}
          >
            {authNotice.text}
          </div>
        )}

        {apiError && (
          <div className="alert alert--error" role="alert">
            {apiError}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <Input
            id="login-email"
            name="email"
            type="email"
            label="Email address"
            placeholder="name@company.com"
            autoComplete="email"
            value={formValues.email}
            onChange={handleChange}
            error={fieldErrors.email}
            disabled={isSubmitting}
            required
          />

          <PasswordInput
            id="login-password"
            name="password"
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={formValues.password}
            onChange={handleChange}
            error={fieldErrors.password}
            disabled={isSubmitting}
            required
          />

          <div className="login-actions-row">
            <button
              type="button"
              className="forgot-password-link"
              onClick={() => setShowForgotMessage((prev) => !prev)}
              disabled={isSubmitting}
            >
              Forgot password?
            </button>
          </div>

          {showForgotMessage && (
            <div className="alert alert--info" role="status">
              {FORGOT_PASSWORD_MESSAGE}
            </div>
          )}

          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            fullWidth
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
      </section>
    </main>
  )
}

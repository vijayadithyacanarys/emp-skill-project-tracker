const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(email) {
  const trimmed = typeof email === 'string' ? email.trim() : ''
  if (!trimmed) {
    return 'Email is required.'
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.'
  }
  return ''
}

export function validateLoginForm({ email, password }) {
  const errors = {}

  const emailError = validateEmail(email)
  if (emailError) {
    errors.email = emailError
  }

  if (!password) {
    errors.password = 'Password is required.'
  }

  return errors
}

export function validateChangePasswordForm({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  const errors = {}

  if (!currentPassword) {
    errors.currentPassword = 'Current password is required.'
  }

  if (!newPassword) {
    errors.newPassword = 'New password is required.'
  } else if (newPassword.length < 8) {
    errors.newPassword = 'New password must be at least 8 characters.'
  } else if (currentPassword && newPassword === currentPassword) {
    errors.newPassword = 'New password must differ from current password.'
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm password is required.'
  } else if (newPassword && confirmPassword !== newPassword) {
    errors.confirmPassword = 'New password and confirmation must match.'
  }

  return errors
}

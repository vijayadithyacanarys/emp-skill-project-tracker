import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { Loader } from '../components/common/Loader'
import { useAuth } from '../hooks/useAuth'

export function ProtectedRoute() {
  const {
    isAuthenticated,
    identityLoading,
    identityError,
    retryIdentityCheck,
  } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (identityLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.75rem',
        }}
      >
        <Loader size="lg" label="Loading user session" />
      </div>
    )
  }

  return (
    <>
      {identityError && (
        <div style={{ padding: '1rem 1.5rem 0' }}>
          <ErrorMessage message={identityError} onRetry={retryIdentityCheck} />
          <p className="management-page__hint">
            Workspace data remains protected by backend authorization. Some
            sections may show their own connection or permission errors.
          </p>
        </div>
      )}
      <Outlet />
    </>
  )
}

import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Dashboard } from '../pages/Dashboard'
import { ChangePassword } from '../pages/auth/ChangePassword'
import { Login } from '../pages/auth/Login'
import { ProtectedRoute } from './ProtectedRoute'

function PublicLoginRoute() {
  const { isAuthenticated } = useAuth()

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return <Login />
}

export function AppRoutes() {
  const { isAuthenticated } = useAuth()
  const defaultPath = isAuthenticated ? '/dashboard' : '/login'

  return (
    <Routes>
      <Route path="/login" element={<PublicLoginRoute />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/change-password" element={<ChangePassword />} />
      </Route>

      <Route path="/" element={<Navigate to={defaultPath} replace />} />
      <Route path="*" element={<Navigate to={defaultPath} replace />} />
    </Routes>
  )
}

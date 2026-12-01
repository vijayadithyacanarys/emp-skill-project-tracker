import { Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '../components/layout/AdminLayout'
import { useAuth } from '../hooks/useAuth'
import { Dashboard } from '../pages/Dashboard'
import { Employees } from '../pages/Employees'
import { SectionPlaceholder } from '../pages/SectionPlaceholder'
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
        <Route element={<AdminLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/employees" element={<Employees />} />
          <Route
            path="/roles"
            element={
              <SectionPlaceholder
                title="Roles"
                description="Manage system roles and employee role assignments."
                phaseLabel="Phase C"
              />
            }
          />
          <Route
            path="/skills"
            element={
              <SectionPlaceholder
                title="Skills"
                description="Manage the organization skill catalog."
                phaseLabel="Phase D"
              />
            }
          />
          <Route
            path="/employee-skills"
            element={
              <SectionPlaceholder
                title="Employee Skills"
                description="View and manage employee skill assignments."
                phaseLabel="Phase D"
              />
            }
          />
          <Route
            path="/projects"
            element={
              <SectionPlaceholder
                title="Projects"
                description="Manage projects, required skills, and project managers."
                phaseLabel="Phase D"
              />
            }
          />
          <Route
            path="/allocations"
            element={
              <SectionPlaceholder
                title="Allocations"
                description="Manage employee project allocations and capacity."
                phaseLabel="Phase E"
              />
            }
          />
          <Route
            path="/training-modules"
            element={
              <SectionPlaceholder
                title="Training Modules"
                description="Manage skill-linked training modules."
                phaseLabel="Phase E"
              />
            }
          />
          <Route
            path="/assessments"
            element={
              <SectionPlaceholder
                title="Assessments"
                description="Manage assessments, questions, allocations, and results."
                phaseLabel="Phase E"
              />
            }
          />
          <Route path="/change-password" element={<ChangePassword />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to={defaultPath} replace />} />
      <Route path="*" element={<Navigate to={defaultPath} replace />} />
    </Routes>
  )
}

import { Link, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { EmptyState } from '../components/common/EmptyState'
import { Loader } from '../components/common/Loader'
import { AdminLayout } from '../components/layout/AdminLayout'
import { useAuth } from '../hooks/useAuth'
import { Allocations } from '../pages/Allocations'
import { Assessments } from '../pages/Assessments'
import { Dashboard } from '../pages/Dashboard'
import { Employees } from '../pages/Employees'
import { EmployeeSkills } from '../pages/EmployeeSkills'
import { ProjectDetails } from '../pages/ProjectDetails'
import { Projects } from '../pages/Projects'
import { Roles } from '../pages/Roles'
import { Skills } from '../pages/Skills'
import { TrainingModules } from '../pages/TrainingModules'
import { ChangePassword } from '../pages/auth/ChangePassword'
import { Login } from '../pages/auth/Login'
import { EmployeeDashboard } from '../pages/employee/EmployeeDashboard'
import { EmployeeProjectDetails } from '../pages/employee/EmployeeProjectDetails'
import { EmployeeProjects } from '../pages/employee/EmployeeProjects'
import { MyAllocations } from '../pages/employee/MyAllocations'
import { MyAssessments } from '../pages/employee/MyAssessments'
import { MyProfile } from '../pages/employee/MyProfile'
import { MySkills } from '../pages/employee/MySkills'
import { MyTraining } from '../pages/employee/MyTraining'
import { ManagerAllocations } from '../pages/manager/ManagerAllocations'
import { ManagerDashboard } from '../pages/manager/ManagerDashboard'
import { ManagerProjectDetails } from '../pages/manager/ManagerProjectDetails'
import { ManagerTraining } from '../pages/manager/ManagerTraining'
import { MyProjects } from '../pages/manager/MyProjects'
import { MyTeam } from '../pages/manager/MyTeam'
import { TeamUtilization } from '../pages/manager/TeamUtilization'
import { ProtectedRoute } from './ProtectedRoute'

function AccessDenied({ title, description, fallbackPath, fallbackLabel }) {
  return (
    <div className="management-page">
      <div className="card management-page__card">
        <EmptyState
          title={title}
          description={description}
          action={
            <Link to={fallbackPath} className="btn btn--primary btn--sm">
              {fallbackLabel}
            </Link>
          }
        />
      </div>
    </div>
  )
}

function getWorkspaceFallback(isAdmin, isManager) {
  if (isAdmin) {
    return { path: '/dashboard', label: 'Go to Admin Dashboard' }
  }
  if (isManager) {
    return { path: '/manager/dashboard', label: 'Go to Manager Dashboard' }
  }
  return { path: '/employee/dashboard', label: 'Go to Employee Dashboard' }
}

function PublicLoginRoute() {
  const { isAuthenticated, identityLoading, isAdmin, isManager } = useAuth()

  if (isAuthenticated && identityLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Loader size="lg" label="Loading user session" />
      </div>
    )
  }

  if (isAuthenticated) {
    const target = isAdmin
      ? '/dashboard'
      : isManager
        ? '/manager/dashboard'
        : '/employee/dashboard'
    return <Navigate to={target} replace />
  }

  return <Login />
}

function DashboardEntryRoute() {
  const { isAdmin, isManager } = useAuth()

  if (isAdmin) {
    return <Dashboard />
  }

  if (isManager) {
    return <Navigate to="/manager/dashboard" replace />
  }

  return <Navigate to="/employee/dashboard" replace />
}

function RequireAdminRoute() {
  const { isAdmin, isManager } = useAuth()

  if (!isAdmin) {
    const fallback = getWorkspaceFallback(isAdmin, isManager)
    return (
      <AccessDenied
        title="Administrator access required"
        description="This section is restricted to Administrator accounts. Use your authorized workspace views instead."
        fallbackPath={fallback.path}
        fallbackLabel={fallback.label}
      />
    )
  }

  return <Outlet />
}

function RequireManagerRoute({ capability = null }) {
  const { isAdmin, isManager, capabilities } = useAuth()

  if (!isManager && !isAdmin) {
    const fallback = getWorkspaceFallback(isAdmin, isManager)
    return (
      <AccessDenied
        title="Manager access required"
        description="Your current account does not hold Manager permissions for this section."
        fallbackPath={fallback.path}
        fallbackLabel={fallback.label}
      />
    )
  }

  if (capability && !isAdmin) {
    const allowed =
      capability === 'training'
        ? Boolean(
            capabilities.trainingModules || capabilities.trainingAssessments,
          )
        : Boolean(capabilities[capability])

    if (!allowed) {
      return (
        <AccessDenied
          title="Permission unavailable"
          description="Your role does not grant permission to access this Manager section."
          fallbackPath="/manager/dashboard"
          fallbackLabel="Back to Manager Dashboard"
        />
      )
    }
  }

  return <Outlet />
}

function RequireEmployeeRoute() {
  const { isAdmin, isManager, canAccessEmployeeWorkspace } = useAuth()

  if (!canAccessEmployeeWorkspace) {
    const fallback = getWorkspaceFallback(isAdmin, isManager)
    return <Navigate to={fallback.path} replace />
  }

  return <Outlet />
}

export function AppRoutes() {
  const { isAuthenticated, identityLoading, isAdmin, isManager } = useAuth()
  const defaultPath = !isAuthenticated
    ? '/login'
    : identityLoading
      ? '/dashboard'
      : isAdmin
        ? '/dashboard'
        : isManager
          ? '/manager/dashboard'
          : '/employee/dashboard'

  return (
    <Routes>
      <Route path="/login" element={<PublicLoginRoute />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/dashboard" element={<DashboardEntryRoute />} />

          <Route element={<RequireAdminRoute />}>
            <Route path="/employees" element={<Employees />} />
            <Route path="/roles" element={<Roles />} />
            <Route path="/skills" element={<Skills />} />
            <Route path="/employee-skills" element={<EmployeeSkills />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:projectId" element={<ProjectDetails />} />
            <Route path="/allocations" element={<Allocations />} />
            <Route path="/training-modules" element={<TrainingModules />} />
            <Route path="/assessments" element={<Assessments />} />
          </Route>

          <Route element={<RequireManagerRoute />}>
            <Route path="/manager/dashboard" element={<ManagerDashboard />} />
          </Route>

          <Route element={<RequireManagerRoute capability="projects" />}>
            <Route path="/manager/projects" element={<MyProjects />} />
            <Route
              path="/manager/projects/:projectId"
              element={<ManagerProjectDetails />}
            />
          </Route>

          <Route element={<RequireManagerRoute capability="employees" />}>
            <Route path="/manager/team" element={<MyTeam />} />
          </Route>

          <Route element={<RequireManagerRoute capability="allocations" />}>
            <Route path="/manager/utilization" element={<TeamUtilization />} />
            <Route
              path="/manager/allocations"
              element={<ManagerAllocations />}
            />
          </Route>

          <Route element={<RequireManagerRoute capability="training" />}>
            <Route path="/manager/training" element={<ManagerTraining />} />
          </Route>

          <Route element={<RequireEmployeeRoute />}>
            <Route path="/employee/dashboard" element={<EmployeeDashboard />} />
          </Route>

          <Route element={<RequireEmployeeRoute />}>
            <Route path="/employee/profile" element={<MyProfile />} />
          </Route>

          <Route element={<RequireEmployeeRoute />}>
            <Route path="/employee/projects" element={<EmployeeProjects />} />
            <Route
              path="/employee/projects/:projectId"
              element={<EmployeeProjectDetails />}
            />
          </Route>

          <Route element={<RequireEmployeeRoute />}>
            <Route path="/employee/allocations" element={<MyAllocations />} />
          </Route>

          <Route element={<RequireEmployeeRoute />}>
            <Route path="/employee/skills" element={<MySkills />} />
          </Route>

          <Route element={<RequireEmployeeRoute />}>
            <Route path="/employee/training" element={<MyTraining />} />
          </Route>

          <Route element={<RequireEmployeeRoute />}>
            <Route path="/employee/assessments" element={<MyAssessments />} />
          </Route>

          <Route path="/change-password" element={<ChangePassword />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to={defaultPath} replace />} />
      <Route path="*" element={<Navigate to={defaultPath} replace />} />
    </Routes>
  )
}

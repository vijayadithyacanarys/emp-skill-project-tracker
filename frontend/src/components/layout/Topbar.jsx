import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { Button } from '../common/Button'
import './Topbar.css'

const ROUTE_TITLES = [
  { prefix: '/employee/dashboard', title: 'Employee Dashboard' },
  { prefix: '/employee/profile', title: 'My Profile' },
  { prefix: '/employee/projects/', title: 'Project Details' },
  { prefix: '/employee/projects', title: 'My Projects' },
  { prefix: '/employee/allocations', title: 'My Allocations' },
  { prefix: '/employee/skills', title: 'My Skills' },
  { prefix: '/employee/training', title: 'My Training' },
  { prefix: '/employee/assessments', title: 'My Assessments' },
  { prefix: '/manager/dashboard', title: 'Manager Dashboard' },
  { prefix: '/manager/projects/', title: 'Project Details' },
  { prefix: '/manager/projects', title: 'My Projects' },
  { prefix: '/manager/team', title: 'My Team' },
  { prefix: '/manager/utilization', title: 'Team Utilization' },
  { prefix: '/manager/allocations', title: 'Allocations' },
  { prefix: '/manager/training', title: 'Training & Assessments' },
  { prefix: '/dashboard', title: 'Overview' },
  { prefix: '/employees', title: 'Employees' },
  { prefix: '/roles', title: 'Roles' },
  { prefix: '/skills', title: 'Skills' },
  { prefix: '/employee-skills', title: 'Employee Skills' },
  { prefix: '/projects/', title: 'Project Details' },
  { prefix: '/projects', title: 'Projects' },
  { prefix: '/allocations', title: 'Allocations' },
  { prefix: '/training-modules', title: 'Training Modules' },
  { prefix: '/assessments', title: 'Assessments' },
  { prefix: '/change-password', title: 'Change Password' },
]

function getPageTitle(pathname) {
  const match = ROUTE_TITLES.find((item) => pathname.startsWith(item.prefix))
  return match ? match.title : 'Dashboard'
}

export function Topbar({ onMenuToggle }) {
  const {
    currentUser,
    currentUserRoles,
    isAdmin,
    isManager,
    workspaceRole,
    logout,
  } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const pageTitle = getPageTitle(location.pathname)
  const roleLabel =
    currentUserRoles.length > 0
      ? currentUserRoles.map((role) => role.role_name).join(', ')
      : isAdmin
        ? 'Admin'
        : isManager
          ? 'Manager'
          : workspaceRole === 'employee'
            ? 'Employee'
            : 'Workspace unverified'

  const handleLogout = () => {
    logout({
      type: 'info',
      text: 'You have been signed out.',
    })
    navigate('/login', { replace: true })
  }

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__menu-btn"
          onClick={onMenuToggle}
          aria-label="Open navigation menu"
        >
          &#9776;
        </button>
        <span className="topbar__title">{pageTitle}</span>
      </div>

      <div className="topbar__right">
        <div className="topbar__user">
          {currentUser?.name || currentUser?.email ? (
            <>
              <span className="topbar__user-name">{currentUser.name}</span>
              <span className="topbar__user-meta">
                {currentUser.email}
                {roleLabel ? ` (${roleLabel})` : ''}
              </span>
            </>
          ) : (
            <span className="topbar__user-meta">
              Authenticated session ({roleLabel})
            </span>
          )}
        </div>

        <Link to="/change-password" className="btn btn--secondary btn--sm">
          Password
        </Link>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleLogout}
        >
          Log out
        </Button>
      </div>
    </header>
  )
}

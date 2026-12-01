import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import './Sidebar.css'

const ADMIN_NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview' },
  { to: '/employees', label: 'Employees' },
  { to: '/roles', label: 'Roles' },
  { to: '/skills', label: 'Skills' },
  { to: '/employee-skills', label: 'Employee Skills' },
  { to: '/projects', label: 'Projects' },
  { to: '/allocations', label: 'Allocations' },
  { to: '/training-modules', label: 'Training Modules' },
  { to: '/assessments', label: 'Assessments' },
]

export function Sidebar({ isOpen, onClose }) {
  const { isAdmin, isManager, capabilities, logout } = useAuth()
  const navigate = useNavigate()

  const navItems = isAdmin
    ? ADMIN_NAV_ITEMS
    : isManager
      ? [
          { to: '/manager/dashboard', label: 'Dashboard' },
          ...(capabilities.projects
            ? [{ to: '/manager/projects', label: 'My Projects' }]
            : []),
          ...(capabilities.employees
            ? [{ to: '/manager/team', label: 'My Team' }]
            : []),
          ...(capabilities.allocations
            ? [
                { to: '/manager/utilization', label: 'Team Utilization' },
                { to: '/manager/allocations', label: 'Allocations' },
              ]
            : []),
          ...(capabilities.trainingModules || capabilities.trainingAssessments
            ? [{ to: '/manager/training', label: 'Training & Assessments' }]
            : []),
        ]
      : [
          { to: '/employee/dashboard', label: 'Dashboard' },
          { to: '/employee/profile', label: 'My Profile' },
          { to: '/employee/projects', label: 'My Projects' },
          { to: '/employee/allocations', label: 'My Allocations' },
          { to: '/employee/skills', label: 'My Skills' },
          { to: '/employee/training', label: 'My Training' },
          { to: '/employee/assessments', label: 'My Assessments' },
        ]

  const handleLogout = () => {
    onClose()
    logout({
      type: 'info',
      text: 'You have been signed out.',
    })
    navigate('/login', { replace: true })
  }

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`sidebar${isOpen ? ' sidebar--open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar__brand">
          <span className="sidebar__brand-title">Skill &amp; Project Tracker</span>
          <button
            type="button"
            className="sidebar__close-btn"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            &times;
          </button>
        </div>

        <nav className="sidebar__nav">
          <ul className="sidebar__list">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `sidebar__link${isActive ? ' sidebar__link--active' : ''}`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar__footer">
          <NavLink
            to="/change-password"
            onClick={onClose}
            className={({ isActive }) =>
              `sidebar__link${isActive ? ' sidebar__link--active' : ''}`
            }
          >
            Change Password
          </NavLink>
          <button
            type="button"
            className="sidebar__link sidebar__logout-btn"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </aside>
    </>
  )
}

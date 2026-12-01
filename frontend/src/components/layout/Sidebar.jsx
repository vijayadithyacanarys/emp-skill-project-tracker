import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import './Sidebar.css'

const MAIN_NAV_ITEMS = [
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
  const { logout } = useAuth()
  const navigate = useNavigate()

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
            {MAIN_NAV_ITEMS.map((item) => (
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

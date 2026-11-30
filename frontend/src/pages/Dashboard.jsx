import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../components/common/Button'
import { useAuth } from '../hooks/useAuth'
import './Dashboard.css'

export function Dashboard() {
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout({
      type: 'info',
      text: 'You have been signed out.',
    })
    navigate('/login', { replace: true })
  }

  return (
    <main className="dashboard-page">
      <section className="dashboard-card" aria-labelledby="dashboard-heading">
        <header className="dashboard-header">
          <p className="auth-eyebrow">Employee Skill &amp; Project Tracker</p>
          <h1 id="dashboard-heading" className="auth-title">
            Welcome
          </h1>
          <p className="auth-subtitle">
            You are signed in with an active session. Manage your credentials
            or sign out below.
          </p>
        </header>

        <div className="dashboard-actions">
          <Link to="/change-password" className="btn btn--primary dashboard-link-btn">
            Change Password
          </Link>
          <Button type="button" variant="secondary" onClick={handleLogout}>
            Log out
          </Button>
        </div>
      </section>
    </main>
  )
}

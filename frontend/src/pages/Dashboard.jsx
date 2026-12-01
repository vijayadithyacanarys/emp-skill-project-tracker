import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  getDashboardAllocations,
  getDashboardEmployees,
  getDashboardProjects,
  getDashboardRoles,
  getDashboardSkills,
} from '../api/dashboardApi'
import { extractApiErrorMessage } from '../api/axiosInstance'
import { Button } from '../components/common/Button'
import { EmptyState } from '../components/common/EmptyState'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { Loader } from '../components/common/Loader'
import { PageHeader } from '../components/common/PageHeader'
import { StatCard } from '../components/common/StatCard'
import { useAuth } from '../hooks/useAuth'
import './Dashboard.css'

const DASHBOARD_REQUESTS = [
  { key: 'employees', label: 'Employees', request: getDashboardEmployees },
  { key: 'roles', label: 'Roles', request: getDashboardRoles },
  { key: 'skills', label: 'Skills', request: getDashboardSkills },
  { key: 'projects', label: 'Projects', request: getDashboardProjects },
  { key: 'allocations', label: 'Allocations', request: getDashboardAllocations },
]

const PROJECT_STATUSES = ['planned', 'active', 'completed', 'cancelled']
const ALLOCATION_STATUSES = ['planned', 'active', 'completed', 'cancelled']

function getRequestErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

function StatusBreakdown({ title, items, statuses, emptyDescription }) {
  return (
    <section className="dashboard-section card">
      <h2 className="dashboard-section__title">{title}</h2>
      {items === null ? (
        <p className="dashboard-section__unavailable">
          This data could not be loaded.
        </p>
      ) : items.length === 0 ? (
        <EmptyState title="No records yet" description={emptyDescription} />
      ) : (
        <ul className="dashboard-status-list">
          {statuses.map((status) => (
            <li className="dashboard-status-list__item" key={status}>
              <span className="dashboard-status-list__label">{status}</span>
              <span className="dashboard-status-list__count">
                {items.filter((item) => item.status === status).length}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function Dashboard() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [overview, setOverview] = useState(null)
  const [errors, setErrors] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled(DASHBOARD_REQUESTS.map(({ request }) => request())).then(
      (results) => {
        if (!isCurrent) {
          return
        }

        const nextOverview = {}
        const nextErrors = []

        results.forEach((result, index) => {
          const { key, label } = DASHBOARD_REQUESTS[index]

          if (result.status === 'fulfilled') {
            nextOverview[key] = result.value
          } else {
            nextOverview[key] = null
            nextErrors.push({
              message: `${label}: ${getRequestErrorMessage(result.reason)}`,
            })
          }
        })

        setOverview(nextOverview)
        setErrors(nextErrors)
        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [retryCount])

  const handleLogout = () => {
    logout({
      type: 'info',
      text: 'You have been signed out.',
    })
    navigate('/login', { replace: true })
  }

  const handleRetry = () => {
    setIsLoading(true)
    setRetryCount((count) => count + 1)
  }

  const hasNoRecords =
    overview &&
    errors.length === 0 &&
    Object.values(overview).every(
      (items) => Array.isArray(items) && items.length === 0,
    )

  const employees = overview?.employees
  const roles = overview?.roles
  const skills = overview?.skills
  const projects = overview?.projects
  const allocations = overview?.allocations

  const metrics = [
    {
      title: 'Active employees',
      value:
        employees === null
          ? '—'
          : employees?.filter((employee) => employee.status === 'active').length ??
            '—',
      description:
        employees === null
          ? 'Unavailable'
          : employees
            ? `of ${employees.length} employees visible to your account`
            : 'Loading employee data',
    },
    {
      title: 'Roles',
      value: roles === null ? '—' : roles?.length ?? '—',
      description: roles === null ? 'Unavailable' : 'Defined in the role catalogue',
    },
    {
      title: 'Skills',
      value: skills === null ? '—' : skills?.length ?? '—',
      description: skills === null ? 'Unavailable' : 'In the skill catalogue',
    },
    {
      title: 'Active projects',
      value:
        projects === null
          ? '—'
          : projects?.filter((project) => project.status === 'active').length ??
            '—',
      description:
        projects === null
          ? 'Unavailable'
          : projects
            ? `of ${projects.length} projects visible to your account`
            : 'Loading project data',
    },
    {
      title: 'Active allocations',
      value:
        allocations === null
          ? '—'
          : allocations?.filter(
              (allocation) => allocation.status === 'active',
            ).length ?? '—',
      description:
        allocations === null
          ? 'Unavailable'
          : allocations
            ? `of ${allocations.length} allocations visible to your account`
            : 'Loading allocation data',
    },
  ]

  return (
    <div className="dashboard-home">
      <PageHeader
        title="Overview"
        description="A current snapshot of the data available to your account."
      />

      {isLoading && overview === null ? (
        <div className="dashboard-loading">
          <Loader size="md" label="Loading overview data" />
          <p>Loading overview data...</p>
        </div>
      ) : (
        <>
          {isLoading && (
            <div className="dashboard-refreshing" role="status">
              <Loader size="sm" label="Refreshing overview data" />
              <span>Refreshing overview data...</span>
            </div>
          )}

          {errors.length > 0 && (
            <ErrorMessage
              message={errors.map((error) => error.message).join(' ')}
              onRetry={isLoading ? null : handleRetry}
            />
          )}

          <section
            className="dashboard-metrics"
            aria-label="Workspace summary"
            aria-busy={isLoading}
          >
            {metrics.map((metric) => (
              <StatCard key={metric.title} {...metric} />
            ))}
          </section>

          {hasNoRecords ? (
            <EmptyState
              title="No overview data yet"
              description="Workspace summaries will appear here when records are available."
            />
          ) : (
            <div className="dashboard-breakdowns">
              <StatusBreakdown
                title="Projects by status"
                items={projects}
                statuses={PROJECT_STATUSES}
                emptyDescription="Projects have not been added yet."
              />
              <StatusBreakdown
                title="Allocations by status"
                items={allocations}
                statuses={ALLOCATION_STATUSES}
                emptyDescription="Project allocations have not been added yet."
              />
            </div>
          )}

          <section
            className="dashboard-account-card card"
            aria-labelledby="dashboard-account-heading"
          >
            <div>
              <h2
                id="dashboard-account-heading"
                className="dashboard-section__title"
              >
                Account
              </h2>
              <p className="dashboard-account-card__description">
                Update your password or sign out of your session.
              </p>
            </div>
            <div className="dashboard-actions">
              <Link
                to="/change-password"
                className="btn btn--primary dashboard-link-btn"
              >
                Change Password
              </Link>
              <Button type="button" variant="secondary" onClick={handleLogout}>
                Log out
              </Button>
            </div>
          </section>
        </>
      )}
    </div>
  )
}

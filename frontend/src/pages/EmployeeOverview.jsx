import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../api/allocationApi'
import { extractApiErrorMessage } from '../api/axiosInstance'
import { getProjects } from '../api/projectApi'
import { DataTable } from '../components/common/DataTable'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { PageHeader } from '../components/common/PageHeader'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import {
  formatPercentage,
  getAllocationPercentage,
} from '../utils/allocationUtils'
import './ManagementPages.css'

export function EmployeeOverview() {
  const { currentUser } = useAuth()
  const [allocations, setAllocations] = useState([])
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let isCurrent = true
    Promise.allSettled([getAllocations(), getProjects()]).then(
      ([allocRes, projRes]) => {
        if (!isCurrent) return
        if (allocRes.status === 'fulfilled') {
          setAllocations(allocRes.value)
        } else {
          setError(extractApiErrorMessage(allocRes.reason))
        }
        if (projRes.status === 'fulfilled') {
          setProjects(projRes.value)
        }
        setLoading(false)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [])

  const projectById = new Map(projects.map((p) => [p.project_id, p]))

  return (
    <div className="management-page">
      <PageHeader
        title="My Overview"
        description="View your profile and project allocations."
        actions={
          <Link to="/change-password" className="btn btn--secondary btn--sm">
            Change Password
          </Link>
        }
      />

      {error && <ErrorMessage message={error} />}

      {currentUser && (
        <section className="card management-page__card">
          <h2 className="management-page__section-title">My Profile</h2>
          <dl className="management-page__detail-grid">
            <div>
              <dt>Name</dt>
              <dd>{currentUser.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{currentUser.email}</dd>
            </div>
            <div>
              <dt>Experience</dt>
              <dd>{currentUser.experience_years} years</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={currentUser.status} />
              </dd>
            </div>
          </dl>
        </section>
      )}

      <section className="card management-page__card">
        <h2 className="management-page__section-title">
          My Project Allocations
        </h2>
        <DataTable
          columns={[
            {
              key: 'project_id',
              header: 'Project',
              render: (a) =>
                projectById.get(a.project_id)?.project_name || a.project_id,
            },
            {
              key: 'allocation_percentage',
              header: 'Allocation %',
              render: (a) => formatPercentage(getAllocationPercentage(a)),
            },
            { key: 'start_date', header: 'Start date' },
            { key: 'end_date', header: 'End date' },
            {
              key: 'status',
              header: 'Status',
              render: (a) => <StatusBadge status={a.status} />,
            },
          ]}
          data={allocations}
          rowKey="allocation_id"
          loading={loading}
          emptyTitle="No allocations"
          emptyDescription="You currently have no project allocations."
        />
      </section>
    </div>
  )
}

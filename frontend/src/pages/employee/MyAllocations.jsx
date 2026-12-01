import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getProjects } from '../../api/projectApi'
import '../../components/allocations/Allocations.css'
import { UtilizationBar } from '../../components/allocations/UtilizationBar'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import {
  calculateEmployeeCapacity,
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
  isCurrentAllocation,
} from '../../utils/allocationUtils'
import '../ManagementPages.css'

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

export function MyAllocations() {
  const { currentUser } = useAuth()
  const [allocations, setAllocations] = useState([])
  const [projects, setProjects] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [partialError, setPartialError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([getAllocations(), getProjects()]).then(
      ([allocRes, projRes]) => {
        if (!isCurrent) return

        if (allocRes.status === 'fulfilled') {
          setAllocations(allocRes.value)
          setListError(null)
        } else {
          setAllocations([])
          setListError(getErrorMessage(allocRes.reason))
        }

        if (projRes.status === 'fulfilled') {
          setProjects(projRes.value)
          setPartialError(null)
        } else {
          setProjects([])
          setPartialError(`Projects: ${getErrorMessage(projRes.reason)}`)
        }

        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  const todayIso = getLocalTodayIso()
  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.project_id, p])),
    [projects],
  )

  const capacity = useMemo(
    () => calculateEmployeeCapacity(allocations, todayIso),
    [allocations, todayIso],
  )

  const grouped = useMemo(() => {
    const current = []
    const planned = []
    const completed = []
    const cancelled = []

    allocations.forEach((alloc) => {
      if (alloc.status === 'completed') {
        completed.push(alloc)
      } else if (alloc.status === 'cancelled') {
        cancelled.push(alloc)
      } else if (alloc.status === 'active' || isCurrentAllocation(alloc, todayIso)) {
        current.push(alloc)
      } else if (alloc.status === 'planned') {
        planned.push(alloc)
      }
    })

    const byStartDesc = (a, b) => b.start_date.localeCompare(a.start_date)
    current.sort(byStartDesc)
    planned.sort((a, b) => a.start_date.localeCompare(b.start_date))
    completed.sort(byStartDesc)
    cancelled.sort(byStartDesc)

    return { current, planned, completed, cancelled }
  }, [allocations, todayIso])

  const refresh = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((c) => c + 1)
  }

  const columns = [
    {
      key: 'project_id',
      header: 'Project',
      render: (item) => {
        const proj = projectById.get(item.project_id)
        return proj ? (
          <Link
            to={`/employee/projects/${proj.project_id}`}
            className="project-link"
          >
            {proj.project_name}
          </Link>
        ) : (
          <span className="management-page__mono">{item.project_id}</span>
        )
      },
    },
    {
      key: 'allocation_percentage',
      header: 'Allocation %',
      render: (item) => formatPercentage(getAllocationPercentage(item)),
    },
    { key: 'start_date', header: 'Start date' },
    { key: 'end_date', header: 'End date' },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <div>
          <StatusBadge status={item.status} />
          {item.status === 'active' && item.end_date < todayIso && (
            <span className="management-page__subtext">Past end date</span>
          )}
          {item.status === 'active' && item.start_date > todayIso && (
            <span className="management-page__subtext">Starts {item.start_date}</span>
          )}
        </div>
      ),
    },
    {
      key: 'assigned_by',
      header: 'Assigned by',
      render: (item) => {
        if (!item.assigned_by) return '—'
        if (currentUser && item.assigned_by === currentUser.employee_id) {
          return currentUser.name || 'You'
        }
        return (
          <span className="management-page__mono" title={item.assigned_by}>
            {item.assigned_by}
          </span>
        )
      },
    },
  ]

  const sections = [
    {
      key: 'current',
      title: `Current allocations (${grouped.current.length})`,
      description: `Active allocations or planned allocations overlapping today (${todayIso}).`,
      data: grouped.current,
      emptyTitle: 'No current allocations',
      emptyDescription: 'You have no active or date-overlapping allocations right now.',
    },
    {
      key: 'planned',
      title: `Planned allocations (${grouped.planned.length})`,
      description: 'Upcoming planned allocations not yet covering today.',
      data: grouped.planned,
      emptyTitle: 'No planned allocations',
      emptyDescription: 'You have no upcoming planned allocations.',
    },
    {
      key: 'completed',
      title: `Completed allocations (${grouped.completed.length})`,
      description: 'Historical completed project allocations.',
      data: grouped.completed,
      emptyTitle: 'No completed allocations',
      emptyDescription: 'No completed allocations were found.',
    },
    {
      key: 'cancelled',
      title: `Cancelled allocations (${grouped.cancelled.length})`,
      description: 'Allocations marked as cancelled.',
      data: grouped.cancelled,
      emptyTitle: 'No cancelled allocations',
      emptyDescription: 'No cancelled allocations were found.',
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="My Allocations"
        description="Read-only breakdown of your current, planned, completed, and cancelled project allocations."
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={refresh}
            loading={isLoading}
          >
            Refresh
          </Button>
        }
      />

      {partialError && <ErrorMessage message={partialError} />}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refresh}
        />
      )}

      {!listError && (
        <>
          <section className="allocations-stats" aria-label="Allocation summary">
            <StatCard
              title="Current allocated"
              value={isLoading ? '—' : formatPercentage(capacity.currentPercentage)}
              description={`Active/planned covering ${todayIso}`}
            />
            <StatCard
              title="Remaining capacity"
              value={isLoading ? '—' : formatPercentage(capacity.availablePercentage)}
              description="Available before 100% cap"
            />
            <StatCard
              title="Planned"
              value={isLoading ? '—' : grouped.planned.length}
              description="Upcoming planned allocations"
            />
            <StatCard
              title="Completed / Cancelled"
              value={
                isLoading
                  ? '—'
                  : `${grouped.completed.length} / ${grouped.cancelled.length}`
              }
              description="Historical allocation count"
            />
          </section>

          {!isLoading && (
            <section className="card management-page__card">
              <h2 className="management-page__section-title">
                Capacity utilization ({todayIso})
              </h2>
              <UtilizationBar
                allocatedPercentage={capacity.currentPercentage}
                availablePercentage={capacity.availablePercentage}
              />
            </section>
          )}

          {sections.map((section) => (
            <section key={section.key} className="card management-page__card">
              <div className="management-page__section-header">
                <div>
                  <h2 className="management-page__section-title">
                    {section.title}
                  </h2>
                  <p className="management-page__section-description">
                    {section.description}
                  </p>
                </div>
              </div>
              <DataTable
                columns={columns}
                data={section.data}
                rowKey="allocation_id"
                loading={isLoading}
                emptyTitle={section.emptyTitle}
                emptyDescription={section.emptyDescription}
              />
            </section>
          ))}
        </>
      )}
    </div>
  )
}

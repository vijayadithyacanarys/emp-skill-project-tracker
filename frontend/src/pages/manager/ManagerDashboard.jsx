import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployees } from '../../api/employeeApi'
import { getProjects } from '../../api/projectApi'
import { AllocationTimeline } from '../../components/allocations/AllocationTimeline'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { Loader } from '../../components/common/Loader'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import {
  addDaysIso,
  calculateActiveWorkloadCapacity,
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
} from '../../utils/allocationUtils'
import '../Dashboard.css'
import '../ManagementPages.css'

const ALERT_WINDOW_DAYS = 14

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

export function ManagerDashboard() {
  const [projects, setProjects] = useState(null)
  const [employees, setEmployees] = useState(null)
  const [allocations, setAllocations] = useState(null)
  const [errors, setErrors] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([getProjects(), getEmployees(), getAllocations()]).then(
      ([projRes, empRes, allocRes]) => {
        if (!isCurrent) return

        const nextErrors = []

        if (projRes.status === 'fulfilled') {
          setProjects(projRes.value)
        } else {
          setProjects(null)
          nextErrors.push(`Projects: ${getErrorMessage(projRes.reason)}`)
        }

        if (empRes.status === 'fulfilled') {
          setEmployees(empRes.value)
        } else {
          setEmployees(null)
          nextErrors.push(`Team: ${getErrorMessage(empRes.reason)}`)
        }

        if (allocRes.status === 'fulfilled') {
          setAllocations(allocRes.value)
        } else {
          setAllocations(null)
          nextErrors.push(`Allocations: ${getErrorMessage(allocRes.reason)}`)
        }

        setErrors(nextErrors)
        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  const todayIso = getLocalTodayIso()
  const soonIso = addDaysIso(todayIso, ALERT_WINDOW_DAYS)

  const projectById = useMemo(
    () => new Map((projects || []).map((p) => [p.project_id, p])),
    [projects],
  )
  const employeeById = useMemo(
    () => new Map((employees || []).map((e) => [e.employee_id, e])),
    [employees],
  )

  const distinctTeamIds = useMemo(() => {
    const ids = new Set()
    ;(employees || []).forEach((e) => ids.add(e.employee_id))
    ;(allocations || []).forEach((a) => ids.add(a.employee_id))
    return ids
  }, [employees, allocations])

  const teamUtilization = useMemo(() => {
    if (allocations === null) return null

    const byEmployee = new Map()
    allocations.forEach((item) => {
      const list = byEmployee.get(item.employee_id) || []
      list.push(item)
      byEmployee.set(item.employee_id, list)
    })

    const teamIds = new Set(byEmployee.keys())
    ;(employees || []).forEach((emp) => {
      if (emp.status === 'active') {
        teamIds.add(emp.employee_id)
      }
    })

    const groups = Array.from(teamIds).map((employeeId) => {
      const emp = employeeById.get(employeeId)
      const empAllocations = byEmployee.get(employeeId) || []
      return {
        employee_id: employeeId,
        name: emp?.name || employeeId,
        email: emp?.email || '',
        allocations: empAllocations,
        capacity: calculateActiveWorkloadCapacity(empAllocations, todayIso),
      }
    })

    const totalAvailablePct = groups.reduce(
      (sum, g) => sum + g.capacity.availablePercentage,
      0,
    )
    const avgAvailablePct =
      groups.length > 0 ? Math.round(totalAvailablePct / groups.length) : 0
    const below100Count = groups.filter(
      (g) => g.capacity.isUnderAllocated,
    ).length
    const overAllocated = groups.filter((g) => g.capacity.isOverAllocated)

    return {
      groups,
      avgAvailablePct,
      below100Count,
      overAllocated,
    }
  }, [allocations, employees, employeeById, todayIso])

  const alerts = useMemo(() => {
    const upcomingProjectEnds = (projects || [])
      .filter(
        (p) =>
          (p.status === 'active' || p.status === 'planned') &&
          p.end_date &&
          p.end_date >= todayIso &&
          p.end_date <= soonIso,
      )
      .sort((a, b) => a.end_date.localeCompare(b.end_date))

    const allocationsEndingSoon = (allocations || [])
      .filter(
        (a) =>
          a.status === 'active' &&
          a.end_date >= todayIso &&
          a.end_date <= soonIso,
      )
      .sort((a, b) => a.end_date.localeCompare(b.end_date))

    const plannedStartingSoon = (allocations || [])
      .filter(
        (a) =>
          a.status === 'planned' &&
          a.start_date >= todayIso &&
          a.start_date <= soonIso,
      )
      .sort((a, b) => a.start_date.localeCompare(b.start_date))

    const becomingAvailable = []
    if (teamUtilization) {
      const endingByEmp = new Map()
      allocationsEndingSoon.forEach((a) => {
        const current = endingByEmp.get(a.employee_id) || []
        current.push(a)
        endingByEmp.set(a.employee_id, current)
      })
      teamUtilization.groups.forEach((g) => {
        const ending = endingByEmp.get(g.employee_id)
        if (ending && ending.length > 0 && g.capacity.activePercentage > 0) {
          const freeingPct = ending.reduce(
            (sum, a) => sum + getAllocationPercentage(a),
            0,
          )
          becomingAvailable.push({
            employee_id: g.employee_id,
            name: g.name,
            currentPct: g.capacity.activePercentage,
            freeingPct,
            earliestEnd: ending[0].end_date,
          })
        }
      })
    }

    return {
      upcomingProjectEnds,
      allocationsEndingSoon,
      plannedStartingSoon,
      becomingAvailable,
      capacityWarnings: teamUtilization?.overAllocated || [],
    }
  }, [projects, allocations, teamUtilization, todayIso, soonIso])

  const refresh = () => {
    setIsLoading(true)
    setReloadCount((count) => count + 1)
  }

  const activeAllocationsCount = useMemo(() => {
    if (allocations === null) return null
    return allocations.filter((a) => a.status === 'active').length
  }, [allocations])

  const metrics = [
    {
      title: 'My Projects',
      value: projects === null ? '—' : projects.length,
      description:
        projects === null
          ? 'Unavailable'
          : 'Projects accessible in your manager scope',
    },
    {
      title: 'My Team',
      value:
        employees === null && allocations === null ? '—' : distinctTeamIds.size,
      description:
        employees === null && allocations === null
          ? 'Unavailable'
          : 'Distinct employees in your project scope',
    },
    {
      title: 'Active Allocations',
      value: activeAllocationsCount === null ? '—' : activeAllocationsCount,
      description:
        allocations === null
          ? 'Unavailable'
          : `of ${allocations.length} visible allocations`,
    },
    {
      title: 'Unallocated Capacity (In Scope)',
      value:
        teamUtilization === null ? '—' : `${teamUtilization.avgAvailablePct}%`,
      description:
        teamUtilization === null
          ? 'Unavailable'
          : `Avg remaining before 100% across ${teamUtilization.groups.length} member(s) in visible projects (not company-wide)`,
    },
    {
      title: 'Scoped Over-allocations',
      value:
        teamUtilization === null ? '—' : teamUtilization.overAllocated.length,
      description:
        teamUtilization === null
          ? 'Unavailable'
          : 'Employees exceeding 100% active load in visible projects',
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Manager Dashboard"
        description="Overview of your authorized projects, team workload, upcoming schedule alerts, and allocations."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refresh}
              loading={isLoading}
            >
              Refresh
            </Button>
            <Link to="/manager/allocations" className="btn btn--primary btn--sm">
              Manage allocations
            </Link>
          </>
        }
      />

      {isLoading && projects === null && allocations === null ? (
        <div className="dashboard-loading">
          <Loader size="md" label="Loading manager dashboard" />
          <p>Loading manager workspace...</p>
        </div>
      ) : (
        <>
          {errors.length > 0 && (
            <ErrorMessage
              message={errors.join(' ')}
              onRetry={isLoading ? null : refresh}
            />
          )}

          <section className="dashboard-metrics" aria-label="Manager KPIs">
            {metrics.map((metric) => (
              <StatCard key={metric.title} {...metric} />
            ))}
          </section>

          <p className="management-page__hint">
            Capacity and workload metrics reflect active allocations overlapping
            today ({todayIso}) within your visible manager scope only (allocations
            on other managers&rsquo; projects are excluded by backend scope).
          </p>

          <div className="dashboard-breakdowns">
            <section className="card management-page__card">
              <div className="management-page__section-header">
                <div>
                  <h2 className="management-page__section-title">
                    Schedule &amp; capacity alerts (next {ALERT_WINDOW_DAYS} days)
                  </h2>
                  <p className="management-page__section-description">
                    Derived from stored project and allocation dates.
                  </p>
                </div>
              </div>

              {alerts.capacityWarnings.length === 0 &&
              alerts.upcomingProjectEnds.length === 0 &&
              alerts.allocationsEndingSoon.length === 0 &&
              alerts.plannedStartingSoon.length === 0 ? (
                <EmptyState
                  title="No upcoming alerts"
                  description="No capacity over-allocations or schedule transitions in the next 14 days."
                />
              ) : (
                <div className="management-page">
                  {alerts.capacityWarnings.length > 0 && (
                    <div>
                      <strong>
                        Over-allocated employees ({alerts.capacityWarnings.length})
                      </strong>
                      <ul className="management-page__choice-list">
                        {alerts.capacityWarnings.map((item) => (
                          <li key={item.employee_id}>
                            <StatusBadge
                              status="failed"
                              label={formatPercentage(
                                item.capacity.activePercentage,
                              )}
                            />{' '}
                            {item.name} — over by{' '}
                            {formatPercentage(item.capacity.overAllocatedBy)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {alerts.upcomingProjectEnds.length > 0 && (
                    <div>
                      <strong>
                        Projects ending soon ({alerts.upcomingProjectEnds.length})
                      </strong>
                      <ul className="management-page__choice-list">
                        {alerts.upcomingProjectEnds.map((proj) => (
                          <li key={proj.project_id}>
                            <Link
                              to={`/manager/projects/${proj.project_id}`}
                              className="project-link"
                            >
                              {proj.project_name}
                            </Link>{' '}
                            — ends {proj.end_date} ({proj.status})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {alerts.allocationsEndingSoon.length > 0 && (
                    <div>
                      <strong>
                        Allocations ending soon (
                        {alerts.allocationsEndingSoon.length})
                      </strong>
                      <ul className="management-page__choice-list">
                        {alerts.allocationsEndingSoon.map((alloc) => (
                          <li key={alloc.allocation_id}>
                            {employeeById.get(alloc.employee_id)?.name ||
                              alloc.employee_id}{' '}
                            on{' '}
                            {projectById.get(alloc.project_id)?.project_name ||
                              alloc.project_id}{' '}
                            ({formatPercentage(getAllocationPercentage(alloc))}) —
                            ends {alloc.end_date}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {alerts.plannedStartingSoon.length > 0 && (
                    <div>
                      <strong>
                        Planned allocations starting soon (
                        {alerts.plannedStartingSoon.length})
                      </strong>
                      <ul className="management-page__choice-list">
                        {alerts.plannedStartingSoon.map((alloc) => (
                          <li key={alloc.allocation_id}>
                            {employeeById.get(alloc.employee_id)?.name ||
                              alloc.employee_id}{' '}
                            on{' '}
                            {projectById.get(alloc.project_id)?.project_name ||
                              alloc.project_id}{' '}
                            ({formatPercentage(getAllocationPercentage(alloc))}) —
                            starts {alloc.start_date}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {alerts.becomingAvailable.length > 0 && (
                    <div>
                      <strong>
                        Employees becoming available (
                        {alerts.becomingAvailable.length})
                      </strong>
                      <ul className="management-page__choice-list">
                        {alerts.becomingAvailable.map((item) => (
                          <li key={item.employee_id}>
                            {item.name} (currently{' '}
                            {formatPercentage(item.currentPct)}) —{' '}
                            {formatPercentage(item.freeingPct)} freeing by{' '}
                            {item.earliestEnd}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="card management-page__card">
              <div className="management-page__section-header">
                <div>
                  <h2 className="management-page__section-title">
                    Quick navigation
                  </h2>
                  <p className="management-page__section-description">
                    Jump directly to your managed projects, team, or capacity
                    views.
                  </p>
                </div>
              </div>
              <div className="dashboard-actions">
                <Link to="/manager/projects" className="btn btn--secondary">
                  My Projects
                </Link>
                <Link to="/manager/team" className="btn btn--secondary">
                  My Team
                </Link>
                <Link to="/manager/utilization" className="btn btn--secondary">
                  Team Utilization
                </Link>
                <Link to="/manager/allocations" className="btn btn--secondary">
                  Allocations
                </Link>
                <Link to="/manager/training" className="btn btn--secondary">
                  Training &amp; Assessments
                </Link>
              </div>
            </section>
          </div>

          {teamUtilization && (
            <section className="card management-page__card">
              <div className="management-page__section-header">
                <div>
                  <h2 className="management-page__section-title">
                    Project allocation timeline
                  </h2>
                  <p className="management-page__section-description">
                    Scheduled allocation windows across your visible team.
                  </p>
                </div>
                <Link
                  to="/manager/utilization"
                  className="btn btn--ghost btn--sm"
                >
                  View utilization details
                </Link>
              </div>
              <AllocationTimeline
                employeeGroups={teamUtilization.groups.map((g) => ({
                  ...g,
                  capacity: {
                    currentPercentage: g.capacity.activePercentage,
                  },
                }))}
                projectById={projectById}
                onSelectEmployee={() => {}}
              />
            </section>
          )}
        </>
      )}
    </div>
  )
}

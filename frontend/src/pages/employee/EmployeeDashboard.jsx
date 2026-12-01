import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { getMyAssignments } from '../../api/assessmentApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployeeSkills } from '../../api/employeeSkillApi'
import { getMySkillGapModules } from '../../api/moduleApi'
import { getProjects } from '../../api/projectApi'
import { UtilizationBar } from '../../components/allocations/UtilizationBar'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { Loader } from '../../components/common/Loader'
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
import '../Dashboard.css'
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

export function EmployeeDashboard() {
  const { currentUser } = useAuth()
  const employeeId = currentUser?.employee_id || null

  const [projects, setProjects] = useState(null)
  const [allocations, setAllocations] = useState(null)
  const [skills, setSkills] = useState(null)
  const [skillGapModules, setSkillGapModules] = useState(null)
  const [assignments, setAssignments] = useState(null)
  const [errors, setErrors] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([
      getProjects(),
      getAllocations(),
      employeeId ? getEmployeeSkills(employeeId) : Promise.resolve([]),
      getMySkillGapModules(),
      getMyAssignments(),
    ]).then(([projRes, allocRes, skillRes, modRes, assignRes]) => {
      if (!isCurrent) return
      const nextErrors = []

      if (projRes.status === 'fulfilled') {
        setProjects(projRes.value)
      } else {
        setProjects(null)
        nextErrors.push(`Projects: ${getErrorMessage(projRes.reason)}`)
      }

      if (allocRes.status === 'fulfilled') {
        setAllocations(allocRes.value)
      } else {
        setAllocations(null)
        nextErrors.push(`Allocations: ${getErrorMessage(allocRes.reason)}`)
      }

      if (skillRes.status === 'fulfilled') {
        setSkills(skillRes.value)
      } else {
        setSkills(null)
        nextErrors.push(`Skills: ${getErrorMessage(skillRes.reason)}`)
      }

      if (modRes.status === 'fulfilled') {
        setSkillGapModules(modRes.value)
      } else {
        setSkillGapModules(null)
        nextErrors.push(`Training modules: ${getErrorMessage(modRes.reason)}`)
      }

      if (assignRes.status === 'fulfilled') {
        setAssignments(assignRes.value)
      } else {
        setAssignments(null)
        nextErrors.push(`Assessments: ${getErrorMessage(assignRes.reason)}`)
      }

      setErrors(nextErrors)
      setIsLoading(false)
    })

    return () => {
      isCurrent = false
    }
  }, [employeeId, reloadCount])

  const todayIso = getLocalTodayIso()

  const projectById = useMemo(
    () => new Map((projects || []).map((p) => [p.project_id, p])),
    [projects],
  )

  const capacity = useMemo(
    () => calculateEmployeeCapacity(allocations || [], todayIso),
    [allocations, todayIso],
  )

  const activeAllocationsCount = useMemo(() => {
    if (allocations === null) return null
    return allocations.filter((a) => a.status === 'active').length
  }, [allocations])

  const currentAllocations = useMemo(
    () => (allocations || []).filter((a) => isCurrentAllocation(a, todayIso)),
    [allocations, todayIso],
  )

  const pendingAssessments = useMemo(
    () => (assignments || []).filter((a) => a.status === 'assigned'),
    [assignments],
  )

  const verifiedSkillsCount = useMemo(
    () => (skills || []).filter((s) => s.verified).length,
    [skills],
  )

  const refresh = () => {
    setIsLoading(true)
    setReloadCount((c) => c + 1)
  }

  const metrics = [
    {
      title: 'My Projects',
      value: projects === null ? '—' : projects.length,
      description:
        projects === null
          ? 'Unavailable'
          : 'Projects you are authorized to access',
    },
    {
      title: 'My Active Allocations',
      value: activeAllocationsCount === null ? '—' : activeAllocationsCount,
      description:
        allocations === null
          ? 'Unavailable'
          : `${formatPercentage(capacity.currentPercentage)} allocated for ${todayIso}`,
    },
    {
      title: 'My Skills',
      value: skills === null ? '—' : skills.length,
      description:
        skills === null
          ? 'Unavailable'
          : `${verifiedSkillsCount} verified skill(s)`,
    },
    {
      title: 'Skill-Gap Training',
      value: skillGapModules === null ? '—' : skillGapModules.length,
      description:
        skillGapModules === null
          ? 'Unavailable'
          : 'Recommended active modules for project skill gaps',
    },
    {
      title: 'Pending Assessments',
      value: assignments === null ? '—' : pendingAssessments.length,
      description:
        assignments === null
          ? 'Unavailable'
          : `of ${assignments.length} assigned assessment(s)`,
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title={
          currentUser?.name
            ? `Welcome, ${currentUser.name}`
            : 'Employee Dashboard'
        }
        description="View your project allocations, recorded skills, skill-gap training modules, and assessments."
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
            <Link to="/employee/profile" className="btn btn--primary btn--sm">
              My Profile
            </Link>
          </>
        }
      />

      {isLoading &&
      projects === null &&
      allocations === null &&
      assignments === null ? (
        <div className="dashboard-loading">
          <Loader size="md" label="Loading employee dashboard" />
          <p>Loading your workspace...</p>
        </div>
      ) : (
        <>
          {errors.length > 0 && (
            <ErrorMessage
              message={errors.join(' ')}
              onRetry={isLoading ? null : refresh}
            />
          )}

          <section className="dashboard-metrics" aria-label="Employee KPIs">
            {metrics.map((metric) => (
              <StatCard key={metric.title} {...metric} />
            ))}
          </section>

          {allocations !== null && (
            <section className="card management-page__card">
              <div className="management-page__section-header">
                <div>
                  <h2 className="management-page__section-title">
                    Current allocation workload
                  </h2>
                  <p className="management-page__section-description">
                    Active and planned allocations overlapping today ({todayIso}
                    ).
                  </p>
                </div>
                <Link
                  to="/employee/allocations"
                  className="btn btn--ghost btn--sm"
                >
                  View all allocations
                </Link>
              </div>
              <UtilizationBar
                allocatedPercentage={capacity.currentPercentage}
                availablePercentage={capacity.availablePercentage}
              />
            </section>
          )}

          <div className="dashboard-breakdowns">
            <section className="card management-page__card">
              <div className="management-page__section-header">
                <div>
                  <h2 className="management-page__section-title">
                    Current project allocations ({currentAllocations.length})
                  </h2>
                  <p className="management-page__section-description">
                    Read-only view of your current project assignments.
                  </p>
                </div>
                <Link
                  to="/employee/projects"
                  className="btn btn--ghost btn--sm"
                >
                  My Projects
                </Link>
              </div>

              {currentAllocations.length === 0 ? (
                <EmptyState
                  title="No current allocations"
                  description={`No planned or active allocations overlap ${todayIso}.`}
                />
              ) : (
                <ul className="management-page__choice-list">
                  {currentAllocations.map((alloc) => {
                    const project = projectById.get(alloc.project_id)
                    return (
                      <li key={alloc.allocation_id}>
                        <Link
                          to={`/employee/projects/${alloc.project_id}`}
                          className="project-link"
                        >
                          {project?.project_name || alloc.project_id}
                        </Link>{' '}
                        · {formatPercentage(getAllocationPercentage(alloc))} ·{' '}
                        {alloc.start_date} to {alloc.end_date}{' '}
                        <StatusBadge status={alloc.status} />
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section className="card management-page__card">
              <div className="management-page__section-header">
                <div>
                  <h2 className="management-page__section-title">
                    Pending assessments &amp; training
                  </h2>
                  <p className="management-page__section-description">
                    Assessments awaiting submission and recommended skill-gap
                    modules.
                  </p>
                </div>
              </div>

              {pendingAssessments.length === 0 &&
              (!skillGapModules || skillGapModules.length === 0) ? (
                <EmptyState
                  title="No pending assessments or skill-gap modules"
                  description="All assigned assessments are submitted and no active skill-gap modules are matched."
                />
              ) : (
                <div className="management-page">
                  {pendingAssessments.length > 0 && (
                    <div>
                      <strong>
                        Pending assessments ({pendingAssessments.length})
                      </strong>
                      <ul className="management-page__choice-list">
                        {pendingAssessments.slice(0, 5).map((item) => (
                          <li key={item.employee_assignment_id}>
                            <Link
                              to="/employee/assessments"
                              className="project-link"
                            >
                              {item.assignment.title}
                            </Link>{' '}
                            · Pass {item.assignment.pass_percentage}% ·{' '}
                            <StatusBadge status={item.status} />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {skillGapModules && skillGapModules.length > 0 && (
                    <div>
                      <strong>
                        Recommended skill-gap modules ({skillGapModules.length})
                      </strong>
                      <ul className="management-page__choice-list">
                        {skillGapModules.slice(0, 5).map((mod) => (
                          <li key={mod.module_id}>
                            <Link
                              to="/employee/training"
                              className="project-link"
                            >
                              {mod.module_name}
                            </Link>
                            {mod.description ? ` — ${mod.description}` : ''}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="dashboard-actions">
                <Link to="/employee/skills" className="btn btn--secondary">
                  My Skills
                </Link>
                <Link to="/employee/training" className="btn btn--secondary">
                  My Training
                </Link>
                <Link
                  to="/employee/assessments"
                  className="btn btn--secondary"
                >
                  My Assessments
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployees } from '../../api/employeeApi'
import { getEmployeeSkills } from '../../api/employeeSkillApi'
import { getProjects } from '../../api/projectApi'
import { getSkills } from '../../api/skillApi'
import { EmployeeAllocationModal } from '../../components/allocations/EmployeeAllocationModal'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { FilterDropdown } from '../../components/common/FilterDropdown'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchBar } from '../../components/common/SearchBar'
import { StatusBadge } from '../../components/common/StatusBadge'
import '../../components/projects/Projects.css'
import {
  calculateActiveWorkloadCapacity,
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
  isCurrentActiveWorkload,
} from '../../utils/allocationUtils'
import '../ManagementPages.css'

const PAGE_SIZE = 10

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

export function MyTeam() {
  const [employees, setEmployees] = useState([])
  const [projects, setProjects] = useState([])
  const [allocations, setAllocations] = useState([])
  const [skillsCatalog, setSkillsCatalog] = useState([])
  const [employeeSkillsMap, setEmployeeSkillsMap] = useState({})
  const fetchedSkillsRef = useRef(new Set())

  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [partialError, setPartialError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [page, setPage] = useState(1)

  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([
      getEmployees(),
      getProjects(),
      getAllocations(),
      getSkills(),
    ]).then(([empRes, projRes, allocRes, skillRes]) => {
      if (!isCurrent) return
      const warnings = []

      if (empRes.status === 'fulfilled') {
        setEmployees(empRes.value)
        setListError(null)
      } else {
        setEmployees([])
        setListError(getErrorMessage(empRes.reason))
      }

      if (projRes.status === 'fulfilled') {
        setProjects(projRes.value)
      } else {
        setProjects([])
        warnings.push(`Projects: ${getErrorMessage(projRes.reason)}`)
      }

      if (allocRes.status === 'fulfilled') {
        setAllocations(allocRes.value)
      } else {
        setAllocations([])
        warnings.push(`Allocations: ${getErrorMessage(allocRes.reason)}`)
      }

      if (skillRes.status === 'fulfilled') {
        setSkillsCatalog(skillRes.value)
      } else {
        setSkillsCatalog([])
      }

      setPartialError(warnings.length > 0 ? warnings.join(' ') : null)
      setIsLoading(false)
    })

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  useEffect(() => {
    const idsToFetch = employees
      .map((emp) => emp.employee_id)
      .filter((id) => !fetchedSkillsRef.current.has(id))

    if (idsToFetch.length === 0) return undefined
    let isCurrent = true
    idsToFetch.forEach((id) => fetchedSkillsRef.current.add(id))

    Promise.allSettled(idsToFetch.map((id) => getEmployeeSkills(id))).then(
      (results) => {
        if (!isCurrent) return
        setEmployeeSkillsMap((prev) => {
          const next = { ...prev }
          results.forEach((result, index) => {
            const empId = idsToFetch[index]
            if (result.status === 'fulfilled') {
              next[empId] = { status: 'loaded', skills: result.value }
            } else {
              next[empId] = {
                status: 'error',
                skills: [],
                error: getErrorMessage(result.reason),
              }
            }
          })
          return next
        })
      },
    )

    return () => {
      isCurrent = false
    }
  }, [employees])

  const todayIso = getLocalTodayIso()

  const employeeById = useMemo(
    () => new Map(employees.map((e) => [e.employee_id, e])),
    [employees],
  )
  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.project_id, p])),
    [projects],
  )

  const teamRows = useMemo(() => {
    const allocsByEmployee = new Map()
    allocations.forEach((alloc) => {
      const list = allocsByEmployee.get(alloc.employee_id) || []
      list.push(alloc)
      allocsByEmployee.set(alloc.employee_id, list)
    })

    const uniqueEmployees = new Map()
    employees.forEach((emp) => {
      if (!uniqueEmployees.has(emp.employee_id)) {
        uniqueEmployees.set(emp.employee_id, emp)
      }
    })

    return Array.from(uniqueEmployees.values()).map((emp) => {
      const empAllocations = allocsByEmployee.get(emp.employee_id) || []
      const currentAllocations = empAllocations.filter((a) =>
        isCurrentActiveWorkload(a, todayIso),
      )
      const capacity = calculateActiveWorkloadCapacity(empAllocations, todayIso)
      const skillEntry = employeeSkillsMap[emp.employee_id]
      return {
        employee_id: emp.employee_id,
        name: emp.name,
        email: emp.email,
        status: emp.status,
        allocations: empAllocations,
        currentAllocations,
        capacity,
        skillEntry,
      }
    })
  }, [employees, allocations, employeeSkillsMap, todayIso])

  const filteredRows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return teamRows.filter((row) => {
      const matchesSearch =
        !normalizedSearch ||
        row.name.toLowerCase().includes(normalizedSearch) ||
        row.email.toLowerCase().includes(normalizedSearch)

      const matchesProject =
        !projectFilter ||
        row.allocations.some((a) => a.project_id === projectFilter)

      const matchesSkill =
        !skillFilter ||
        (row.skillEntry?.skills || []).some(
          (s) => String(s.skill_id) === String(skillFilter),
        )

      return matchesSearch && matchesProject && matchesSkill
    })
  }, [teamRows, search, projectFilter, skillFilter])

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paginatedRows = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const selectedEmployeeRecord = useMemo(
    () =>
      teamRows.find((row) => row.employee_id === selectedEmployeeId) || null,
    [teamRows, selectedEmployeeId],
  )

  const refresh = () => {
    fetchedSkillsRef.current.clear()
    setEmployeeSkillsMap({})
    setIsLoading(true)
    setListError(null)
    setReloadCount((c) => c + 1)
  }

  const hasFilters = Boolean(search.trim() || projectFilter || skillFilter)
  const clearFilters = () => {
    setSearch('')
    setProjectFilter('')
    setSkillFilter('')
    setPage(1)
  }

  const columns = [
    {
      key: 'name',
      header: 'Employee',
      render: (row) => (
        <div>
          <button
            type="button"
            className="allocations-employee-btn"
            onClick={() => setSelectedEmployeeId(row.employee_id)}
          >
            {row.name}
          </button>
          <span className="management-page__subtext">{row.email}</span>
        </div>
      ),
    },
    {
      key: 'skills',
      header: 'Skills & proficiency',
      render: (row) => {
        if (!row.skillEntry) {
          return (
            <span className="management-page__subtext">Loading skills...</span>
          )
        }
        if (row.skillEntry.status === 'error') {
          return (
            <span className="management-page__subtext">Skills unavailable</span>
          )
        }
        if (row.skillEntry.skills.length === 0) {
          return (
            <span className="management-page__subtext">No skills recorded</span>
          )
        }
        return (
          <ul className="project-details__skill-tags">
            {row.skillEntry.skills.map((skill) => (
              <li key={skill.skill_id} className="project-details__skill-tag">
                <span>{skill.skill_name}</span>
                <span>(Lvl {skill.proficiency_level}/5)</span>
              </li>
            ))}
          </ul>
        )
      },
    },
    {
      key: 'current_allocations',
      header: 'Current active allocations',
      render: (row) => {
        const shown =
          row.currentAllocations.length > 0
            ? row.currentAllocations
            : row.allocations.filter((a) => a.status === 'planned')

        if (shown.length === 0) {
          return (
            <span className="management-page__subtext">
              No active or planned allocations
            </span>
          )
        }

        return (
          <ul className="management-page__choice-list">
            {shown.map((alloc) => {
              const proj = projectById.get(alloc.project_id)
              return (
                <li key={alloc.allocation_id}>
                  <Link
                    to={`/manager/projects/${alloc.project_id}`}
                    className="project-link"
                  >
                    {proj?.project_name || alloc.project_id}
                  </Link>{' '}
                  · {formatPercentage(getAllocationPercentage(alloc))} ·{' '}
                  {alloc.start_date} to {alloc.end_date}{' '}
                  <StatusBadge status={alloc.status} />
                </li>
              )
            })}
          </ul>
        )
      },
    },
    {
      key: 'active_load',
      header: 'Visible active load (in scope)',
      render: (row) => formatPercentage(row.capacity.activePercentage),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setSelectedEmployeeId(row.employee_id)}
        >
          Details &amp; History
        </Button>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="My Team"
        description="Employees visible within your authorized project scope, with skills and allocations."
      />

      {partialError && <ErrorMessage message={partialError} />}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refresh}
        />
      )}

      <section className="card management-page__card">
        <div className="management-page__toolbar">
          <div className="management-page__filters">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(1)
              }}
              placeholder="Search employees by name or email"
              label="Search my team"
            />
            <FilterDropdown
              label="Project"
              value={projectFilter}
              options={projects.map((p) => ({
                value: p.project_id,
                label: p.project_name,
              }))}
              onChange={(value) => {
                setProjectFilter(value)
                setPage(1)
              }}
            />
            <FilterDropdown
              label="Skill"
              value={skillFilter}
              options={skillsCatalog.map((s) => ({
                value: String(s.skill_id),
                label: s.skill_name,
              }))}
              onChange={(value) => {
                setSkillFilter(value)
                setPage(1)
              }}
            />
          </div>
          <div className="management-page__toolbar-actions">
            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refresh}
              loading={isLoading}
            >
              Refresh
            </Button>
          </div>
        </div>

        {!listError && (
          <>
            <DataTable
              columns={columns}
              data={paginatedRows}
              rowKey="employee_id"
              loading={isLoading}
              emptyTitle={
                teamRows.length === 0
                  ? 'No team members in scope'
                  : 'No matching team members'
              }
              emptyDescription={
                teamRows.length === 0
                  ? 'Employees allocated to your managed projects will appear here.'
                  : 'Try clearing or adjusting your filters.'
              }
            />

            {!isLoading && filteredRows.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredRows.length)} of{' '}
                  {filteredRows.length} employees
                </p>
                {pageCount > 1 && (
                  <div className="management-page__pagination-controls">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                    >
                      Previous
                    </Button>
                    <span>
                      Page {currentPage} of {pageCount}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentPage === pageCount}
                      onClick={() => setPage(currentPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {selectedEmployeeRecord && (
        <EmployeeAllocationModal
          isOpen={Boolean(selectedEmployeeRecord)}
          onClose={() => setSelectedEmployeeId(null)}
          employeeRecord={selectedEmployeeRecord}
          employeeSkills={selectedEmployeeRecord.skillEntry?.skills ?? null}
          projectById={projectById}
          employeeById={employeeById}
          projectManagersByProjectId={{}}
          isAdmin={false}
          allowActions={false}
          onEditAllocation={() => {}}
          onStatusAllocation={() => {}}
          onCompleteAllocation={() => {}}
          onCancelAllocation={() => {}}
          completingId={null}
        />
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployees } from '../../api/employeeApi'
import { getProjects } from '../../api/projectApi'
import '../../components/allocations/Allocations.css'
import { EmployeeAllocationModal } from '../../components/allocations/EmployeeAllocationModal'
import { UtilizationBar } from '../../components/allocations/UtilizationBar'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { FilterDropdown } from '../../components/common/FilterDropdown'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchBar } from '../../components/common/SearchBar'
import { StatCard } from '../../components/common/StatCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import {
  calculateActiveWorkloadCapacity,
  formatPercentage,
  getLocalTodayIso,
} from '../../utils/allocationUtils'
import '../ManagementPages.css'

const PAGE_SIZE = 10
const BRACKET_OPTIONS = [
  { value: 'over', label: 'Above 100% (Over-allocated)' },
  { value: 'full', label: 'At 100% capacity' },
  { value: 'below', label: 'Below 100% capacity' },
]
const SORT_OPTIONS = [
  { value: 'utilization_desc', label: 'Active workload: High to low' },
  { value: 'utilization_asc', label: 'Active workload: Low to high' },
  { value: 'name_asc', label: 'Employee name: A–Z' },
  { value: 'name_desc', label: 'Employee name: Z–A' },
]

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

export function TeamUtilization() {
  const [allocations, setAllocations] = useState([])
  const [employees, setEmployees] = useState([])
  const [projects, setProjects] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [partialError, setPartialError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [bracketFilter, setBracketFilter] = useState('')
  const [sortBy, setSortBy] = useState('utilization_desc')
  const [page, setPage] = useState(1)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([getAllocations(), getEmployees(), getProjects()]).then(
      ([allocRes, empRes, projRes]) => {
        if (!isCurrent) return
        const warnings = []

        if (allocRes.status === 'fulfilled') {
          setAllocations(allocRes.value)
          setListError(null)
        } else {
          setAllocations([])
          setListError(getErrorMessage(allocRes.reason))
        }

        if (empRes.status === 'fulfilled') {
          setEmployees(empRes.value)
        } else {
          setEmployees([])
          warnings.push(`Employees: ${getErrorMessage(empRes.reason)}`)
        }

        if (projRes.status === 'fulfilled') {
          setProjects(projRes.value)
        } else {
          setProjects([])
          warnings.push(`Projects: ${getErrorMessage(projRes.reason)}`)
        }

        setPartialError(warnings.length > 0 ? warnings.join(' ') : null)
        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  const todayIso = getLocalTodayIso()
  const employeeById = useMemo(
    () => new Map(employees.map((e) => [e.employee_id, e])),
    [employees],
  )
  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.project_id, p])),
    [projects],
  )

  const utilizationRows = useMemo(() => {
    const byEmp = new Map()
    allocations.forEach((alloc) => {
      const list = byEmp.get(alloc.employee_id) || []
      list.push(alloc)
      byEmp.set(alloc.employee_id, list)
    })

    const ids = new Set(byEmp.keys())
    employees.forEach((emp) => {
      if (emp.status === 'active') ids.add(emp.employee_id)
    })

    return Array.from(ids).map((employeeId) => {
      const emp = employeeById.get(employeeId)
      const empAllocs = byEmp.get(employeeId) || []
      const capacity = calculateActiveWorkloadCapacity(empAllocs, todayIso)
      return {
        employee_id: employeeId,
        name: emp?.name || employeeId,
        email: emp?.email || '',
        allocations: empAllocs,
        capacity,
      }
    })
  }, [allocations, employees, employeeById, todayIso])

  const metrics = useMemo(() => {
    let at100 = 0
    let below100 = 0
    let above100 = 0

    utilizationRows.forEach((row) => {
      if (row.capacity.isOverAllocated) above100 += 1
      else if (row.capacity.isFullyAllocated) at100 += 1
      else below100 += 1
    })

    return {
      total: utilizationRows.length,
      at100,
      below100,
      above100,
    }
  }, [utilizationRows])

  const filteredRows = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    const filtered = utilizationRows.filter((row) => {
      const matchesSearch =
        !normalizedSearch ||
        row.name.toLowerCase().includes(normalizedSearch) ||
        row.email.toLowerCase().includes(normalizedSearch)
      if (!matchesSearch) return false

      if (bracketFilter === 'over') return row.capacity.isOverAllocated
      if (bracketFilter === 'full') return row.capacity.isFullyAllocated
      if (bracketFilter === 'below') return row.capacity.isUnderAllocated
      return true
    })

    const sorted = [...filtered]
    sorted.sort((a, b) => {
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name)
      if (sortBy === 'name_desc') return b.name.localeCompare(a.name)
      if (sortBy === 'utilization_asc') {
        const diff = a.capacity.activePercentage - b.capacity.activePercentage
        return diff !== 0 ? diff : a.name.localeCompare(b.name)
      }
      const diff = b.capacity.activePercentage - a.capacity.activePercentage
      return diff !== 0 ? diff : a.name.localeCompare(b.name)
    })
    return sorted
  }, [utilizationRows, search, bracketFilter, sortBy])

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paginatedRows = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const selectedEmployeeRecord = useMemo(
    () =>
      utilizationRows.find((r) => r.employee_id === selectedEmployeeId) || null,
    [utilizationRows, selectedEmployeeId],
  )

  const refresh = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((c) => c + 1)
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
          {row.email && (
            <span className="management-page__subtext">{row.email}</span>
          )}
        </div>
      ),
    },
    {
      key: 'active_workload',
      header: 'Visible active load (in scope)',
      render: (row) => (
        <UtilizationBar
          allocatedPercentage={row.capacity.activePercentage}
          availablePercentage={row.capacity.availablePercentage}
          scoped
        />
      ),
    },
    {
      key: 'available',
      header: 'Unallocated (in scope)',
      render: (row) =>
        row.capacity.isOverAllocated ? (
          <StatusBadge
            status="failed"
            label={`Over by ${formatPercentage(row.capacity.overAllocatedBy)}`}
          />
        ) : (
          formatPercentage(row.capacity.availablePercentage)
        ),
    },
    {
      key: 'planned',
      header: 'Planned (not active)',
      render: (row) =>
        row.capacity.plannedCount > 0
          ? `${formatPercentage(row.capacity.plannedPercentage)} (${row.capacity.plannedCount})`
          : '0%',
    },
    {
      key: 'status',
      header: 'Capacity status',
      render: (row) =>
        row.capacity.isOverAllocated ? (
          <StatusBadge status="failed" label="Above 100%" />
        ) : row.capacity.isFullyAllocated ? (
          <StatusBadge status="completed" label="At 100%" />
        ) : (
          <StatusBadge status="active" label="Below 100%" />
        ),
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
          Details
        </Button>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Team Utilization"
        description="Active workload and available capacity calculated within your authorized manager scope."
        actions={
          <Link to="/manager/allocations" className="btn btn--secondary btn--sm">
            Manage allocations
          </Link>
        }
      />

      {partialError && <ErrorMessage message={partialError} />}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refresh}
        />
      )}

      {!isLoading && !listError && (
        <>
          <section className="allocations-stats" aria-label="Utilization summary">
            <StatCard
              title="Team in scope"
              value={metrics.total}
              description="Distinct employees visible in your projects"
            />
            <StatCard
              title="At 100% (in scope)"
              value={metrics.at100}
              description="Fully allocated within your visible projects"
            />
            <StatCard
              title="Below 100% (in scope)"
              value={metrics.below100}
              description="Unallocated headroom within your visible projects"
            />
            <StatCard
              title="Above 100% (in scope)"
              value={metrics.above100}
              description="Over-allocated within your visible projects"
            />
          </section>
          <p className="allocations-capacity-note">
            Scoped capacity only: sums allocations with status &ldquo;active&rdquo;
            overlapping today ({todayIso}) within your managed projects (planned
            and cancelled allocations are excluded). Allocations on other
            managers&rsquo; projects are not visible here; total cross-project
            capacity is validated by the backend on allocation changes.
          </p>
        </>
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
              label="Search utilization"
            />
            <FilterDropdown
              label="Capacity bracket"
              value={bracketFilter}
              options={BRACKET_OPTIONS}
              onChange={(value) => {
                setBracketFilter(value)
                setPage(1)
              }}
            />
            <FilterDropdown
              label="Sort by"
              value={sortBy}
              options={SORT_OPTIONS}
              onChange={(value) => {
                setSortBy(value)
                setPage(1)
              }}
              includeAll={false}
            />
          </div>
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

        {!listError && (
          <>
            <DataTable
              columns={columns}
              data={paginatedRows}
              rowKey="employee_id"
              loading={isLoading}
              emptyTitle="No utilization data"
              emptyDescription="Employees in your managed projects will appear here."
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

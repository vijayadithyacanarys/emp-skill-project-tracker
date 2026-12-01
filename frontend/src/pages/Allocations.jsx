import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  cancelAllocation,
  completeAllocation,
  createAllocation,
  getAllocations,
  updateAllocation,
  updateAllocationStatus,
} from '../api/allocationApi'
import { extractApiErrorMessage } from '../api/axiosInstance'
import { getEmployees } from '../api/employeeApi'
import { getProjectManagers, getProjects } from '../api/projectApi'
import { AllocationForm } from '../components/allocations/AllocationForm'
import { AllocationTimeline } from '../components/allocations/AllocationTimeline'
import '../components/allocations/Allocations.css'
import { EmployeeAllocationModal } from '../components/allocations/EmployeeAllocationModal'
import { UtilizationBar } from '../components/allocations/UtilizationBar'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { DataTable } from '../components/common/DataTable'
import { EmptyState } from '../components/common/EmptyState'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { FilterDropdown } from '../components/common/FilterDropdown'
import { Loader } from '../components/common/Loader'
import { Modal } from '../components/common/Modal'
import { PageHeader } from '../components/common/PageHeader'
import { SearchBar } from '../components/common/SearchBar'
import { StatCard } from '../components/common/StatCard'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import {
  calculateEmployeeCapacity,
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
} from '../utils/allocationUtils'
import './ManagementPages.css'

const PAGE_SIZE = 10
const STATUS_OPTIONS = [
  { value: 'planned', label: 'Planned' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]
const SORT_OPTIONS = [
  { value: 'utilization_desc', label: 'Utilization: High to low' },
  { value: 'utilization_asc', label: 'Utilization: Low to high' },
  { value: 'name_asc', label: 'Employee name: A–Z' },
  { value: 'name_desc', label: 'Employee name: Z–A' },
]
const HISTORY_SCOPE_OPTIONS = [
  { value: 'history', label: 'Completed & cancelled' },
  { value: 'all', label: 'All matching records' },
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

function StatusForm({ allocation, onSubmit, submitting, error }) {
  const [status, setStatus] = useState(allocation?.status || 'planned')

  const handleSubmit = (event) => {
    event.preventDefault()
    onSubmit(status)
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      <div className="field-group">
        <label className="field-label" htmlFor="allocation-status-select">
          Allocation status
        </label>
        <select
          id="allocation-status-select"
          className="field-input management-page__select"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          required
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" loading={submitting} fullWidth>
        Update status
      </Button>
    </form>
  )
}

export function Allocations() {
  const { currentUserRoles } = useAuth()
  const isAdmin = currentUserRoles.some((role) => role.role_name === 'Admin')

  const [activeTab, setActiveTab] = useState('employees')

  const [allocations, setAllocations] = useState([])
  const [employees, setEmployees] = useState([])
  const [projects, setProjects] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [lookupError, setLookupError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [projectManagersByProjectId, setProjectManagersByProjectId] = useState(
    {},
  )
  const fetchedProjectManagersRef = useRef(new Set())

  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [assignedByFilter, setAssignedByFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [sortBy, setSortBy] = useState('utilization_desc')
  const [historyScope, setHistoryScope] = useState('history')
  const [page, setPage] = useState(1)
  const [historyPage, setHistoryPage] = useState(1)

  const [expandedEmployeeIds, setExpandedEmployeeIds] = useState({})
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editingAllocation, setEditingAllocation] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [statusModalAllocation, setStatusModalAllocation] = useState(null)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [statusError, setStatusError] = useState(null)

  const [allocationToCancel, setAllocationToCancel] = useState(null)
  const [isCancelling, setIsCancelling] = useState(false)
  const [completingId, setCompletingId] = useState(null)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([getAllocations(), getEmployees(), getProjects()]).then(
      ([allocResult, empResult, projResult]) => {
        if (!isCurrent) return

        if (allocResult.status === 'fulfilled') {
          setAllocations(allocResult.value)
          setListError(null)
        } else {
          setListError(getErrorMessage(allocResult.reason))
        }

        const warnings = []
        if (empResult.status === 'fulfilled') {
          setEmployees(empResult.value)
        } else {
          warnings.push(`Employees: ${getErrorMessage(empResult.reason)}`)
        }
        if (projResult.status === 'fulfilled') {
          setProjects(projResult.value)
        } else {
          warnings.push(`Projects: ${getErrorMessage(projResult.reason)}`)
        }

        setLookupError(warnings.length > 0 ? warnings.join(' ') : null)
        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  const uniqueAllocationProjectIds = useMemo(() => {
    const ids = new Set()
    allocations.forEach((item) => ids.add(item.project_id))
    return Array.from(ids)
  }, [allocations])

  useEffect(() => {
    if (!isAdmin) return undefined
    const toFetch = uniqueAllocationProjectIds.filter(
      (id) => !fetchedProjectManagersRef.current.has(id),
    )
    if (toFetch.length === 0) return undefined

    let isCurrent = true
    toFetch.forEach((id) => fetchedProjectManagersRef.current.add(id))

    Promise.allSettled(toFetch.map((id) => getProjectManagers(id))).then(
      (results) => {
        if (!isCurrent) return
        setProjectManagersByProjectId((prev) => {
          const next = { ...prev }
          results.forEach((result, index) => {
            const projectId = toFetch[index]
            if (result.status === 'fulfilled') {
              next[projectId] = { managers: result.value, error: null }
            } else {
              next[projectId] = {
                managers: [],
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
  }, [isAdmin, uniqueAllocationProjectIds])

  const todayIso = getLocalTodayIso()

  const employeeById = useMemo(
    () => new Map(employees.map((emp) => [emp.employee_id, emp])),
    [employees],
  )
  const projectById = useMemo(
    () => new Map(projects.map((proj) => [proj.project_id, proj])),
    [projects],
  )
  const activeEmployees = useMemo(
    () => employees.filter((emp) => emp.status === 'active'),
    [employees],
  )

  const assignerOptions = useMemo(() => {
    const uniqueAssigners = new Set(
      allocations.map((item) => item.assigned_by).filter(Boolean),
    )
    return Array.from(uniqueAssigners)
      .map((assignerId) => {
        const emp = employeeById.get(assignerId)
        return {
          value: assignerId,
          label: emp ? `${emp.name} (${emp.email})` : assignerId,
        }
      })
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [allocations, employeeById])

  const allEmployeeGroups = useMemo(() => {
    const allocationsByEmployee = new Map()
    allocations.forEach((item) => {
      const existing = allocationsByEmployee.get(item.employee_id) || []
      existing.push(item)
      allocationsByEmployee.set(item.employee_id, existing)
    })

    const employeeIds = new Set()
    employees.forEach((emp) => {
      if (emp.status === 'active' || allocationsByEmployee.has(emp.employee_id)) {
        employeeIds.add(emp.employee_id)
      }
    })
    allocations.forEach((item) => employeeIds.add(item.employee_id))

    return Array.from(employeeIds).map((employeeId) => {
      const emp = employeeById.get(employeeId)
      const empAllocations = allocationsByEmployee.get(employeeId) || []
      const capacity = calculateEmployeeCapacity(empAllocations, todayIso)
      return {
        employee_id: employeeId,
        name: emp?.name || employeeId,
        email: emp?.email || '',
        status: emp?.status || 'active',
        allocations: empAllocations,
        capacity,
      }
    })
  }, [allocations, employees, employeeById, todayIso])

  const summaryMetrics = useMemo(() => {
    let withCurrent = 0
    let fullyAllocated = 0
    let withAvailableCapacity = 0
    let overAllocated = 0

    allEmployeeGroups.forEach((group) => {
      const pct = group.capacity.currentPercentage
      if (pct > 0) withCurrent += 1
      if (pct === 100) fullyAllocated += 1
      if (group.status === 'active' && pct < 100) withAvailableCapacity += 1
      if (pct > 100) overAllocated += 1
    })

    return {
      withCurrent,
      fullyAllocated,
      withAvailableCapacity,
      overAllocated,
    }
  }, [allEmployeeGroups])

  const hasAllocationSpecificFilter = Boolean(
    projectFilter || assignedByFilter || statusFilter || fromDate || toDate,
  )
  const hasAnyFilter = Boolean(search.trim() || hasAllocationSpecificFilter)

  const matchesAllocationFilters = useMemo(() => {
    return (allocation) => {
      if (projectFilter && allocation.project_id !== projectFilter) {
        return false
      }
      if (assignedByFilter && allocation.assigned_by !== assignedByFilter) {
        return false
      }
      if (statusFilter && allocation.status !== statusFilter) {
        return false
      }
      if (fromDate && allocation.end_date < fromDate) {
        return false
      }
      if (toDate && allocation.start_date > toDate) {
        return false
      }
      return true
    }
  }, [projectFilter, assignedByFilter, statusFilter, fromDate, toDate])

  const filteredEmployeeGroups = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    const groups = allEmployeeGroups
      .map((group) => {
        const matchingAllocations = group.allocations.filter(
          matchesAllocationFilters,
        )
        return {
          ...group,
          matchingAllocations,
        }
      })
      .filter((group) => {
        const matchesSearch =
          !normalizedSearch ||
          group.name.toLowerCase().includes(normalizedSearch) ||
          group.email.toLowerCase().includes(normalizedSearch) ||
          group.employee_id.toLowerCase().includes(normalizedSearch)

        if (!matchesSearch) return false
        if (hasAllocationSpecificFilter && group.matchingAllocations.length === 0) {
          return false
        }
        return true
      })

    groups.sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.name.localeCompare(b.name)
      }
      if (sortBy === 'name_desc') {
        return b.name.localeCompare(a.name)
      }
      if (sortBy === 'utilization_asc') {
        const diff =
          a.capacity.currentPercentage - b.capacity.currentPercentage
        return diff !== 0 ? diff : a.name.localeCompare(b.name)
      }
      const diff = b.capacity.currentPercentage - a.capacity.currentPercentage
      return diff !== 0 ? diff : a.name.localeCompare(b.name)
    })

    return groups
  }, [
    allEmployeeGroups,
    matchesAllocationFilters,
    search,
    hasAllocationSpecificFilter,
    sortBy,
  ])

  const filteredFlatAllocations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return allocations
      .filter((allocation) => {
        if (!matchesAllocationFilters(allocation)) return false
        if (
          historyScope === 'history' &&
          allocation.status !== 'completed' &&
          allocation.status !== 'cancelled'
        ) {
          return false
        }
        if (!normalizedSearch) return true
        const emp = employeeById.get(allocation.employee_id)
        const proj = projectById.get(allocation.project_id)
        return (
          (emp?.name || '').toLowerCase().includes(normalizedSearch) ||
          (emp?.email || '').toLowerCase().includes(normalizedSearch) ||
          (proj?.project_name || '').toLowerCase().includes(normalizedSearch) ||
          allocation.employee_id.toLowerCase().includes(normalizedSearch)
        )
      })
      .sort((a, b) => b.start_date.localeCompare(a.start_date))
  }, [
    allocations,
    matchesAllocationFilters,
    historyScope,
    search,
    employeeById,
    projectById,
  ])

  const pageCount = Math.max(
    1,
    Math.ceil(filteredEmployeeGroups.length / PAGE_SIZE),
  )
  const currentPage = Math.min(page, pageCount)
  const paginatedGroups = filteredEmployeeGroups.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const historyPageCount = Math.max(
    1,
    Math.ceil(filteredFlatAllocations.length / PAGE_SIZE),
  )
  const currentHistoryPage = Math.min(historyPage, historyPageCount)
  const paginatedHistory = filteredFlatAllocations.slice(
    (currentHistoryPage - 1) * PAGE_SIZE,
    currentHistoryPage * PAGE_SIZE,
  )

  const selectedEmployeeRecord = useMemo(
    () =>
      allEmployeeGroups.find(
        (group) => group.employee_id === selectedEmployeeId,
      ) || null,
    [allEmployeeGroups, selectedEmployeeId],
  )

  const refreshAllocations = () => {
    fetchedProjectManagersRef.current.clear()
    setProjectManagersByProjectId({})
    setIsLoading(true)
    setListError(null)
    setReloadCount((count) => count + 1)
  }

  const clearFilters = () => {
    setSearch('')
    setProjectFilter('')
    setAssignedByFilter('')
    setStatusFilter('')
    setFromDate('')
    setToDate('')
    setPage(1)
    setHistoryPage(1)
  }

  const toggleEmployeeRow = (employeeId) => {
    setExpandedEmployeeIds((current) => ({
      ...current,
      [employeeId]: !current[employeeId],
    }))
  }

  const openForm = (allocation = null) => {
    setEditingAllocation(allocation)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    if (isSaving) return
    setFormOpen(false)
    setEditingAllocation(null)
    setFormError(null)
  }

  const handleSaveAllocation = async (data) => {
    setIsSaving(true)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingAllocation) {
        await updateAllocation(editingAllocation.allocation_id, data)
        setSuccessMessage('Allocation updated.')
      } else {
        await createAllocation(data)
        setSuccessMessage('Allocation created.')
      }
      setFormOpen(false)
      setEditingAllocation(null)
      refreshAllocations()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdateStatus = async (nextStatus) => {
    if (!statusModalAllocation) return
    setIsUpdatingStatus(true)
    setStatusError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await updateAllocationStatus(
        statusModalAllocation.allocation_id,
        nextStatus,
      )
      setSuccessMessage(`Allocation status updated to "${nextStatus}".`)
      setStatusModalAllocation(null)
      refreshAllocations()
    } catch (error) {
      setStatusError(getErrorMessage(error))
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const handleComplete = async (allocation) => {
    setCompletingId(allocation.allocation_id)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await completeAllocation(allocation.allocation_id)
      setSuccessMessage('Allocation marked as completed.')
      refreshAllocations()
    } catch (error) {
      setOperationError(getErrorMessage(error))
    } finally {
      setCompletingId(null)
    }
  }

  const handleCancel = async () => {
    if (!allocationToCancel) return
    setIsCancelling(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await cancelAllocation(allocationToCancel.allocation_id)
      setSuccessMessage('Allocation cancelled.')
      setAllocationToCancel(null)
      refreshAllocations()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setAllocationToCancel(null)
    } finally {
      setIsCancelling(false)
    }
  }

  const renderProjectCell = (allocation) => {
    const proj = projectById.get(allocation.project_id)
    return proj ? (
      <Link to={`/projects/${proj.project_id}`} className="project-link">
        {proj.project_name}
      </Link>
    ) : (
      <span className="management-page__mono">{allocation.project_id}</span>
    )
  }

  const renderProjectManagersCell = (allocation) => {
    if (!isAdmin) {
      return <span className="management-page__subtext">Admin only</span>
    }
    const entry = projectManagersByProjectId[allocation.project_id]
    if (!entry) {
      return <span className="management-page__subtext">Loading...</span>
    }
    if (entry.error) {
      return <span className="management-page__subtext">Unavailable</span>
    }
    if (entry.managers.length === 0) {
      return <span className="management-page__subtext">None assigned</span>
    }
    return entry.managers.map((mgr) => mgr.name).join(', ')
  }

  const renderAssignedByCell = (allocation) => {
    if (!allocation.assigned_by) return '—'
    const assigner = employeeById.get(allocation.assigned_by)
    if (assigner) {
      return (
        <div>
          <span>{assigner.name}</span>
          <span className="management-page__subtext">{assigner.email}</span>
        </div>
      )
    }
    return (
      <span className="management-page__mono">{allocation.assigned_by}</span>
    )
  }

  const renderAllocationActions = (allocation) => (
    <div className="management-page__actions">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => openForm(allocation)}
      >
        Edit
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          setStatusError(null)
          setOperationError(null)
          setSuccessMessage(null)
          setStatusModalAllocation(allocation)
        }}
      >
        Status
      </Button>
      {allocation.status === 'active' && (
        <Button
          size="sm"
          variant="secondary"
          loading={completingId === allocation.allocation_id}
          onClick={() => handleComplete(allocation)}
        >
          Complete
        </Button>
      )}
      {(allocation.status === 'planned' || allocation.status === 'active') && (
        <Button
          size="sm"
          variant="danger"
          onClick={() => {
            setOperationError(null)
            setSuccessMessage(null)
            setAllocationToCancel(allocation)
          }}
        >
          Cancel
        </Button>
      )}
    </div>
  )

  const historyColumns = [
    {
      key: 'employee_id',
      header: 'Employee',
      render: (allocation) => {
        const emp = employeeById.get(allocation.employee_id)
        return (
          <div>
            <button
              type="button"
              className="allocations-employee-btn"
              onClick={() => setSelectedEmployeeId(allocation.employee_id)}
            >
              {emp?.name || allocation.employee_id}
            </button>
            {emp?.email && (
              <span className="management-page__subtext">{emp.email}</span>
            )}
          </div>
        )
      },
    },
    { key: 'project_id', header: 'Project', render: renderProjectCell },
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
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: 'project_managers',
      header: 'Project manager(s)',
      render: renderProjectManagersCell,
    },
    {
      key: 'assigned_by',
      header: 'Assigned by',
      render: renderAssignedByCell,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: renderAllocationActions,
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Project Allocations"
        description="Monitor employee utilization, project assignments, allocation history, and timelines."
        actions={
          <Button
            type="button"
            onClick={() => openForm()}
            disabled={
              isLoading || activeEmployees.length === 0 || projects.length === 0
            }
          >
            Add allocation
          </Button>
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {operationError && <ErrorMessage message={operationError} />}
      {lookupError && <ErrorMessage message={lookupError} />}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refreshAllocations}
        />
      )}

      {!isLoading && !listError && (
        <>
          <section
            className="allocations-stats"
            aria-label="Employee capacity summary"
          >
            <StatCard
              title="With current allocations"
              value={summaryMetrics.withCurrent}
              description="Employees currently allocated (> 0%)"
            />
            <StatCard
              title="Fully allocated"
              value={summaryMetrics.fullyAllocated}
              description="Employees at exactly 100% current load"
            />
            <StatCard
              title="Available capacity"
              value={summaryMetrics.withAvailableCapacity}
              description="Active employees below 100% current load"
            />
            <StatCard
              title="Over-allocated"
              value={summaryMetrics.overAllocated}
              description="Employees exceeding 100% current load"
            />
          </section>
          <p className="allocations-capacity-note">
            Current capacity reflects planned and active allocations overlapping
            today ({todayIso}).
          </p>
        </>
      )}

      <div
        className="management-page__tabs"
        role="tablist"
        aria-label="Allocation views"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'employees'}
          className={`management-page__tab${activeTab === 'employees' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('employees')}
        >
          Employee Capacity
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          className={`management-page__tab${activeTab === 'history' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Allocation History
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'timeline'}
          className={`management-page__tab${activeTab === 'timeline' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('timeline')}
        >
          Timeline
        </button>
      </div>

      <section className="card management-page__card">
        <div className="management-page__toolbar">
          <div className="management-page__filters">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(1)
                setHistoryPage(1)
              }}
              placeholder="Search by employee name or email"
              label="Search allocations by employee"
            />
            <FilterDropdown
              label="Project"
              value={projectFilter}
              options={projects.map((proj) => ({
                value: proj.project_id,
                label: proj.project_name,
              }))}
              onChange={(value) => {
                setProjectFilter(value)
                setPage(1)
                setHistoryPage(1)
              }}
            />
            <FilterDropdown
              label="Assigned by"
              value={assignedByFilter}
              options={assignerOptions}
              onChange={(value) => {
                setAssignedByFilter(value)
                setPage(1)
                setHistoryPage(1)
              }}
            />
            <FilterDropdown
              label="Status"
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={(value) => {
                setStatusFilter(value)
                setPage(1)
                setHistoryPage(1)
              }}
            />
            {activeTab === 'employees' && (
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
            )}
            {activeTab === 'history' && (
              <FilterDropdown
                label="Show"
                value={historyScope}
                options={HISTORY_SCOPE_OPTIONS}
                onChange={(value) => {
                  setHistoryScope(value)
                  setHistoryPage(1)
                }}
                includeAll={false}
              />
            )}
          </div>
          <div className="management-page__toolbar-actions">
            {hasAnyFilter && (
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
              onClick={refreshAllocations}
              loading={isLoading}
            >
              Refresh
            </Button>
          </div>
        </div>

        <div className="allocations-date-filters">
          <label className="allocations-date-field" htmlFor="alloc-from-date">
            From date
            <input
              id="alloc-from-date"
              type="date"
              className="field-input"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value)
                setPage(1)
                setHistoryPage(1)
              }}
            />
          </label>
          <label className="allocations-date-field" htmlFor="alloc-to-date">
            To date
            <input
              id="alloc-to-date"
              type="date"
              className="field-input"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value)
                setPage(1)
                setHistoryPage(1)
              }}
            />
          </label>
        </div>

        {!listError && isLoading && (
          <div className="data-table-state">
            <Loader size="md" label="Loading allocations" />
            <p className="data-table-state__text">Loading allocations...</p>
          </div>
        )}

        {!listError && !isLoading && activeTab === 'employees' && (
          <>
            {paginatedGroups.length === 0 ? (
              <EmptyState
                title={
                  allEmployeeGroups.length === 0
                    ? 'No employees or allocations yet'
                    : 'No matching employees'
                }
                description={
                  allEmployeeGroups.length === 0
                    ? 'Create an allocation to assign an employee to a project.'
                    : 'Try changing or clearing your search and filters.'
                }
                action={
                  hasAnyFilter ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={clearFilters}
                    >
                      Clear filters
                    </Button>
                  ) : null
                }
              />
            ) : (
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Current utilization</th>
                      <th>Available capacity</th>
                      <th>Allocations</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedGroups.map((group) => {
                      const isExpanded = Boolean(
                        expandedEmployeeIds[group.employee_id],
                      )
                      const rowAllocations = hasAllocationSpecificFilter
                        ? group.matchingAllocations
                        : group.allocations

                      return (
                        <Fragment key={group.employee_id}>
                          <tr
                            className={
                              group.capacity.isOverAllocated
                                ? 'allocations-grouped-table__row--over'
                                : undefined
                            }
                          >
                            <td>
                              <div>
                                <button
                                  type="button"
                                  className="allocations-employee-btn"
                                  onClick={() =>
                                    setSelectedEmployeeId(group.employee_id)
                                  }
                                >
                                  {group.name}
                                </button>
                                {group.email && (
                                  <span className="management-page__subtext">
                                    {group.email}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <UtilizationBar
                                allocatedPercentage={
                                  group.capacity.currentPercentage
                                }
                                availablePercentage={
                                  group.capacity.availablePercentage
                                }
                              />
                            </td>
                            <td>
                              {group.capacity.isOverAllocated ? (
                                <StatusBadge
                                  status="failed"
                                  label={`Over by ${formatPercentage(group.capacity.overAllocatedBy)}`}
                                />
                              ) : (
                                formatPercentage(
                                  group.capacity.availablePercentage,
                                )
                              )}
                            </td>
                            <td>
                              <span>
                                {group.capacity.currentCount} current
                                {group.capacity.upcomingCount > 0
                                  ? ` · ${group.capacity.upcomingCount} upcoming`
                                  : ''}
                              </span>
                              <span className="management-page__subtext">
                                {rowAllocations.length} shown ({group.allocations.length}{' '}
                                total)
                              </span>
                            </td>
                            <td className="text-right">
                              <div className="management-page__actions">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setSelectedEmployeeId(group.employee_id)
                                  }
                                >
                                  Details
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    toggleEmployeeRow(group.employee_id)
                                  }
                                  aria-expanded={isExpanded}
                                >
                                  {isExpanded ? 'Collapse' : 'Expand'}
                                </Button>
                              </div>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="allocations-grouped-table__detail-row">
                              <td colSpan={5}>
                                {rowAllocations.length === 0 ? (
                                  <p className="management-page__hint">
                                    No project allocations recorded for this
                                    employee.
                                  </p>
                                ) : (
                                  <div className="allocations-subtable-wrapper">
                                    <table className="allocations-subtable">
                                      <thead>
                                        <tr>
                                          <th>Project</th>
                                          <th>Allocation %</th>
                                          <th>Start date</th>
                                          <th>End date</th>
                                          <th>Status</th>
                                          <th>Project manager(s)</th>
                                          <th>Assigned by</th>
                                          <th className="text-right">
                                            Actions
                                          </th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {rowAllocations.map((allocation) => (
                                          <tr key={allocation.allocation_id}>
                                            <td>
                                              {renderProjectCell(allocation)}
                                            </td>
                                            <td>
                                              {formatPercentage(
                                                getAllocationPercentage(
                                                  allocation,
                                                ),
                                              )}
                                            </td>
                                            <td>{allocation.start_date}</td>
                                            <td>{allocation.end_date}</td>
                                            <td>
                                              <StatusBadge
                                                status={allocation.status}
                                              />
                                            </td>
                                            <td>
                                              {renderProjectManagersCell(
                                                allocation,
                                              )}
                                            </td>
                                            <td>
                                              {renderAssignedByCell(allocation)}
                                            </td>
                                            <td className="text-right">
                                              {renderAllocationActions(
                                                allocation,
                                              )}
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {filteredEmployeeGroups.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(
                    currentPage * PAGE_SIZE,
                    filteredEmployeeGroups.length,
                  )}{' '}
                  of {filteredEmployeeGroups.length} employees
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

        {!listError && !isLoading && activeTab === 'history' && (
          <>
            <p className="allocations-capacity-note">
              Showing stored allocation records from the backend (historical
              percentage edit revisions are not retained by the API).
            </p>
            <DataTable
              columns={historyColumns}
              data={paginatedHistory}
              rowKey="allocation_id"
              emptyTitle="No matching allocation records"
              emptyDescription={
                historyScope === 'history'
                  ? 'No completed or cancelled allocations match your current filters.'
                  : 'Try changing or clearing your filters.'
              }
            />

            {filteredFlatAllocations.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentHistoryPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(
                    currentHistoryPage * PAGE_SIZE,
                    filteredFlatAllocations.length,
                  )}{' '}
                  of {filteredFlatAllocations.length} records
                </p>
                {historyPageCount > 1 && (
                  <div className="management-page__pagination-controls">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentHistoryPage === 1}
                      onClick={() => setHistoryPage(currentHistoryPage - 1)}
                    >
                      Previous
                    </Button>
                    <span>
                      Page {currentHistoryPage} of {historyPageCount}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentHistoryPage === historyPageCount}
                      onClick={() => setHistoryPage(currentHistoryPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {!listError && !isLoading && activeTab === 'timeline' && (
          <AllocationTimeline
            employeeGroups={filteredEmployeeGroups.map((group) => ({
              ...group,
              allocations: hasAllocationSpecificFilter
                ? group.matchingAllocations
                : group.allocations,
            }))}
            projectById={projectById}
            onSelectEmployee={(group) =>
              setSelectedEmployeeId(group.employee_id)
            }
          />
        )}
      </section>

      {selectedEmployeeRecord && (
        <EmployeeAllocationModal
          isOpen={Boolean(selectedEmployeeRecord)}
          onClose={() => setSelectedEmployeeId(null)}
          employeeRecord={selectedEmployeeRecord}
          projectById={projectById}
          employeeById={employeeById}
          projectManagersByProjectId={projectManagersByProjectId}
          isAdmin={isAdmin}
          onEditAllocation={(allocation) => openForm(allocation)}
          onStatusAllocation={(allocation) => {
            setStatusError(null)
            setOperationError(null)
            setSuccessMessage(null)
            setStatusModalAllocation(allocation)
          }}
          onCompleteAllocation={handleComplete}
          onCancelAllocation={(allocation) => {
            setOperationError(null)
            setSuccessMessage(null)
            setAllocationToCancel(allocation)
          }}
          completingId={completingId}
        />
      )}

      {formOpen && (
        <Modal
          isOpen={formOpen}
          onClose={closeForm}
          title={
            editingAllocation ? 'Edit allocation' : 'Create project allocation'
          }
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={closeForm}
              disabled={isSaving}
            >
              Cancel
            </Button>
          }
        >
          <AllocationForm
            key={editingAllocation?.allocation_id || 'new-allocation'}
            allocation={editingAllocation}
            employees={activeEmployees}
            projects={projects}
            onSubmit={handleSaveAllocation}
            submitting={isSaving}
            error={formError}
          />
        </Modal>
      )}

      {statusModalAllocation && (
        <Modal
          isOpen={Boolean(statusModalAllocation)}
          onClose={() => {
            if (!isUpdatingStatus) {
              setStatusModalAllocation(null)
            }
          }}
          title="Update allocation status"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setStatusModalAllocation(null)}
              disabled={isUpdatingStatus}
            >
              Cancel
            </Button>
          }
        >
          <StatusForm
            key={statusModalAllocation.allocation_id}
            allocation={statusModalAllocation}
            onSubmit={handleUpdateStatus}
            submitting={isUpdatingStatus}
            error={statusError}
          />
        </Modal>
      )}

      {allocationToCancel && (
        <ConfirmDialog
          isOpen={Boolean(allocationToCancel)}
          onClose={() => {
            if (!isCancelling) {
              setAllocationToCancel(null)
            }
          }}
          onConfirm={handleCancel}
          title="Cancel allocation?"
          message={`Cancel the ${formatPercentage(getAllocationPercentage(allocationToCancel))} allocation for ${employeeById.get(allocationToCancel.employee_id)?.name || 'this employee'} on ${projectById.get(allocationToCancel.project_id)?.project_name || 'this project'}?`}
          confirmLabel="Cancel allocation"
          loading={isCancelling}
        />
      )}
    </div>
  )
}

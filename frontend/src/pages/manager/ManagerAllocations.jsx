import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  cancelAllocation,
  completeAllocation,
  createAllocation,
  getAllocations,
  updateAllocation,
  updateAllocationStatus,
} from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployees } from '../../api/employeeApi'
import { getProjects } from '../../api/projectApi'
import { AllocationForm } from '../../components/allocations/AllocationForm'
import '../../components/allocations/Allocations.css'
import { EmployeeAllocationModal } from '../../components/allocations/EmployeeAllocationModal'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { FilterDropdown } from '../../components/common/FilterDropdown'
import { Modal } from '../../components/common/Modal'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchBar } from '../../components/common/SearchBar'
import { StatusBadge } from '../../components/common/StatusBadge'
import {
  calculateActiveWorkloadCapacity,
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
} from '../../utils/allocationUtils'
import '../ManagementPages.css'

const PAGE_SIZE = 10
const STATUS_OPTIONS = [
  { value: 'planned', label: 'Planned' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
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
        <label className="field-label" htmlFor="mgr-allocation-status">
          Allocation status
        </label>
        <select
          id="mgr-allocation-status"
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

export function ManagerAllocations() {
  const [allocations, setAllocations] = useState([])
  const [employees, setEmployees] = useState([])
  const [projects, setProjects] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [lookupError, setLookupError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(1)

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

        setLookupError(warnings.length > 0 ? warnings.join(' ') : null)
        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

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

  const filteredAllocations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return allocations
      .filter((item) => {
        const emp = employeeById.get(item.employee_id)
        const proj = projectById.get(item.project_id)
        const matchesSearch =
          !normalizedSearch ||
          (emp?.name || '').toLowerCase().includes(normalizedSearch) ||
          (emp?.email || '').toLowerCase().includes(normalizedSearch) ||
          (proj?.project_name || '').toLowerCase().includes(normalizedSearch) ||
          item.employee_id.toLowerCase().includes(normalizedSearch)
        const matchesProject =
          !projectFilter || item.project_id === projectFilter
        const matchesStatus = !statusFilter || item.status === statusFilter
        const matchesFrom = !fromDate || item.end_date >= fromDate
        const matchesTo = !toDate || item.start_date <= toDate
        return (
          matchesSearch &&
          matchesProject &&
          matchesStatus &&
          matchesFrom &&
          matchesTo
        )
      })
      .sort((a, b) => b.start_date.localeCompare(a.start_date))
  }, [
    allocations,
    employeeById,
    projectById,
    search,
    projectFilter,
    statusFilter,
    fromDate,
    toDate,
  ])

  const pageCount = Math.max(
    1,
    Math.ceil(filteredAllocations.length / PAGE_SIZE),
  )
  const currentPage = Math.min(page, pageCount)
  const paginatedAllocations = filteredAllocations.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const selectedEmployeeRecord = useMemo(() => {
    if (!selectedEmployeeId) return null
    const emp = employeeById.get(selectedEmployeeId)
    const empAllocs = allocations.filter(
      (a) => a.employee_id === selectedEmployeeId,
    )
    return {
      employee_id: selectedEmployeeId,
      name: emp?.name || selectedEmployeeId,
      email: emp?.email || '',
      allocations: empAllocs,
      capacity: calculateActiveWorkloadCapacity(empAllocs, todayIso),
    }
  }, [selectedEmployeeId, employeeById, allocations, todayIso])

  const refresh = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((c) => c + 1)
  }

  const hasFilters = Boolean(
    search.trim() || projectFilter || statusFilter || fromDate || toDate,
  )
  const clearFilters = () => {
    setSearch('')
    setProjectFilter('')
    setStatusFilter('')
    setFromDate('')
    setToDate('')
    setPage(1)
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
      refresh()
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
      refresh()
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
      refresh()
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
      refresh()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setAllocationToCancel(null)
    } finally {
      setIsCancelling(false)
    }
  }

  const columns = [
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
    {
      key: 'project_id',
      header: 'Project',
      render: (allocation) => {
        const proj = projectById.get(allocation.project_id)
        return proj ? (
          <Link
            to={`/manager/projects/${proj.project_id}`}
            className="project-link"
          >
            {proj.project_name}
          </Link>
        ) : (
          <span className="management-page__mono">{allocation.project_id}</span>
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
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: 'assigned_by',
      header: 'Assigned by',
      render: (item) => {
        if (!item.assigned_by) return '—'
        const assigner = employeeById.get(item.assigned_by)
        return assigner ? (
          <div>
            <span>{assigner.name}</span>
            <span className="management-page__subtext">{assigner.email}</span>
          </div>
        ) : (
          <span className="management-page__mono">{item.assigned_by}</span>
        )
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (allocation) => (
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
          {(allocation.status === 'planned' ||
            allocation.status === 'active') && (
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
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Allocation Management"
        description="View and manage employee allocations within your authorized projects. Capacity limits are validated by the backend."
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
          onRetry={isLoading ? null : refresh}
        />
      )}

      {!isLoading && activeEmployees.length === 0 && !lookupError && (
        <p className="management-page__hint">
          Only employees currently within your backend scope are listed in the
          employee selector.
        </p>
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
              placeholder="Search by employee or project"
              label="Search allocations"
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
              label="Status"
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={(value) => {
                setStatusFilter(value)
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

        <div className="allocations-date-filters">
          <label className="allocations-date-field" htmlFor="mgr-alloc-from">
            From date
            <input
              id="mgr-alloc-from"
              type="date"
              className="field-input"
              value={fromDate}
              onChange={(event) => {
                setFromDate(event.target.value)
                setPage(1)
              }}
            />
          </label>
          <label className="allocations-date-field" htmlFor="mgr-alloc-to">
            To date
            <input
              id="mgr-alloc-to"
              type="date"
              className="field-input"
              value={toDate}
              onChange={(event) => {
                setToDate(event.target.value)
                setPage(1)
              }}
            />
          </label>
        </div>

        {!listError && (
          <>
            <DataTable
              columns={columns}
              data={paginatedAllocations}
              rowKey="allocation_id"
              loading={isLoading}
              emptyTitle={
                allocations.length === 0
                  ? 'No allocations in scope'
                  : 'No matching allocations'
              }
              emptyDescription={
                allocations.length === 0
                  ? 'Create an allocation for one of your projects to begin.'
                  : 'Try clearing or adjusting your filters.'
              }
            />

            {!isLoading && filteredAllocations.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(
                    currentPage * PAGE_SIZE,
                    filteredAllocations.length,
                  )}{' '}
                  of {filteredAllocations.length} allocations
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
            key={editingAllocation?.allocation_id || 'new-mgr-allocation'}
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
            if (!isUpdatingStatus) setStatusModalAllocation(null)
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
            if (!isCancelling) setAllocationToCancel(null)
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

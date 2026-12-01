import { useEffect, useMemo, useState } from 'react'
import {
  createEmployee,
  deactivateEmployee,
  getEmployeeAllocations,
  getEmployeeById,
  getEmployeeRoles,
  getEmployeeSkills,
  getEmployees,
  getRoles,
  updateEmployee,
} from '../api/employeeApi'
import { extractApiErrorMessage } from '../api/axiosInstance'
import { BulkEmployeeUploadModal } from '../components/employees/BulkEmployeeUploadModal'
import { EmployeeDetailsModal } from '../components/employees/EmployeeDetailsModal'
import { EmployeeForm } from '../components/employees/EmployeeForm'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { DataTable } from '../components/common/DataTable'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { FilterDropdown } from '../components/common/FilterDropdown'
import { Modal } from '../components/common/Modal'
import { PageHeader } from '../components/common/PageHeader'
import { SearchBar } from '../components/common/SearchBar'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import './Employees.css'

const PAGE_SIZE = 10
const STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]

const DETAIL_REQUESTS = [
  { key: 'employee', label: 'Basic information', request: getEmployeeById },
  { key: 'roles', label: 'Assigned roles', request: getEmployeeRoles },
  { key: 'skills', label: 'Skills', request: getEmployeeSkills },
  {
    key: 'allocations',
    label: 'Project allocations',
    request: getEmployeeAllocations,
  },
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

export function Employees() {
  const { currentUserRoles } = useAuth()
  const [employees, setEmployees] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [roles, setRoles] = useState([])
  const [rolesLoading, setRolesLoading] = useState(true)
  const [rolesError, setRolesError] = useState(null)
  const [rolesReloadCount, setRolesReloadCount] = useState(0)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false)
  const [employeeToDeactivate, setEmployeeToDeactivate] = useState(null)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [detailEmployee, setDetailEmployee] = useState(null)
  const [detailData, setDetailData] = useState(null)
  const [detailErrors, setDetailErrors] = useState([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailRetryCount, setDetailRetryCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    getEmployees()
      .then((result) => {
        if (isCurrent) {
          setEmployees(result)
          setListError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setListError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  useEffect(() => {
    let isCurrent = true

    getRoles()
      .then((result) => {
        if (isCurrent) {
          setRoles(result)
          setRolesError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setRolesError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setRolesLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [rolesReloadCount])

  const detailEmployeeId = detailEmployee?.employee_id

  useEffect(() => {
    if (!detailEmployeeId) {
      return undefined
    }

    let isCurrent = true

    Promise.allSettled(
      DETAIL_REQUESTS.map(({ request }) => request(detailEmployeeId)),
    ).then((results) => {
      if (!isCurrent) {
        return
      }

      const nextData = {}
      const nextErrors = []

      results.forEach((result, index) => {
        const { key, label } = DETAIL_REQUESTS[index]

        if (result.status === 'fulfilled') {
          nextData[key] = result.value
        } else {
          nextData[key] = null
          nextErrors.push({
            key,
            message: `${label}: ${getErrorMessage(result.reason)}`,
          })
        }
      })

      setDetailData(nextData)
      setDetailErrors(nextErrors)
      setDetailLoading(false)
    })

    return () => {
      isCurrent = false
    }
  }, [detailEmployeeId, detailRetryCount])

  const roleNamesById = useMemo(
    () => new Map(roles.map((role) => [role.role_id, role.role_name])),
    [roles],
  )
  const isAdmin = currentUserRoles.some((role) => role.role_name === 'Admin')

  const filteredEmployees = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return employees.filter((employee) => {
      const matchesSearch =
        !normalizedSearch ||
        employee.name.toLowerCase().includes(normalizedSearch) ||
        employee.email.toLowerCase().includes(normalizedSearch)
      const matchesStatus =
        !statusFilter || employee.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [employees, search, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filteredEmployees.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paginatedEmployees = filteredEmployees.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const refreshEmployees = () => {
    setPage(1)
    setIsLoading(true)
    setListError(null)
    setReloadCount((count) => count + 1)
  }

  const retryRoles = () => {
    setRolesLoading(true)
    setRolesError(null)
    setRolesReloadCount((count) => count + 1)
  }

  const openCreateForm = () => {
    setEditingEmployee(null)
    setFormError(null)
    setFormOpen(true)
  }

  const openEditForm = (employee) => {
    setEditingEmployee(employee)
    setFormError(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    if (isSaving) {
      return
    }
    setFormOpen(false)
    setEditingEmployee(null)
    setFormError(null)
  }

  const handleSaveEmployee = async (employeeData) => {
    setIsSaving(true)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingEmployee) {
        await updateEmployee(editingEmployee.employee_id, employeeData)
        setSuccessMessage('Employee details updated.')
      } else {
        await createEmployee(employeeData)
        setSuccessMessage('Employee created.')
      }
      setFormOpen(false)
      setEditingEmployee(null)
      refreshEmployees()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const openDetails = (employee) => {
    setDetailEmployee(employee)
    setDetailData(null)
    setDetailErrors([])
    setDetailLoading(true)
  }

  const closeDetails = () => {
    setDetailEmployee(null)
    setDetailData(null)
    setDetailErrors([])
  }

  const retryDetails = () => {
    setDetailLoading(true)
    setDetailRetryCount((count) => count + 1)
  }

  const handleDeactivate = async () => {
    if (!employeeToDeactivate) {
      return
    }

    setIsDeactivating(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await deactivateEmployee(employeeToDeactivate.employee_id)
      setSuccessMessage(
        `${employeeToDeactivate.name} was marked as inactive.`,
      )
      setEmployeeToDeactivate(null)
      refreshEmployees()
    } catch (error) {
      setOperationError(getErrorMessage(error))
    } finally {
      setIsDeactivating(false)
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Employee',
      render: (employee) => (
        <div className="employee-table__identity">
          <strong>{employee.name}</strong>
          <span>{employee.email}</span>
        </div>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (employee) =>
        employee.role_ids
          .map(
            (roleId) =>
              roleNamesById.get(roleId) || `Role ID ${roleId}`,
          )
          .join(', '),
    },
    {
      key: 'experience_years',
      header: 'Experience',
      render: (employee) => `${employee.experience_years} years`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (employee) => <StatusBadge status={employee.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (employee) => (
        <div className="employee-table__actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openDetails(employee)}
          >
            Details
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openEditForm(employee)}
          >
            Edit
          </Button>
          {employee.status === 'active' && isAdmin && (
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                setOperationError(null)
                setEmployeeToDeactivate(employee)
              }}
            >
              Deactivate
            </Button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="employees-page">
      <PageHeader
        title="Employees"
        description="Search, review, and manage employee records."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setBulkUploadOpen(true)}
            >
              Bulk upload
            </Button>
            <Button type="button" onClick={openCreateForm}>
              Add employee
            </Button>
          </>
        }
      />

      {successMessage && (
        <div className="alert alert--success" role="status">
          {successMessage}
        </div>
      )}
      {operationError && (
        <ErrorMessage
          message={operationError}
          onRetry={employeeToDeactivate ? handleDeactivate : null}
        />
      )}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refreshEmployees}
        />
      )}

      <div className="toolbar employees-toolbar">
        <div className="toolbar__filters">
          <SearchBar
            value={search}
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            placeholder="Search by name or email"
            label="Search employees by name or email"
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
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={refreshEmployees}
          loading={isLoading}
        >
          Refresh
        </Button>
      </div>

      {!listError && (
        <>
          <DataTable
            columns={columns}
            data={paginatedEmployees}
            rowKey="employee_id"
            loading={isLoading}
            emptyTitle={
              employees.length === 0
                ? 'No employees yet'
                : 'No matching employees'
            }
            emptyDescription={
              employees.length === 0
                ? 'Employee records will appear here when available.'
                : 'Try changing your search or status filter.'
            }
          />

          {!isLoading && filteredEmployees.length > 0 && (
            <div className="employee-pagination">
              <p>
                Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                {Math.min(currentPage * PAGE_SIZE, filteredEmployees.length)} of{' '}
                {filteredEmployees.length} employees
              </p>
              {pageCount > 1 && (
                <div className="employee-pagination__controls">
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

      {formOpen && (
        <Modal
          isOpen={formOpen}
          onClose={closeForm}
          title={editingEmployee ? 'Edit employee' : 'Add employee'}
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
          <EmployeeForm
            key={editingEmployee?.employee_id || 'new-employee'}
            employee={editingEmployee}
            canEditPrivilegedFields={isAdmin}
            roles={roles}
            rolesLoading={rolesLoading}
            rolesError={rolesError}
            onRetryRoles={retryRoles}
            isSubmitting={isSaving}
            submitError={formError}
            onSubmit={handleSaveEmployee}
          />
        </Modal>
      )}

      {bulkUploadOpen && (
        <BulkEmployeeUploadModal
          isOpen={bulkUploadOpen}
          onClose={() => setBulkUploadOpen(false)}
          onImported={refreshEmployees}
          roles={roles}
          rolesError={rolesError}
          onRetryRoles={retryRoles}
        />
      )}

      {employeeToDeactivate && (
        <ConfirmDialog
          isOpen={Boolean(employeeToDeactivate)}
          onClose={() => {
            if (!isDeactivating) {
              setEmployeeToDeactivate(null)
              setOperationError(null)
            }
          }}
          onConfirm={handleDeactivate}
          title="Deactivate employee"
          message={`Mark ${employeeToDeactivate.name} as inactive? This will not delete the employee record.`}
          confirmLabel="Deactivate"
          loading={isDeactivating}
        />
      )}

      {detailEmployee && (
        <EmployeeDetailsModal
          isOpen={Boolean(detailEmployee)}
          onClose={closeDetails}
          loading={detailLoading}
          employee={detailData?.employee ?? null}
          roles={detailData?.roles ?? null}
          skills={detailData?.skills ?? null}
          allocations={detailData?.allocations ?? null}
          errors={detailErrors}
          onRetry={retryDetails}
        />
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { extractApiErrorMessage } from '../api/axiosInstance'
import { getEmployees } from '../api/employeeApi'
import {
  assignEmployeeRole,
  createRole,
  deleteRole,
  getEmployeeRoles,
  getRoles,
  removeEmployeeRole,
  updateRole,
} from '../api/roleApi'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { DataTable } from '../components/common/DataTable'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { FilterDropdown } from '../components/common/FilterDropdown'
import { Input } from '../components/common/Input'
import { Modal } from '../components/common/Modal'
import { PageHeader } from '../components/common/PageHeader'
import { SearchBar } from '../components/common/SearchBar'
import { useAuth } from '../hooks/useAuth'
import './ManagementPages.css'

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

function RoleForm({ role, onSubmit, submitting, error }) {
  const [roleName, setRoleName] = useState(role?.role_name || '')
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const trimmed = roleName.trim()
    if (trimmed.length < 2 || trimmed.length > 50) {
      setValidationError('Role name must be between 2 and 50 characters.')
      return
    }
    setValidationError('')
    onSubmit({ role_name: trimmed })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      <Input
        label="Role name"
        name="role_name"
        value={roleName}
        onChange={(event) => {
          setRoleName(event.target.value)
          setValidationError('')
        }}
        placeholder="e.g. Project Lead"
        error={validationError}
        required
      />
      <Button type="submit" loading={submitting} fullWidth>
        {role ? 'Save changes' : 'Create role'}
      </Button>
    </form>
  )
}

function AssignEmployeeRoleForm({
  availableRoles,
  onSubmit,
  submitting,
  error,
}) {
  const [roleId, setRoleId] = useState('')
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!roleId) {
      setValidationError('Select a role to assign.')
      return
    }
    setValidationError('')
    onSubmit(Number(roleId))
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      <div className="field-group">
        <label className="field-label" htmlFor="assign-employee-role-select">
          Role
        </label>
        <select
          id="assign-employee-role-select"
          className="field-input management-page__select"
          value={roleId}
          onChange={(event) => {
            setRoleId(event.target.value)
            setValidationError('')
          }}
          required
        >
          <option value="">Select a role</option>
          {availableRoles.map((role) => (
            <option key={role.role_id} value={role.role_id}>
              {role.role_name}
            </option>
          ))}
        </select>
        {validationError && (
          <p className="field-error" role="alert">
            {validationError}
          </p>
        )}
      </div>
      <Button type="submit" loading={submitting} fullWidth>
        Assign role
      </Button>
    </form>
  )
}

export function Roles() {
  const { currentUserRoles } = useAuth()
  const isAdmin = currentUserRoles.some((role) => role.role_name === 'Admin')

  const [roles, setRoles] = useState([])
  const [rolesLoading, setRolesLoading] = useState(true)
  const [rolesError, setRolesError] = useState(null)
  const [rolesReloadCount, setRolesReloadCount] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [roleFormOpen, setRoleFormOpen] = useState(false)
  const [editingRole, setEditingRole] = useState(null)
  const [isSavingRole, setIsSavingRole] = useState(false)
  const [roleFormError, setRoleFormError] = useState(null)
  const [roleToDelete, setRoleToDelete] = useState(null)
  const [isDeletingRole, setIsDeletingRole] = useState(false)

  const [employees, setEmployees] = useState([])
  const [employeesLoading, setEmployeesLoading] = useState(true)
  const [employeesError, setEmployeesError] = useState(null)
  const [employeesReloadCount, setEmployeesReloadCount] = useState(0)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [employeeRoles, setEmployeeRoles] = useState([])
  const [employeeRolesLoading, setEmployeeRolesLoading] = useState(false)
  const [employeeRolesError, setEmployeeRolesError] = useState(null)
  const [employeeRolesReloadCount, setEmployeeRolesReloadCount] = useState(0)

  const [assignModalOpen, setAssignModalOpen] = useState(false)
  const [assignError, setAssignError] = useState(null)
  const [isAssigning, setIsAssigning] = useState(false)
  const [roleToRemove, setRoleToRemove] = useState(null)
  const [isRemovingEmployeeRole, setIsRemovingEmployeeRole] = useState(false)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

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

  useEffect(() => {
    let isCurrent = true
    getEmployees()
      .then((result) => {
        if (isCurrent) {
          setEmployees(result)
          setEmployeesError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setEmployeesError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setEmployeesLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [employeesReloadCount])

  useEffect(() => {
    if (!selectedEmployeeId) {
      return undefined
    }

    let isCurrent = true
    getEmployeeRoles(selectedEmployeeId)
      .then((result) => {
        if (isCurrent) {
          setEmployeeRoles(result)
          setEmployeeRolesError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setEmployeeRolesError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setEmployeeRolesLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [selectedEmployeeId, employeeRolesReloadCount])

  const filteredRoles = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    if (!normalizedSearch) {
      return roles
    }
    return roles.filter((role) =>
      role.role_name.toLowerCase().includes(normalizedSearch),
    )
  }, [roles, search])

  const pageCount = Math.max(1, Math.ceil(filteredRoles.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paginatedRoles = filteredRoles.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const availableRolesForEmployee = useMemo(() => {
    const assignedIds = new Set(employeeRoles.map((role) => role.role_id))
    return roles.filter((role) => !assignedIds.has(role.role_id))
  }, [employeeRoles, roles])

  const selectedEmployee = useMemo(
    () =>
      employees.find((emp) => emp.employee_id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId],
  )

  const refreshRoles = () => {
    setRolesLoading(true)
    setRolesError(null)
    setRolesReloadCount((count) => count + 1)
  }

  const refreshEmployees = () => {
    setEmployeesLoading(true)
    setEmployeesError(null)
    setEmployeesReloadCount((count) => count + 1)
  }

  const refreshEmployeeRoles = () => {
    if (!selectedEmployeeId) return
    setEmployeeRolesLoading(true)
    setEmployeeRolesError(null)
    setEmployeeRolesReloadCount((count) => count + 1)
  }

  const selectEmployee = (nextEmployeeId) => {
    setSelectedEmployeeId(nextEmployeeId)
    setEmployeeRoles([])
    setEmployeeRolesError(null)
    setEmployeeRolesLoading(Boolean(nextEmployeeId))
    setOperationError(null)
    setSuccessMessage(null)
  }

  const openRoleForm = (role = null) => {
    setEditingRole(role)
    setRoleFormError(null)
    setOperationError(null)
    setSuccessMessage(null)
    setRoleFormOpen(true)
  }

  const closeRoleForm = () => {
    if (isSavingRole) return
    setRoleFormOpen(false)
    setEditingRole(null)
    setRoleFormError(null)
  }

  const handleSaveRole = async (roleData) => {
    setIsSavingRole(true)
    setRoleFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingRole) {
        await updateRole(editingRole.role_id, roleData)
        setSuccessMessage('Role updated.')
      } else {
        await createRole(roleData)
        setSuccessMessage('Role created.')
      }
      setRoleFormOpen(false)
      setEditingRole(null)
      refreshRoles()
      if (selectedEmployeeId) {
        refreshEmployeeRoles()
      }
    } catch (error) {
      setRoleFormError(getErrorMessage(error))
    } finally {
      setIsSavingRole(false)
    }
  }

  const handleDeleteRole = async () => {
    if (!roleToDelete) return
    setIsDeletingRole(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await deleteRole(roleToDelete.role_id)
      setSuccessMessage(`Role "${roleToDelete.role_name}" deleted.`)
      setRoleToDelete(null)
      refreshRoles()
      if (selectedEmployeeId) {
        refreshEmployeeRoles()
      }
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setRoleToDelete(null)
    } finally {
      setIsDeletingRole(false)
    }
  }

  const handleAssignRole = async (roleId) => {
    if (!selectedEmployeeId) return
    setIsAssigning(true)
    setAssignError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      const assigned = await assignEmployeeRole(selectedEmployeeId, roleId)
      setSuccessMessage(
        `Role "${assigned.role_name}" assigned to ${selectedEmployee?.name || 'employee'}.`,
      )
      setAssignModalOpen(false)
      refreshEmployeeRoles()
    } catch (error) {
      setAssignError(getErrorMessage(error))
    } finally {
      setIsAssigning(false)
    }
  }

  const handleRemoveEmployeeRole = async () => {
    if (!selectedEmployeeId || !roleToRemove) return
    setIsRemovingEmployeeRole(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await removeEmployeeRole(selectedEmployeeId, roleToRemove.role_id)
      setSuccessMessage(
        `Role "${roleToRemove.role_name}" removed from ${selectedEmployee?.name || 'employee'}.`,
      )
      setRoleToRemove(null)
      refreshEmployeeRoles()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setRoleToRemove(null)
    } finally {
      setIsRemovingEmployeeRole(false)
    }
  }

  const roleColumns = [
    { key: 'role_id', header: 'ID' },
    { key: 'role_name', header: 'Role name' },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (role) => (
              <div className="management-page__actions">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => openRoleForm(role)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setOperationError(null)
                    setSuccessMessage(null)
                    setRoleToDelete(role)
                  }}
                >
                  Delete
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ]

  const employeeRoleColumns = [
    { key: 'role_id', header: 'Role ID' },
    { key: 'role_name', header: 'Role name' },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (role) => (
              <div className="management-page__actions">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setOperationError(null)
                    setSuccessMessage(null)
                    setRoleToRemove(role)
                  }}
                >
                  Remove
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Roles"
        description="Manage system roles and employee role assignments."
        actions={
          isAdmin ? (
            <Button type="button" onClick={() => openRoleForm()}>
              Create role
            </Button>
          ) : null
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {operationError && <ErrorMessage message={operationError} />}

      <section className="card management-page__card" aria-labelledby="role-catalog-heading">
        <div className="management-page__section-header">
          <div>
            <h2 id="role-catalog-heading" className="management-page__section-title">
              Role catalog
            </h2>
            <p className="management-page__section-description">
              View defined roles across the application.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={refreshRoles}
            loading={rolesLoading}
          >
            Refresh
          </Button>
        </div>

        {rolesError && (
          <ErrorMessage
            message={rolesError}
            onRetry={rolesLoading ? null : refreshRoles}
          />
        )}

        <div className="management-page__toolbar">
          <div className="management-page__filters">
            <SearchBar
              value={search}
              onChange={(value) => {
                setSearch(value)
                setPage(1)
              }}
              placeholder="Search roles by name"
              label="Search roles by name"
            />
          </div>
        </div>

        {!rolesError && (
          <>
            <DataTable
              columns={roleColumns}
              data={paginatedRoles}
              rowKey="role_id"
              loading={rolesLoading}
              emptyTitle={
                roles.length === 0 ? 'No roles defined' : 'No matching roles'
              }
              emptyDescription={
                roles.length === 0
                  ? 'Create a role to start organizing access.'
                  : 'Try adjusting your search query.'
              }
            />

            {!rolesLoading && filteredRoles.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredRoles.length)} of{' '}
                  {filteredRoles.length} roles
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

      <section
        className="card management-page__card"
        aria-labelledby="employee-roles-heading"
      >
        <div className="management-page__section-header">
          <div>
            <h2 id="employee-roles-heading" className="management-page__section-title">
              Employee role assignments
            </h2>
            <p className="management-page__section-description">
              Inspect roles assigned to an employee
              {isAdmin ? ' and assign or remove roles.' : '.'}
            </p>
          </div>
          {isAdmin && (
            <Button
              type="button"
              onClick={() => {
                setAssignError(null)
                setOperationError(null)
                setSuccessMessage(null)
                setAssignModalOpen(true)
              }}
              disabled={
                !selectedEmployeeId || availableRolesForEmployee.length === 0
              }
            >
              Assign role
            </Button>
          )}
        </div>

        {employeesError && (
          <ErrorMessage
            message={employeesError}
            onRetry={employeesLoading ? null : refreshEmployees}
          />
        )}

        <div className="management-page__toolbar">
          <div className="management-page__filters">
            <FilterDropdown
              label="Employee"
              value={selectedEmployeeId}
              onChange={selectEmployee}
              options={employees.map((employee) => ({
                value: employee.employee_id,
                label: `${employee.name} (${employee.email})`,
              }))}
              includeAll={false}
            />
          </div>
          {selectedEmployeeId && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refreshEmployeeRoles}
              loading={employeeRolesLoading}
            >
              Refresh roles
            </Button>
          )}
        </div>

        {employeeRolesError && (
          <ErrorMessage
            message={employeeRolesError}
            onRetry={employeeRolesLoading ? null : refreshEmployeeRoles}
          />
        )}

        {employeesLoading ? (
          <DataTable columns={[]} data={[]} loading />
        ) : !selectedEmployeeId ? (
          <p className="management-page__hint">
            Select an employee to view their assigned roles.
          </p>
        ) : (
          <DataTable
            columns={employeeRoleColumns}
            data={employeeRoles}
            rowKey="role_id"
            loading={employeeRolesLoading}
            emptyTitle="No roles assigned"
            emptyDescription="No role assignments were returned for this employee."
          />
        )}
      </section>

      {roleFormOpen && (
        <Modal
          isOpen={roleFormOpen}
          onClose={closeRoleForm}
          title={editingRole ? 'Edit role' : 'Create role'}
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={closeRoleForm}
              disabled={isSavingRole}
            >
              Cancel
            </Button>
          }
        >
          <RoleForm
            key={editingRole?.role_id || 'new-role'}
            role={editingRole}
            onSubmit={handleSaveRole}
            submitting={isSavingRole}
            error={roleFormError}
          />
        </Modal>
      )}

      {assignModalOpen && (
        <Modal
          isOpen={assignModalOpen}
          onClose={() => {
            if (!isAssigning) {
              setAssignModalOpen(false)
              setAssignError(null)
            }
          }}
          title="Assign role to employee"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAssignModalOpen(false)}
              disabled={isAssigning}
            >
              Cancel
            </Button>
          }
        >
          <AssignEmployeeRoleForm
            key={selectedEmployeeId}
            availableRoles={availableRolesForEmployee}
            onSubmit={handleAssignRole}
            submitting={isAssigning}
            error={assignError}
          />
        </Modal>
      )}

      {roleToDelete && (
        <ConfirmDialog
          isOpen={Boolean(roleToDelete)}
          onClose={() => {
            if (!isDeletingRole) {
              setRoleToDelete(null)
            }
          }}
          onConfirm={handleDeleteRole}
          title="Delete role?"
          message={`Delete "${roleToDelete.role_name}"? This cannot be undone.`}
          confirmLabel="Delete role"
          loading={isDeletingRole}
        />
      )}

      {roleToRemove && (
        <ConfirmDialog
          isOpen={Boolean(roleToRemove)}
          onClose={() => {
            if (!isRemovingEmployeeRole) {
              setRoleToRemove(null)
            }
          }}
          onConfirm={handleRemoveEmployeeRole}
          title="Remove employee role?"
          message={`Remove "${roleToRemove.role_name}" from ${selectedEmployee?.name || 'this employee'}? Employees must retain at least one role.`}
          confirmLabel="Remove role"
          loading={isRemovingEmployeeRole}
        />
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import {
  activateAssignment,
  allocateAssignment,
  createAssignment,
  deactivateAssignment,
  getActiveAssignments,
  getAssignmentAllocationDetail,
  getAssignmentAllocations,
  getAssignmentResults,
  getAssignmentResultSummaries,
  getAssignments,
  getManagerAssignmentReports,
  getManagerAssignmentSummaries,
  updateAssignment,
} from '../api/assessmentApi'
import { extractApiErrorMessage } from '../api/axiosInstance'
import { getEmployees } from '../api/employeeApi'
import { AssessmentQuestionsModal } from '../components/assessments/AssessmentQuestionsModal'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { DataTable } from '../components/common/DataTable'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { FilterDropdown } from '../components/common/FilterDropdown'
import { Input } from '../components/common/Input'
import { Modal } from '../components/common/Modal'
import { PageHeader } from '../components/common/PageHeader'
import { SearchBar } from '../components/common/SearchBar'
import { StatusBadge } from '../components/common/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import './ManagementPages.css'

const PAGE_SIZE = 10
const ACTIVE_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
]
const SUBMISSION_STATUS_OPTIONS = [
  { value: 'assigned', label: 'Assigned' },
  { value: 'submitted', label: 'Submitted' },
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

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

function AssignmentForm({ assignment = null, onSubmit, submitting, error }) {
  const [title, setTitle] = useState(assignment?.title || '')
  const [description, setDescription] = useState(assignment?.description || '')
  const [passPercentage, setPassPercentage] = useState(
    String(assignment?.pass_percentage ?? 70),
  )
  const [isActive, setIsActive] = useState(assignment?.is_active ?? true)
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const trimmedTitle = title.trim()
    const trimmedDescription = description.trim()
    const parsedPass = Number(passPercentage)

    if (trimmedTitle.length < 1 || trimmedTitle.length > 150) {
      setValidationError('Title must be between 1 and 150 characters.')
      return
    }
    if (trimmedDescription.length > 500) {
      setValidationError('Description must be 500 characters or fewer.')
      return
    }
    if (!Number.isInteger(parsedPass) || parsedPass < 0 || parsedPass > 100) {
      setValidationError(
        'Pass percentage must be an integer between 0 and 100.',
      )
      return
    }

    setValidationError('')
    if (assignment) {
      const updates = {}
      if (trimmedTitle !== assignment.title) {
        updates.title = trimmedTitle
      }
      const nextDescription = trimmedDescription || null
      if (nextDescription !== (assignment.description || null)) {
        updates.description = nextDescription
      }
      if (parsedPass !== assignment.pass_percentage) {
        updates.pass_percentage = parsedPass
      }
      if (isActive !== assignment.is_active) {
        updates.is_active = isActive
      }
      if (Object.keys(updates).length === 0) {
        setValidationError('Change at least one field before saving.')
        return
      }
      onSubmit(updates)
    } else {
      onSubmit({
        title: trimmedTitle,
        description: trimmedDescription || null,
        pass_percentage: parsedPass,
        is_active: isActive,
      })
    }
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      <Input
        label="Title"
        name="title"
        value={title}
        onChange={(event) => {
          setTitle(event.target.value)
          setValidationError('')
        }}
        placeholder="e.g. FastAPI Security Assessment"
        required
      />
      <div className="field-group">
        <label className="field-label" htmlFor="assessment-description">
          Description
        </label>
        <textarea
          id="assessment-description"
          className="field-input management-page__textarea"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            setValidationError('')
          }}
          maxLength={500}
          placeholder="Optional description (max 500 characters)"
        />
      </div>
      <Input
        label="Pass percentage (0-100)"
        name="pass_percentage"
        type="number"
        value={passPercentage}
        onChange={(event) => {
          setPassPercentage(event.target.value)
          setValidationError('')
        }}
        min="0"
        max="100"
        hint={
          assignment
            ? 'Passing percentage cannot be changed after the assessment is allocated.'
            : undefined
        }
        required
      />
      <label className="management-page__checkbox">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
        />
        Active assessment
      </label>
      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}
      <Button type="submit" loading={submitting} fullWidth>
        {assignment ? 'Save changes' : 'Create assessment'}
      </Button>
    </form>
  )
}

function AllocateAssignmentForm({
  employees,
  assignments,
  onSubmit,
  submitting,
  error,
}) {
  const [employeeId, setEmployeeId] = useState('')
  const [assignmentId, setAssignmentId] = useState('')
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!employeeId || !assignmentId) {
      setValidationError('Select both an employee and an active assessment.')
      return
    }
    setValidationError('')
    onSubmit({ employee_id: employeeId, assignment_id: assignmentId })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      <div className="field-group">
        <label className="field-label" htmlFor="allocate-employee-id">
          Employee
        </label>
        <select
          id="allocate-employee-id"
          className="field-input management-page__select"
          value={employeeId}
          onChange={(event) => {
            setEmployeeId(event.target.value)
            setValidationError('')
          }}
          required
        >
          <option value="">Select an employee</option>
          {employees.map((emp) => (
            <option key={emp.employee_id} value={emp.employee_id}>
              {emp.name} ({emp.email})
            </option>
          ))}
        </select>
      </div>
      <div className="field-group">
        <label className="field-label" htmlFor="allocate-assignment-id">
          Active assessment
        </label>
        <select
          id="allocate-assignment-id"
          className="field-input management-page__select"
          value={assignmentId}
          onChange={(event) => {
            setAssignmentId(event.target.value)
            setValidationError('')
          }}
          required
        >
          <option value="">Select an active assessment</option>
          {assignments.map((item) => (
            <option key={item.assignment_id} value={item.assignment_id}>
              {item.title} (Pass: {item.pass_percentage}%)
            </option>
          ))}
        </select>
        <p className="field-hint">
          Assessments must be active and contain at least one valid question to
          be allocated.
        </p>
      </div>
      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}
      <Button type="submit" loading={submitting} fullWidth>
        Assign assessment
      </Button>
    </form>
  )
}

export function Assessments() {
  const { currentUserRoles } = useAuth()
  const isAdmin = currentUserRoles.some((role) => role.role_name === 'Admin')

  const [activeTab, setActiveTab] = useState('catalog')

  const [assignments, setAssignments] = useState([])
  const [employees, setEmployees] = useState([])
  const [allocations, setAllocations] = useState([])
  const [summaries, setSummaries] = useState([])
  const [results, setResults] = useState([])

  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState(null)
  const [catalogReload, setCatalogReload] = useState(0)

  const [allocationsLoading, setAllocationsLoading] = useState(isAdmin)
  const [allocationsError, setAllocationsError] = useState(null)
  const [allocationsReload, setAllocationsReload] = useState(0)

  const [resultsLoading, setResultsLoading] = useState(true)
  const [resultsError, setResultsError] = useState(null)
  const [resultsReload, setResultsReload] = useState(0)

  const [catalogSearch, setCatalogSearch] = useState('')
  const [catalogActiveFilter, setCatalogActiveFilter] = useState('')
  const [catalogPage, setCatalogPage] = useState(1)

  const [allocEmployeeFilter, setAllocEmployeeFilter] = useState('')
  const [allocAssignmentFilter, setAllocAssignmentFilter] = useState('')
  const [allocStatusFilter, setAllocStatusFilter] = useState('')
  const [allocPage, setAllocPage] = useState(1)

  const [resEmployeeFilter, setResEmployeeFilter] = useState('')
  const [resAssignmentFilter, setResAssignmentFilter] = useState('')
  const [resStatusFilter, setResStatusFilter] = useState('')
  const [resPage, setResPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [questionsAssignment, setQuestionsAssignment] = useState(null)
  const [assignmentToDeactivate, setAssignmentToDeactivate] = useState(null)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [activatingId, setActivatingId] = useState(null)

  const [allocateOpen, setAllocateOpen] = useState(false)
  const [isAllocating, setIsAllocating] = useState(false)
  const [allocateError, setAllocateError] = useState(null)

  const [detailAllocation, setDetailAllocation] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(null)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true
    const fetchCatalog = isAdmin ? getAssignments() : getActiveAssignments()

    Promise.allSettled([fetchCatalog, getEmployees()]).then(
      ([catalogRes, empRes]) => {
        if (!isCurrent) return
        if (catalogRes.status === 'fulfilled') {
          setAssignments(catalogRes.value)
          setCatalogError(null)
        } else {
          setCatalogError(getErrorMessage(catalogRes.reason))
        }
        if (empRes.status === 'fulfilled') {
          setEmployees(empRes.value)
        }
        setCatalogLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [isAdmin, catalogReload])

  useEffect(() => {
    if (!isAdmin) return undefined
    let isCurrent = true
    getAssignmentAllocations()
      .then((result) => {
        if (isCurrent) {
          setAllocations(result)
          setAllocationsError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setAllocationsError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setAllocationsLoading(false)
        }
      })
    return () => {
      isCurrent = false
    }
  }, [isAdmin, allocationsReload])

  useEffect(() => {
    let isCurrent = true

    if (isAdmin) {
      Promise.allSettled([
        getAssignmentResultSummaries(),
        getAssignmentResults(),
      ]).then(([summaryRes, resultsRes]) => {
        if (!isCurrent) return
        const errs = []
        if (summaryRes.status === 'fulfilled') {
          setSummaries(summaryRes.value)
        } else {
          errs.push(getErrorMessage(summaryRes.reason))
        }
        if (resultsRes.status === 'fulfilled') {
          setResults(resultsRes.value)
        } else {
          errs.push(getErrorMessage(resultsRes.reason))
        }
        setResultsError(errs.length > 0 ? errs.join(' ') : null)
        setResultsLoading(false)
      })
    } else {
      Promise.allSettled([
        getManagerAssignmentSummaries(),
        getManagerAssignmentReports(),
      ]).then(([summaryRes, reportsRes]) => {
        if (!isCurrent) return
        const errs = []
        if (summaryRes.status === 'fulfilled') {
          setSummaries(summaryRes.value)
        } else {
          errs.push(getErrorMessage(summaryRes.reason))
        }
        if (reportsRes.status === 'fulfilled') {
          const flattened = reportsRes.value.flatMap((report) =>
            report.employee_assignments.map((ea) => ({
              employee_assignment_id: ea.employee_assignment_id,
              employee_id: ea.employee.employee_id,
              employee_name: ea.employee.name,
              employee_email: ea.employee.email,
              assignment_id: report.assignment_id,
              assignment_title: report.title,
              status: ea.status,
              score: ea.score,
              result: ea.result,
              assigned_at: ea.assigned_at,
              submitted_at: ea.submitted_at,
            })),
          )
          setResults(flattened)
        } else {
          errs.push(getErrorMessage(reportsRes.reason))
        }
        setResultsError(errs.length > 0 ? errs.join(' ') : null)
        setResultsLoading(false)
      })
    }

    return () => {
      isCurrent = false
    }
  }, [isAdmin, resultsReload])

  const employeeById = useMemo(
    () => new Map(employees.map((emp) => [emp.employee_id, emp])),
    [employees],
  )
  const assignmentById = useMemo(
    () => new Map(assignments.map((item) => [item.assignment_id, item])),
    [assignments],
  )
  const activeEmployees = useMemo(
    () => employees.filter((emp) => emp.status === 'active'),
    [employees],
  )
  const activeAssignments = useMemo(
    () => assignments.filter((item) => item.is_active),
    [assignments],
  )

  const filteredCatalog = useMemo(() => {
    const normalized = catalogSearch.trim().toLowerCase()
    return assignments.filter((item) => {
      const matchesSearch =
        !normalized ||
        item.title.toLowerCase().includes(normalized) ||
        (item.description || '').toLowerCase().includes(normalized)
      const matchesStatus =
        !catalogActiveFilter ||
        (catalogActiveFilter === 'active' ? item.is_active : !item.is_active)
      return matchesSearch && matchesStatus
    })
  }, [assignments, catalogSearch, catalogActiveFilter])

  const catalogPageCount = Math.max(
    1,
    Math.ceil(filteredCatalog.length / PAGE_SIZE),
  )
  const currentCatalogPage = Math.min(catalogPage, catalogPageCount)
  const paginatedCatalog = filteredCatalog.slice(
    (currentCatalogPage - 1) * PAGE_SIZE,
    currentCatalogPage * PAGE_SIZE,
  )

  const filteredAllocations = useMemo(() => {
    return allocations.filter((item) => {
      const matchesEmp =
        !allocEmployeeFilter || item.employee_id === allocEmployeeFilter
      const matchesAssign =
        !allocAssignmentFilter || item.assignment_id === allocAssignmentFilter
      const matchesStatus =
        !allocStatusFilter || item.status === allocStatusFilter
      return matchesEmp && matchesAssign && matchesStatus
    })
  }, [
    allocations,
    allocEmployeeFilter,
    allocAssignmentFilter,
    allocStatusFilter,
  ])

  const allocPageCount = Math.max(
    1,
    Math.ceil(filteredAllocations.length / PAGE_SIZE),
  )
  const currentAllocPage = Math.min(allocPage, allocPageCount)
  const paginatedAllocations = filteredAllocations.slice(
    (currentAllocPage - 1) * PAGE_SIZE,
    currentAllocPage * PAGE_SIZE,
  )

  const filteredResults = useMemo(() => {
    return results.filter((item) => {
      const matchesEmp =
        !resEmployeeFilter || item.employee_id === resEmployeeFilter
      const matchesAssign =
        !resAssignmentFilter || item.assignment_id === resAssignmentFilter
      const matchesStatus = !resStatusFilter || item.status === resStatusFilter
      return matchesEmp && matchesAssign && matchesStatus
    })
  }, [results, resEmployeeFilter, resAssignmentFilter, resStatusFilter])

  const resPageCount = Math.max(
    1,
    Math.ceil(filteredResults.length / PAGE_SIZE),
  )
  const currentResPage = Math.min(resPage, resPageCount)
  const paginatedResults = filteredResults.slice(
    (currentResPage - 1) * PAGE_SIZE,
    currentResPage * PAGE_SIZE,
  )

  const refreshCatalog = () => {
    setCatalogLoading(true)
    setCatalogError(null)
    setCatalogReload((count) => count + 1)
  }

  const refreshAllocations = () => {
    if (!isAdmin) return
    setAllocationsLoading(true)
    setAllocationsError(null)
    setAllocationsReload((count) => count + 1)
  }

  const refreshResults = () => {
    setResultsLoading(true)
    setResultsError(null)
    setResultsReload((count) => count + 1)
  }

  const handleSaveAssignment = async (data) => {
    setIsSaving(true)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingAssignment) {
        await updateAssignment(editingAssignment.assignment_id, data)
        setSuccessMessage('Assessment updated.')
      } else {
        await createAssignment(data)
        setSuccessMessage('Assessment created.')
      }
      setFormOpen(false)
      setEditingAssignment(null)
      refreshCatalog()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleActivate = async (item) => {
    setActivatingId(item.assignment_id)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await activateAssignment(item.assignment_id)
      setSuccessMessage(`Assessment "${item.title}" activated.`)
      refreshCatalog()
    } catch (error) {
      setOperationError(getErrorMessage(error))
    } finally {
      setActivatingId(null)
    }
  }

  const handleDeactivate = async () => {
    if (!assignmentToDeactivate) return
    setIsDeactivating(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await deactivateAssignment(assignmentToDeactivate.assignment_id)
      setSuccessMessage(
        `Assessment "${assignmentToDeactivate.title}" deactivated.`,
      )
      setAssignmentToDeactivate(null)
      refreshCatalog()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setAssignmentToDeactivate(null)
    } finally {
      setIsDeactivating(false)
    }
  }

  const handleAllocate = async (payload) => {
    setIsAllocating(true)
    setAllocateError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await allocateAssignment(payload)
      setSuccessMessage('Assessment assigned to employee.')
      setAllocateOpen(false)
      refreshAllocations()
      refreshResults()
    } catch (error) {
      setAllocateError(getErrorMessage(error))
    } finally {
      setIsAllocating(false)
    }
  }

  const openAllocationDetail = async (item) => {
    setDetailAllocation(item)
    setDetailError(null)
    setDetailLoading(true)

    try {
      const detail = await getAssignmentAllocationDetail(
        item.employee_assignment_id,
      )
      setDetailAllocation(detail)
    } catch (error) {
      setDetailError(getErrorMessage(error))
    } finally {
      setDetailLoading(false)
    }
  }

  const renderEmployeeCell = (row) => {
    if (row.employee_name) {
      return (
        <div>
          <strong>{row.employee_name}</strong>
          {row.employee_email && (
            <span className="management-page__subtext">
              {row.employee_email}
            </span>
          )}
        </div>
      )
    }
    const emp = employeeById.get(row.employee_id)
    return emp ? (
      <div>
        <strong>{emp.name}</strong>
        <span className="management-page__subtext">{emp.email}</span>
      </div>
    ) : (
      <span className="management-page__mono">{row.employee_id}</span>
    )
  }

  const renderAssessmentCell = (row) => {
    if (row.assignment_title) {
      return row.assignment_title
    }
    const item = assignmentById.get(row.assignment_id)
    return item ? (
      item.title
    ) : (
      <span className="management-page__mono">{row.assignment_id}</span>
    )
  }

  const catalogColumns = [
    {
      key: 'title',
      header: 'Assessment',
      render: (item) => (
        <div>
          <strong>{item.title}</strong>
          {item.description && (
            <span className="management-page__subtext">{item.description}</span>
          )}
        </div>
      ),
    },
    {
      key: 'pass_percentage',
      header: 'Pass %',
      render: (item) => `${item.pass_percentage}%`,
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (item) => (
        <StatusBadge
          status={item.is_active ? 'active' : 'inactive'}
          label={item.is_active ? 'Active' : 'Inactive'}
        />
      ),
    },
    {
      key: 'updated_at',
      header: 'Updated',
      render: (item) => formatDateTime(item.updated_at),
    },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (item) => (
              <div className="management-page__actions">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setQuestionsAssignment(item)}
                >
                  Questions
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditingAssignment(item)
                    setFormError(null)
                    setOperationError(null)
                    setSuccessMessage(null)
                    setFormOpen(true)
                  }}
                >
                  Edit
                </Button>
                {item.is_active ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setOperationError(null)
                      setSuccessMessage(null)
                      setAssignmentToDeactivate(item)
                    }}
                  >
                    Deactivate
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={activatingId === item.assignment_id}
                    onClick={() => handleActivate(item)}
                  >
                    Activate
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ]

  const allocationColumns = [
    { key: 'employee_id', header: 'Employee', render: renderEmployeeCell },
    {
      key: 'assignment_id',
      header: 'Assessment',
      render: renderAssessmentCell,
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: 'score',
      header: 'Score',
      render: (item) =>
        item.score !== null && item.score !== undefined
          ? `${Number(item.score)}%`
          : '—',
    },
    {
      key: 'result',
      header: 'Result',
      render: (item) =>
        item.result ? <StatusBadge status={item.result} /> : '—',
    },
    {
      key: 'assigned_at',
      header: 'Assigned at',
      render: (item) => formatDateTime(item.assigned_at),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => openAllocationDetail(item)}
        >
          Details
        </Button>
      ),
    },
  ]

  const summaryColumns = [
    { key: 'title', header: 'Assessment' },
    { key: 'total_count', header: 'Total' },
    { key: 'assigned_count', header: 'Assigned' },
    { key: 'submitted_count', header: 'Submitted' },
    { key: 'passed_count', header: 'Passed' },
    { key: 'failed_count', header: 'Failed' },
  ]

  const resultColumns = [
    { key: 'employee_id', header: 'Employee', render: renderEmployeeCell },
    {
      key: 'assignment_id',
      header: 'Assessment',
      render: renderAssessmentCell,
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: 'score',
      header: 'Score',
      render: (item) =>
        item.score !== null && item.score !== undefined
          ? `${Number(item.score)}%`
          : '—',
    },
    {
      key: 'result',
      header: 'Result',
      render: (item) =>
        item.result ? <StatusBadge status={item.result} /> : '—',
    },
    {
      key: 'submitted_at',
      header: 'Submitted at',
      render: (item) => formatDateTime(item.submitted_at),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Assessments & Training Assignments"
        description="Manage assessments, questions, employee allocations, and results."
        actions={
          isAdmin ? (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setAllocateError(null)
                  setOperationError(null)
                  setSuccessMessage(null)
                  setAllocateOpen(true)
                }}
                disabled={
                  activeEmployees.length === 0 || activeAssignments.length === 0
                }
              >
                Assign assessment
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setEditingAssignment(null)
                  setFormError(null)
                  setOperationError(null)
                  setSuccessMessage(null)
                  setFormOpen(true)
                }}
              >
                Create assessment
              </Button>
            </>
          ) : null
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {operationError && <ErrorMessage message={operationError} />}

      <div className="management-page__tabs" role="tablist" aria-label="Assessment sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'catalog'}
          className={`management-page__tab${activeTab === 'catalog' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('catalog')}
        >
          Assessments
        </button>
        {isAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'allocations'}
            className={`management-page__tab${activeTab === 'allocations' ? ' management-page__tab--active' : ''}`}
            onClick={() => setActiveTab('allocations')}
          >
            Training Assignments
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'results'}
          className={`management-page__tab${activeTab === 'results' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('results')}
        >
          Results &amp; Summaries
        </button>
      </div>

      {activeTab === 'catalog' && (
        <section className="card management-page__card">
          {catalogError && (
            <ErrorMessage
              message={catalogError}
              onRetry={catalogLoading ? null : refreshCatalog}
            />
          )}

          <div className="management-page__toolbar">
            <div className="management-page__filters">
              <SearchBar
                value={catalogSearch}
                onChange={(value) => {
                  setCatalogSearch(value)
                  setCatalogPage(1)
                }}
                placeholder="Search assessments by title or description"
                label="Search assessments"
              />
              {isAdmin && (
                <FilterDropdown
                  label="Status"
                  value={catalogActiveFilter}
                  options={ACTIVE_OPTIONS}
                  onChange={(value) => {
                    setCatalogActiveFilter(value)
                    setCatalogPage(1)
                  }}
                />
              )}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refreshCatalog}
              loading={catalogLoading}
            >
              Refresh
            </Button>
          </div>

          {!catalogError && (
            <>
              <DataTable
                columns={catalogColumns}
                data={paginatedCatalog}
                rowKey="assignment_id"
                loading={catalogLoading}
                emptyTitle={
                  assignments.length === 0
                    ? 'No assessments yet'
                    : 'No matching assessments'
                }
                emptyDescription={
                  assignments.length === 0
                    ? 'Create an assessment and add questions to start evaluating skills.'
                    : 'Try changing your search or status filter.'
                }
              />

              {!catalogLoading && filteredCatalog.length > 0 && (
                <div className="management-page__pagination">
                  <p>
                    Showing {(currentCatalogPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(
                      currentCatalogPage * PAGE_SIZE,
                      filteredCatalog.length,
                    )}{' '}
                    of {filteredCatalog.length} assessments
                  </p>
                  {catalogPageCount > 1 && (
                    <div className="management-page__pagination-controls">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={currentCatalogPage === 1}
                        onClick={() => setCatalogPage(currentCatalogPage - 1)}
                      >
                        Previous
                      </Button>
                      <span>
                        Page {currentCatalogPage} of {catalogPageCount}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={currentCatalogPage === catalogPageCount}
                        onClick={() => setCatalogPage(currentCatalogPage + 1)}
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
      )}

      {activeTab === 'allocations' && isAdmin && (
        <section className="card management-page__card">
          {allocationsError && (
            <ErrorMessage
              message={allocationsError}
              onRetry={allocationsLoading ? null : refreshAllocations}
            />
          )}

          <div className="management-page__toolbar">
            <div className="management-page__filters">
              <FilterDropdown
                label="Employee"
                value={allocEmployeeFilter}
                options={employees.map((emp) => ({
                  value: emp.employee_id,
                  label: emp.name,
                }))}
                onChange={(value) => {
                  setAllocEmployeeFilter(value)
                  setAllocPage(1)
                }}
              />
              <FilterDropdown
                label="Assessment"
                value={allocAssignmentFilter}
                options={assignments.map((item) => ({
                  value: item.assignment_id,
                  label: item.title,
                }))}
                onChange={(value) => {
                  setAllocAssignmentFilter(value)
                  setAllocPage(1)
                }}
              />
              <FilterDropdown
                label="Status"
                value={allocStatusFilter}
                options={SUBMISSION_STATUS_OPTIONS}
                onChange={(value) => {
                  setAllocStatusFilter(value)
                  setAllocPage(1)
                }}
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refreshAllocations}
              loading={allocationsLoading}
            >
              Refresh
            </Button>
          </div>

          {!allocationsError && (
            <>
              <DataTable
                columns={allocationColumns}
                data={paginatedAllocations}
                rowKey="employee_assignment_id"
                loading={allocationsLoading}
                emptyTitle={
                  allocations.length === 0
                    ? 'No training assignments yet'
                    : 'No matching training assignments'
                }
                emptyDescription={
                  allocations.length === 0
                    ? 'Assign an active assessment to an employee to begin.'
                    : 'Try changing your filters.'
                }
              />

              {!allocationsLoading && filteredAllocations.length > 0 && (
                <div className="management-page__pagination">
                  <p>
                    Showing {(currentAllocPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(
                      currentAllocPage * PAGE_SIZE,
                      filteredAllocations.length,
                    )}{' '}
                    of {filteredAllocations.length} assignments
                  </p>
                  {allocPageCount > 1 && (
                    <div className="management-page__pagination-controls">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={currentAllocPage === 1}
                        onClick={() => setAllocPage(currentAllocPage - 1)}
                      >
                        Previous
                      </Button>
                      <span>
                        Page {currentAllocPage} of {allocPageCount}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={currentAllocPage === allocPageCount}
                        onClick={() => setAllocPage(currentAllocPage + 1)}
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
      )}

      {activeTab === 'results' && (
        <>
          <section className="card management-page__card">
            <div className="management-page__section-header">
              <div>
                <h2 className="management-page__section-title">
                  Assessment summary
                </h2>
                <p className="management-page__section-description">
                  Aggregate assignment and pass/fail counts.
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={refreshResults}
                loading={resultsLoading}
              >
                Refresh
              </Button>
            </div>

            {resultsError && (
              <ErrorMessage
                message={resultsError}
                onRetry={resultsLoading ? null : refreshResults}
              />
            )}

            <DataTable
              columns={summaryColumns}
              data={summaries}
              rowKey="assignment_id"
              loading={resultsLoading}
              emptyTitle="No summary data yet"
              emptyDescription="Summaries will appear once assessments exist."
            />
          </section>

          <section className="card management-page__card">
            <div className="management-page__section-header">
              <div>
                <h2 className="management-page__section-title">
                  Employee results
                </h2>
                <p className="management-page__section-description">
                  Individual submission statuses, scores, and outcomes.
                </p>
              </div>
            </div>

            <div className="management-page__toolbar">
              <div className="management-page__filters">
                <FilterDropdown
                  label="Employee"
                  value={resEmployeeFilter}
                  options={employees.map((emp) => ({
                    value: emp.employee_id,
                    label: emp.name,
                  }))}
                  onChange={(value) => {
                    setResEmployeeFilter(value)
                    setResPage(1)
                  }}
                />
                <FilterDropdown
                  label="Assessment"
                  value={resAssignmentFilter}
                  options={assignments.map((item) => ({
                    value: item.assignment_id,
                    label: item.title,
                  }))}
                  onChange={(value) => {
                    setResAssignmentFilter(value)
                    setResPage(1)
                  }}
                />
                <FilterDropdown
                  label="Status"
                  value={resStatusFilter}
                  options={SUBMISSION_STATUS_OPTIONS}
                  onChange={(value) => {
                    setResStatusFilter(value)
                    setResPage(1)
                  }}
                />
              </div>
            </div>

            <DataTable
              columns={resultColumns}
              data={paginatedResults}
              rowKey="employee_assignment_id"
              loading={resultsLoading}
              emptyTitle={
                results.length === 0
                  ? 'No assessment results yet'
                  : 'No matching assessment results'
              }
              emptyDescription={
                results.length === 0
                  ? 'Results appear once assessments are assigned to employees.'
                  : 'Try changing your filters.'
              }
            />

            {!resultsLoading && filteredResults.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentResPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(
                    currentResPage * PAGE_SIZE,
                    filteredResults.length,
                  )}{' '}
                  of {filteredResults.length} records
                </p>
                {resPageCount > 1 && (
                  <div className="management-page__pagination-controls">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentResPage === 1}
                      onClick={() => setResPage(currentResPage - 1)}
                    >
                      Previous
                    </Button>
                    <span>
                      Page {currentResPage} of {resPageCount}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentResPage === resPageCount}
                      onClick={() => setResPage(currentResPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {formOpen && (
        <Modal
          isOpen={formOpen}
          onClose={() => {
            if (!isSaving) {
              setFormOpen(false)
              setEditingAssignment(null)
            }
          }}
          title={editingAssignment ? 'Edit assessment' : 'Create assessment'}
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={isSaving}
            >
              Cancel
            </Button>
          }
        >
          <AssignmentForm
            key={editingAssignment?.assignment_id || 'new-assessment'}
            assignment={editingAssignment}
            onSubmit={handleSaveAssignment}
            submitting={isSaving}
            error={formError}
          />
        </Modal>
      )}

      {questionsAssignment && (
        <AssessmentQuestionsModal
          key={questionsAssignment.assignment_id}
          assignment={questionsAssignment}
          isOpen={Boolean(questionsAssignment)}
          onClose={() => setQuestionsAssignment(null)}
        />
      )}

      {allocateOpen && (
        <Modal
          isOpen={allocateOpen}
          onClose={() => {
            if (!isAllocating) setAllocateOpen(false)
          }}
          title="Assign assessment to employee"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAllocateOpen(false)}
              disabled={isAllocating}
            >
              Cancel
            </Button>
          }
        >
          <AllocateAssignmentForm
            employees={activeEmployees}
            assignments={activeAssignments}
            onSubmit={handleAllocate}
            submitting={isAllocating}
            error={allocateError}
          />
        </Modal>
      )}

      {detailAllocation && (
        <Modal
          isOpen={Boolean(detailAllocation)}
          onClose={() => setDetailAllocation(null)}
          title="Training assignment details"
          maxWidth="40rem"
        >
          <div className="management-page">
            {detailError && <ErrorMessage message={detailError} />}
            <dl className="management-page__detail-grid">
              <div>
                <dt>Employee</dt>
                <dd>{renderEmployeeCell(detailAllocation)}</dd>
              </div>
              <div>
                <dt>Assessment</dt>
                <dd>
                  {detailAllocation.assignment?.title ||
                    renderAssessmentCell(detailAllocation)}
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={detailAllocation.status} />
                </dd>
              </div>
              <div>
                <dt>Score / Result</dt>
                <dd>
                  {detailAllocation.score !== null &&
                  detailAllocation.score !== undefined
                    ? `${Number(detailAllocation.score)}%`
                    : '—'}{' '}
                  {detailAllocation.result && (
                    <StatusBadge status={detailAllocation.result} />
                  )}
                </dd>
              </div>
              <div>
                <dt>Assigned at</dt>
                <dd>{formatDateTime(detailAllocation.assigned_at)}</dd>
              </div>
              <div>
                <dt>Submitted at</dt>
                <dd>{formatDateTime(detailAllocation.submitted_at)}</dd>
              </div>
              {detailLoading && (
                <div>
                  <dt>Loading details</dt>
                  <dd>Fetching assessment metadata...</dd>
                </div>
              )}
              {detailAllocation.assignment?.pass_percentage !== undefined && (
                <div>
                  <dt>Pass percentage</dt>
                  <dd>{detailAllocation.assignment.pass_percentage}%</dd>
                </div>
              )}
            </dl>
          </div>
        </Modal>
      )}

      {assignmentToDeactivate && (
        <ConfirmDialog
          isOpen={Boolean(assignmentToDeactivate)}
          onClose={() => {
            if (!isDeactivating) setAssignmentToDeactivate(null)
          }}
          onConfirm={handleDeactivate}
          title="Deactivate assessment?"
          message={`Deactivate "${assignmentToDeactivate.title}"? Inactive assessments cannot be allocated to employees.`}
          confirmLabel="Deactivate"
          loading={isDeactivating}
        />
      )}
    </div>
  )
}

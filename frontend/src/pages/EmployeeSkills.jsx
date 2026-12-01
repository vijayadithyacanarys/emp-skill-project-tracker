import { useEffect, useMemo, useState } from 'react'
import {
  assignSkillToEmployee,
  getEmployeeSkills,
  removeEmployeeSkill,
  updateEmployeeSkill,
} from '../api/employeeSkillApi'
import { getEmployees } from '../api/employeeApi'
import { getSkills } from '../api/skillApi'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { DataTable } from '../components/common/DataTable'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { Input } from '../components/common/Input'
import { Modal } from '../components/common/Modal'
import { PageHeader } from '../components/common/PageHeader'
import { FilterDropdown } from '../components/common/FilterDropdown'
import { StatusBadge } from '../components/common/StatusBadge'
import './ManagementPages.css'

function getErrorMessage(error) {
  return (
    error?.userMessage ||
    (error instanceof Error ? error.message : 'An unexpected error occurred.')
  )
}

function EmployeeSkillForm({
  assignment,
  availableSkills,
  onSubmit,
  submitting,
  error,
}) {
  const [skillId, setSkillId] = useState(
    assignment ? String(assignment.skill_id) : '',
  )
  const [proficiency, setProficiency] = useState(
    String(assignment?.proficiency_level ?? 1),
  )
  const [years, setYears] = useState(
    String(assignment?.years_of_experience ?? 0),
  )
  const [verified, setVerified] = useState(assignment?.verified ?? false)
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const level = Number(proficiency)
    const experience = Number(years)
    if ((!assignment && !skillId) || !Number.isInteger(level) || level < 1 || level > 5) {
      setValidationError('Select a skill and enter a proficiency from 1 to 5.')
      return
    }
    if (!Number.isFinite(experience) || experience < 0) {
      setValidationError('Years of experience must be zero or greater.')
      return
    }
    setValidationError('')
    onSubmit({
      ...(assignment ? {} : { skill_id: Number(skillId) }),
      proficiency_level: level,
      years_of_experience: experience,
      verified,
    })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      {!assignment && (
        <div className="field-group">
          <label className="field-label" htmlFor="employee-skill-id">
            Skill
          </label>
          <select
            id="employee-skill-id"
            className="field-input management-page__select"
            value={skillId}
            onChange={(event) => setSkillId(event.target.value)}
            required
          >
            <option value="">Select a skill</option>
            {availableSkills.map((skill) => (
              <option key={skill.skill_id} value={skill.skill_id}>
                {skill.skill_name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="management-page__form-grid">
        <Input
          label="Proficiency (1-5)"
          name="proficiency_level"
          type="number"
          value={proficiency}
          onChange={(event) => setProficiency(event.target.value)}
          min="1"
          max="5"
          error={validationError}
          required
        />
        <Input
          label="Years of experience"
          name="years_of_experience"
          type="number"
          value={years}
          onChange={(event) => setYears(event.target.value)}
          min="0"
          step="any"
          required
        />
      </div>
      <label className="management-page__checkbox">
        <input
          type="checkbox"
          checked={verified}
          onChange={(event) => setVerified(event.target.checked)}
        />
        Verified
      </label>
      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}
      <Button type="submit" loading={submitting} fullWidth>
        {assignment ? 'Save changes' : 'Assign skill'}
      </Button>
    </form>
  )
}

export function EmployeeSkills() {
  const [employees, setEmployees] = useState([])
  const [skills, setSkills] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [employeeId, setEmployeeId] = useState('')
  const [employeeSkills, setEmployeeSkills] = useState([])
  const [assignmentsLoading, setAssignmentsLoading] = useState(false)
  const [assignmentsError, setAssignmentsError] = useState(null)
  const [assignmentReloadCount, setAssignmentReloadCount] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editingAssignment, setEditingAssignment] = useState(null)
  const [formError, setFormError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [skillToRemove, setSkillToRemove] = useState(null)
  const [isRemoving, setIsRemoving] = useState(false)
  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true
    Promise.all([getEmployees(), getSkills()])
      .then(([employeeList, skillList]) => {
        if (isCurrent) {
          setEmployees(employeeList)
          setSkills(skillList)
          setListError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) setListError(getErrorMessage(error))
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  useEffect(() => {
    if (!employeeId) return undefined
    let isCurrent = true
    getEmployeeSkills(employeeId)
      .then((result) => {
        if (isCurrent) {
          setEmployeeSkills(result)
          setAssignmentsError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) setAssignmentsError(getErrorMessage(error))
      })
      .finally(() => {
        if (isCurrent) setAssignmentsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [employeeId, assignmentReloadCount])

  const availableSkills = useMemo(() => {
    const assignedIds = new Set(employeeSkills.map((item) => item.skill_id))
    return skills.filter((skill) => !assignedIds.has(skill.skill_id))
  }, [employeeSkills, skills])

  const refreshPage = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((count) => count + 1)
  }

  const refreshAssignments = () => {
    setAssignmentsLoading(true)
    setAssignmentsError(null)
    setAssignmentReloadCount((count) => count + 1)
  }

  const selectEmployee = (nextEmployeeId) => {
    setEmployeeId(nextEmployeeId)
    setEmployeeSkills([])
    setAssignmentsError(null)
    setSuccessMessage(null)
    setOperationError(null)
    setAssignmentsLoading(Boolean(nextEmployeeId))
  }

  const openForm = (assignment = null) => {
    setEditingAssignment(assignment)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    if (isSaving) return
    setFormOpen(false)
    setEditingAssignment(null)
    setFormError(null)
  }

  const saveAssignment = async (skillData) => {
    setIsSaving(true)
    setFormError(null)
    try {
      if (editingAssignment) {
        await updateEmployeeSkill(
          employeeId,
          editingAssignment.skill_id,
          skillData,
        )
        setSuccessMessage('Employee skill updated.')
      } else {
        await assignSkillToEmployee(employeeId, skillData)
        setSuccessMessage('Skill assigned to employee.')
      }
      setFormOpen(false)
      setEditingAssignment(null)
      refreshAssignments()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const confirmRemove = async () => {
    if (!skillToRemove) return
    setIsRemoving(true)
    setOperationError(null)
    try {
      await removeEmployeeSkill(employeeId, skillToRemove.skill_id)
      setEmployeeSkills((current) =>
        current.filter((item) => item.skill_id !== skillToRemove.skill_id),
      )
      setSuccessMessage(`${skillToRemove.skill_name} removed from employee.`)
      setSkillToRemove(null)
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setSkillToRemove(null)
    } finally {
      setIsRemoving(false)
    }
  }

  const columns = [
    { key: 'skill_name', header: 'Skill' },
    { key: 'proficiency_level', header: 'Proficiency' },
    {
      key: 'years_of_experience',
      header: 'Years',
      render: (item) => item.years_of_experience,
    },
    {
      key: 'verified',
      header: 'Verification',
      render: (item) => (
        <StatusBadge
          status={item.verified ? 'verified' : 'unverified'}
          label={item.verified ? 'Verified' : 'Unverified'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <div className="management-page__actions">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => openForm(item)}
          >
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setSkillToRemove(item)}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Employee Skills"
        description="Review and manage skills assigned to employees."
        actions={
          <Button
            onClick={() => openForm()}
            disabled={!employeeId || availableSkills.length === 0}
          >
            Assign skill
          </Button>
        }
      />
      {listError && <ErrorMessage message={listError} onRetry={refreshPage} />}
      {assignmentsError && (
        <ErrorMessage
          message={assignmentsError}
          onRetry={refreshAssignments}
        />
      )}
      {operationError && <ErrorMessage message={operationError} />}
      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      <section className="card management-page__card">
        <div className="management-page__toolbar">
          <div className="management-page__filters">
            <FilterDropdown
              label="Employee"
              value={employeeId}
              onChange={selectEmployee}
              options={employees.map((employee) => ({
                value: employee.employee_id,
                label: `${employee.name} (${employee.email})`,
              }))}
              includeAll={false}
            />
          </div>
        </div>
        {!employeeId && !isLoading ? (
          <p className="management-page__hint">
            Select an employee to review assigned skills.
          </p>
        ) : null}
        {isLoading ? (
          <DataTable columns={[]} data={[]} loading />
        ) : employeeId ? (
          <DataTable
            columns={columns}
            data={employeeSkills}
            rowKey="skill_id"
            loading={assignmentsLoading}
            emptyTitle="No skills assigned"
            emptyDescription="Assign a skill to this employee to get started."
          />
        ) : null}
      </section>
      <Modal
        isOpen={formOpen}
        onClose={closeForm}
        title={editingAssignment ? 'Edit employee skill' : 'Assign skill'}
      >
        <EmployeeSkillForm
          key={`${employeeId}-${editingAssignment?.skill_id || 'new'}`}
          assignment={editingAssignment}
          availableSkills={availableSkills}
          onSubmit={saveAssignment}
          submitting={isSaving}
          error={formError}
        />
      </Modal>
      <ConfirmDialog
        isOpen={Boolean(skillToRemove)}
        onClose={() => {
          if (!isRemoving) setSkillToRemove(null)
        }}
        onConfirm={confirmRemove}
        title="Remove employee skill?"
        message={`Remove "${skillToRemove?.skill_name || ''}" from this employee?`}
        confirmLabel="Remove skill"
        loading={isRemoving}
      />
    </div>
  )
}

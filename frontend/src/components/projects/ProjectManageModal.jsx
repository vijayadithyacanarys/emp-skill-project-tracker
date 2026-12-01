import { useCallback, useEffect, useMemo, useState } from 'react'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployees } from '../../api/employeeApi'
import {
  addProjectRequiredSkill,
  assignProjectManager,
  getProjectManagers,
  getProjectRequiredSkills,
  removeProjectManager,
  removeProjectRequiredSkill,
  updateProjectRequiredSkill,
} from '../../api/projectApi'
import { getSkills } from '../../api/skillApi'
import { Button } from '../common/Button'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { DataTable } from '../common/DataTable'
import { ErrorMessage } from '../common/ErrorMessage'
import { Input } from '../common/Input'
import { Modal } from '../common/Modal'
import { StatusBadge } from '../common/StatusBadge'

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

function RequiredSkillForm({
  requirement,
  availableSkills,
  onSubmit,
  submitting,
  error,
}) {
  const [skillId, setSkillId] = useState(
    requirement ? String(requirement.skill_id) : '',
  )
  const [minProficiency, setMinProficiency] = useState(
    String(requirement?.minimum_proficiency ?? 3),
  )
  const [isMandatory, setIsMandatory] = useState(
    requirement?.is_mandatory ?? true,
  )
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const level = Number(minProficiency)
    if (
      (!requirement && !skillId) ||
      !Number.isInteger(level) ||
      level < 1 ||
      level > 5
    ) {
      setValidationError(
        'Select a skill and enter a minimum proficiency from 1 to 5.',
      )
      return
    }
    setValidationError('')
    onSubmit({
      ...(requirement ? {} : { skill_id: Number(skillId) }),
      minimum_proficiency: level,
      is_mandatory: isMandatory,
    })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      {!requirement && (
        <div className="field-group">
          <label className="field-label" htmlFor="project-required-skill-id">
            Skill
          </label>
          <select
            id="project-required-skill-id"
            className="field-input management-page__select"
            value={skillId}
            onChange={(event) => {
              setSkillId(event.target.value)
              setValidationError('')
            }}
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
      <Input
        label="Minimum proficiency (1-5)"
        name="minimum_proficiency"
        type="number"
        value={minProficiency}
        onChange={(event) => {
          setMinProficiency(event.target.value)
          setValidationError('')
        }}
        min="1"
        max="5"
        required
      />
      <label className="management-page__checkbox">
        <input
          type="checkbox"
          checked={isMandatory}
          onChange={(event) => setIsMandatory(event.target.checked)}
        />
        Mandatory requirement
      </label>
      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}
      <Button type="submit" loading={submitting} fullWidth>
        {requirement ? 'Save requirement' : 'Add required skill'}
      </Button>
    </form>
  )
}

function AssignManagerForm({
  availableEmployees,
  onSubmit,
  submitting,
  error,
}) {
  const [managerId, setManagerId] = useState('')
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!managerId) {
      setValidationError('Select an employee to assign as project manager.')
      return
    }
    setValidationError('')
    onSubmit(managerId)
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      <div className="field-group">
        <label className="field-label" htmlFor="project-manager-select">
          Employee
        </label>
        <select
          id="project-manager-select"
          className="field-input management-page__select"
          value={managerId}
          onChange={(event) => {
            setManagerId(event.target.value)
            setValidationError('')
          }}
          required
        >
          <option value="">Select an employee</option>
          {availableEmployees.map((emp) => (
            <option key={emp.employee_id} value={emp.employee_id}>
              {emp.name} ({emp.email})
            </option>
          ))}
        </select>
        <p className="field-hint">
          Only employees who hold the Manager role can be assigned.
        </p>
        {validationError && (
          <p className="field-error" role="alert">
            {validationError}
          </p>
        )}
      </div>
      <Button type="submit" loading={submitting} fullWidth>
        Assign manager
      </Button>
    </form>
  )
}

export function ProjectManageModal({ project, isAdmin, isOpen, onClose }) {
  const [requiredSkills, setRequiredSkills] = useState([])
  const [skillsCatalog, setSkillsCatalog] = useState([])
  const [skillsLoading, setSkillsLoading] = useState(true)
  const [skillsError, setSkillsError] = useState(null)

  const [managers, setManagers] = useState([])
  const [employees, setEmployees] = useState([])
  const [managersLoading, setManagersLoading] = useState(isAdmin)
  const [managersError, setManagersError] = useState(null)

  const [skillFormOpen, setSkillFormOpen] = useState(false)
  const [editingRequirement, setEditingRequirement] = useState(null)
  const [skillFormError, setSkillFormError] = useState(null)
  const [isSavingSkill, setIsSavingSkill] = useState(false)
  const [requirementToRemove, setRequirementToRemove] = useState(null)
  const [isRemovingSkill, setIsRemovingSkill] = useState(false)

  const [managerFormOpen, setManagerFormOpen] = useState(false)
  const [managerFormError, setManagerFormError] = useState(null)
  const [isSavingManager, setIsSavingManager] = useState(false)
  const [managerToRemove, setManagerToRemove] = useState(null)
  const [isRemovingManager, setIsRemovingManager] = useState(false)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const [skillsReloadCount, setSkillsReloadCount] = useState(0)
  const [managersReloadCount, setManagersReloadCount] = useState(0)

  const projectId = project?.project_id

  useEffect(() => {
    if (!isOpen || !projectId) return undefined
    let isCurrent = true
    Promise.all([getProjectRequiredSkills(projectId), getSkills()])
      .then(([reqs, catalog]) => {
        if (isCurrent) {
          setRequiredSkills(reqs)
          setSkillsCatalog(catalog)
          setSkillsError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setSkillsError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setSkillsLoading(false)
        }
      })
    return () => {
      isCurrent = false
    }
  }, [isOpen, projectId, skillsReloadCount])

  useEffect(() => {
    if (!isOpen || !projectId || !isAdmin) return undefined
    let isCurrent = true
    Promise.all([getProjectManagers(projectId), getEmployees()])
      .then(([mgrs, emps]) => {
        if (isCurrent) {
          setManagers(mgrs)
          setEmployees(emps)
          setManagersError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setManagersError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setManagersLoading(false)
        }
      })
    return () => {
      isCurrent = false
    }
  }, [isOpen, projectId, isAdmin, managersReloadCount])

  const loadRequiredSkills = useCallback(() => {
    setSkillsLoading(true)
    setSkillsError(null)
    setSkillsReloadCount((count) => count + 1)
  }, [])

  const loadManagers = useCallback(() => {
    if (!isAdmin) return
    setManagersLoading(true)
    setManagersError(null)
    setManagersReloadCount((count) => count + 1)
  }, [isAdmin])

  const skillNameById = useMemo(
    () =>
      new Map(skillsCatalog.map((skill) => [skill.skill_id, skill.skill_name])),
    [skillsCatalog],
  )

  const availableSkills = useMemo(() => {
    const existingIds = new Set(requiredSkills.map((item) => item.skill_id))
    return skillsCatalog.filter((skill) => !existingIds.has(skill.skill_id))
  }, [requiredSkills, skillsCatalog])

  const availableEmployees = useMemo(() => {
    const assignedIds = new Set(managers.map((mgr) => mgr.employee_id))
    return employees.filter(
      (emp) => emp.status === 'active' && !assignedIds.has(emp.employee_id),
    )
  }, [employees, managers])

  const handleSaveRequirement = async (data) => {
    setIsSavingSkill(true)
    setSkillFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingRequirement) {
        await updateProjectRequiredSkill(
          projectId,
          editingRequirement.skill_id,
          data,
        )
        setSuccessMessage('Required skill updated.')
      } else {
        await addProjectRequiredSkill(projectId, data)
        setSuccessMessage('Required skill added.')
      }
      setSkillFormOpen(false)
      setEditingRequirement(null)
      await loadRequiredSkills()
    } catch (error) {
      setSkillFormError(getErrorMessage(error))
    } finally {
      setIsSavingSkill(false)
    }
  }

  const handleRemoveRequirement = async () => {
    if (!requirementToRemove) return
    setIsRemovingSkill(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await removeProjectRequiredSkill(projectId, requirementToRemove.skill_id)
      setSuccessMessage('Required skill removed.')
      setRequirementToRemove(null)
      await loadRequiredSkills()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setRequirementToRemove(null)
    } finally {
      setIsRemovingSkill(false)
    }
  }

  const handleAssignManager = async (managerId) => {
    setIsSavingManager(true)
    setManagerFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      const assigned = await assignProjectManager(projectId, managerId)
      setSuccessMessage(`${assigned.name} assigned as project manager.`)
      setManagerFormOpen(false)
      await loadManagers()
    } catch (error) {
      setManagerFormError(getErrorMessage(error))
    } finally {
      setIsSavingManager(false)
    }
  }

  const handleRemoveManager = async () => {
    if (!managerToRemove) return
    setIsRemovingManager(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await removeProjectManager(projectId, managerToRemove.employee_id)
      setSuccessMessage(
        `${managerToRemove.name} removed from project managers.`,
      )
      setManagerToRemove(null)
      await loadManagers()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setManagerToRemove(null)
    } finally {
      setIsRemovingManager(false)
    }
  }

  const skillColumns = [
    {
      key: 'skill_id',
      header: 'Skill',
      render: (item) =>
        skillNameById.get(item.skill_id) || `Skill #${item.skill_id}`,
    },
    {
      key: 'minimum_proficiency',
      header: 'Min proficiency',
      render: (item) => `${item.minimum_proficiency} / 5`,
    },
    {
      key: 'is_mandatory',
      header: 'Requirement',
      render: (item) => (
        <StatusBadge
          status={item.is_mandatory ? 'assigned' : 'neutral'}
          label={item.is_mandatory ? 'Mandatory' : 'Optional'}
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
            size="sm"
            variant="secondary"
            onClick={() => {
              setEditingRequirement(item)
              setSkillFormError(null)
              setSkillFormOpen(true)
            }}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => setRequirementToRemove(item)}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ]

  const managerColumns = [
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (mgr) => (
        <div className="management-page__actions">
          <Button
            size="sm"
            variant="danger"
            onClick={() => setManagerToRemove(mgr)}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={project ? `Manage: ${project.project_name}` : 'Project details'}
        maxWidth="52rem"
      >
        <div className="management-page">
          {successMessage && (
            <p className="alert alert--success" role="status">
              {successMessage}
            </p>
          )}
          {operationError && <ErrorMessage message={operationError} />}

          {project && (
            <dl className="management-page__detail-grid">
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={project.status} />
                </dd>
              </div>
              <div>
                <dt>Project ID</dt>
                <dd className="management-page__mono">{project.project_id}</dd>
              </div>
              <div>
                <dt>Start date</dt>
                <dd>{project.start_date || '—'}</dd>
              </div>
              <div>
                <dt>End date</dt>
                <dd>{project.end_date || '—'}</dd>
              </div>
              {project.description && (
                <div>
                  <dt>Description</dt>
                  <dd>{project.description}</dd>
                </div>
              )}
            </dl>
          )}

          <section className="card management-page__card">
            <div className="management-page__section-header">
              <div>
                <h3 className="management-page__section-title">
                  Required skills
                </h3>
                <p className="management-page__section-description">
                  Skills and minimum proficiency levels required for this project.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setEditingRequirement(null)
                  setSkillFormError(null)
                  setSkillFormOpen(true)
                }}
                disabled={skillsLoading || availableSkills.length === 0}
              >
                Add required skill
              </Button>
            </div>

            {skillsError ? (
              <ErrorMessage message={skillsError} onRetry={loadRequiredSkills} />
            ) : (
              <DataTable
                columns={skillColumns}
                data={requiredSkills}
                rowKey="skill_id"
                loading={skillsLoading}
                emptyTitle="No required skills"
                emptyDescription="Add required skills to define staffing criteria for this project."
              />
            )}
          </section>

          <section className="card management-page__card">
            <div className="management-page__section-header">
              <div>
                <h3 className="management-page__section-title">
                  Project managers
                </h3>
                <p className="management-page__section-description">
                  Managers responsible for overseeing this project.
                </p>
              </div>
              {isAdmin && (
                <Button
                  size="sm"
                  onClick={() => {
                    setManagerFormError(null)
                    setManagerFormOpen(true)
                  }}
                  disabled={managersLoading || availableEmployees.length === 0}
                >
                  Assign manager
                </Button>
              )}
            </div>

            {!isAdmin ? (
              <p className="management-page__hint">
                Admin role is required to view or manage project managers.
              </p>
            ) : managersError ? (
              <ErrorMessage message={managersError} onRetry={loadManagers} />
            ) : (
              <DataTable
                columns={managerColumns}
                data={managers}
                rowKey="employee_id"
                loading={managersLoading}
                emptyTitle="No project managers assigned"
                emptyDescription="Assign an employee with the Manager role to manage this project."
              />
            )}
          </section>
        </div>
      </Modal>

      {skillFormOpen && (
        <Modal
          isOpen={skillFormOpen}
          onClose={() => {
            if (!isSavingSkill) {
              setSkillFormOpen(false)
              setEditingRequirement(null)
            }
          }}
          title={
            editingRequirement
              ? 'Edit required skill'
              : 'Add required skill'
          }
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setSkillFormOpen(false)}
              disabled={isSavingSkill}
            >
              Cancel
            </Button>
          }
        >
          <RequiredSkillForm
            key={editingRequirement?.skill_id || 'new-req'}
            requirement={editingRequirement}
            availableSkills={availableSkills}
            onSubmit={handleSaveRequirement}
            submitting={isSavingSkill}
            error={skillFormError}
          />
        </Modal>
      )}

      {managerFormOpen && (
        <Modal
          isOpen={managerFormOpen}
          onClose={() => {
            if (!isSavingManager) {
              setManagerFormOpen(false)
            }
          }}
          title="Assign project manager"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setManagerFormOpen(false)}
              disabled={isSavingManager}
            >
              Cancel
            </Button>
          }
        >
          <AssignManagerForm
            availableEmployees={availableEmployees}
            onSubmit={handleAssignManager}
            submitting={isSavingManager}
            error={managerFormError}
          />
        </Modal>
      )}

      {requirementToRemove && (
        <ConfirmDialog
          isOpen={Boolean(requirementToRemove)}
          onClose={() => {
            if (!isRemovingSkill) setRequirementToRemove(null)
          }}
          onConfirm={handleRemoveRequirement}
          title="Remove required skill?"
          message={`Remove "${skillNameById.get(requirementToRemove.skill_id) || `Skill #${requirementToRemove.skill_id}`}" from project requirements?`}
          confirmLabel="Remove skill"
          loading={isRemovingSkill}
        />
      )}

      {managerToRemove && (
        <ConfirmDialog
          isOpen={Boolean(managerToRemove)}
          onClose={() => {
            if (!isRemovingManager) setManagerToRemove(null)
          }}
          onConfirm={handleRemoveManager}
          title="Remove project manager?"
          message={`Remove ${managerToRemove.name} as a manager of ${project?.project_name || 'this project'}?`}
          confirmLabel="Remove manager"
          loading={isRemovingManager}
        />
      )}
    </>
  )
}

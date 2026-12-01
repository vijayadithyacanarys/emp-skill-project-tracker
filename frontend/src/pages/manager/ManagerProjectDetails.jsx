import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getProjectAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployees } from '../../api/employeeApi'
import { getEmployeeSkills } from '../../api/employeeSkillApi'
import {
  addProjectRequiredSkill,
  getProjectById,
  getProjectManagers,
  getProjectRequiredSkills,
  removeProjectRequiredSkill,
  updateProject,
  updateProjectRequiredSkill,
} from '../../api/projectApi'
import { getSkills } from '../../api/skillApi'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { DataTable } from '../../components/common/DataTable'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { Input } from '../../components/common/Input'
import { Loader } from '../../components/common/Loader'
import { Modal } from '../../components/common/Modal'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import { ProjectForm } from '../../components/projects/ProjectForm'
import '../../components/projects/Projects.css'
import { useAuth } from '../../hooks/useAuth'
import {
  formatPercentage,
  getAllocationPercentage,
} from '../../utils/allocationUtils'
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

function RequiredSkillModalForm({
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
          <label className="field-label" htmlFor="mgr-req-skill-id">
            Skill
          </label>
          <select
            id="mgr-req-skill-id"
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

export function ManagerProjectDetails() {
  const { projectId } = useParams()
  return <ManagerProjectDetailsContent key={projectId} projectId={projectId} />
}

function ManagerProjectDetailsContent({ projectId }) {
  const { isAdmin } = useAuth()

  const [activeTab, setActiveTab] = useState('overview')
  const [project, setProject] = useState(null)
  const [projectLoading, setProjectLoading] = useState(true)
  const [projectError, setProjectError] = useState(null)

  const [requiredSkills, setRequiredSkills] = useState([])
  const [skillsCatalog, setSkillsCatalog] = useState([])
  const [reqSkillsLoading, setReqSkillsLoading] = useState(true)
  const [reqSkillsError, setReqSkillsError] = useState(null)

  const [allocations, setAllocations] = useState([])
  const [allocationsLoading, setAllocationsLoading] = useState(true)
  const [allocationsError, setAllocationsError] = useState(null)

  const [employees, setEmployees] = useState([])
  const [managers, setManagers] = useState([])
  const [managersLoading, setManagersLoading] = useState(false)
  const [managersError, setManagersError] = useState(null)

  const [employeeSkillsState, setEmployeeSkillsState] = useState({})
  const fetchedSkillsRef = useRef(new Set())

  const [reloadAllCount, setReloadAllCount] = useState(0)
  const [reqSkillsReloadCount, setReqSkillsReloadCount] = useState(0)

  const [editProjectOpen, setEditProjectOpen] = useState(false)
  const [isSavingProject, setIsSavingProject] = useState(false)
  const [editProjectError, setEditProjectError] = useState(null)

  const [skillFormOpen, setSkillFormOpen] = useState(false)
  const [editingRequirement, setEditingRequirement] = useState(null)
  const [isSavingSkill, setIsSavingSkill] = useState(false)
  const [skillFormError, setSkillFormError] = useState(null)
  const [requirementToRemove, setRequirementToRemove] = useState(null)
  const [isRemovingSkill, setIsRemovingSkill] = useState(false)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    if (!projectId) return undefined
    let isCurrent = true

    Promise.allSettled([
      getProjectById(projectId),
      getProjectAllocations(projectId),
      getEmployees(),
    ]).then(([projRes, allocRes, empRes]) => {
      if (!isCurrent) return

      if (projRes.status === 'fulfilled') {
        setProject(projRes.value)
        setProjectError(null)
      } else {
        setProject(null)
        setProjectError(getErrorMessage(projRes.reason))
      }
      setProjectLoading(false)

      if (allocRes.status === 'fulfilled') {
        setAllocations(allocRes.value)
        setAllocationsError(null)
      } else {
        setAllocations([])
        setAllocationsError(getErrorMessage(allocRes.reason))
      }
      setAllocationsLoading(false)

      if (empRes.status === 'fulfilled') {
        setEmployees(empRes.value)
      } else {
        setEmployees([])
      }
    })

    return () => {
      isCurrent = false
    }
  }, [projectId, reloadAllCount])

  useEffect(() => {
    if (!projectId) return undefined
    let isCurrent = true

    Promise.allSettled([
      getProjectRequiredSkills(projectId),
      getSkills(),
    ]).then(([reqRes, skillsRes]) => {
      if (!isCurrent) return
      const errs = []
      if (reqRes.status === 'fulfilled') {
        setRequiredSkills(reqRes.value)
      } else {
        setRequiredSkills([])
        errs.push(getErrorMessage(reqRes.reason))
      }
      if (skillsRes.status === 'fulfilled') {
        setSkillsCatalog(skillsRes.value)
      } else {
        errs.push(`Skills catalog: ${getErrorMessage(skillsRes.reason)}`)
      }
      setReqSkillsError(errs.length > 0 ? errs.join(' ') : null)
      setReqSkillsLoading(false)
    })

    return () => {
      isCurrent = false
    }
  }, [projectId, reloadAllCount, reqSkillsReloadCount])

  useEffect(() => {
    if (!projectId || !isAdmin) return undefined
    let isCurrent = true
    getProjectManagers(projectId)
      .then((result) => {
        if (isCurrent) {
          setManagers(result)
          setManagersError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setManagers([])
          setManagersError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) setManagersLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [projectId, isAdmin, reloadAllCount])

  const uniqueAllocatedEmployeeIds = useMemo(() => {
    const ids = new Set()
    allocations.forEach((a) => ids.add(a.employee_id))
    return Array.from(ids)
  }, [allocations])

  useEffect(() => {
    const idsToFetch = uniqueAllocatedEmployeeIds.filter(
      (id) => !fetchedSkillsRef.current.has(id),
    )
    if (idsToFetch.length === 0) return undefined
    let isCurrent = true
    idsToFetch.forEach((id) => fetchedSkillsRef.current.add(id))

    Promise.allSettled(idsToFetch.map((id) => getEmployeeSkills(id))).then(
      (results) => {
        if (!isCurrent) return
        setEmployeeSkillsState((prev) => {
          const next = { ...prev }
          results.forEach((result, index) => {
            const empId = idsToFetch[index]
            if (result.status === 'fulfilled') {
              next[empId] = { status: 'loaded', skills: result.value }
            } else {
              next[empId] = {
                status: 'error',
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
  }, [uniqueAllocatedEmployeeIds])

  const skillById = useMemo(
    () => new Map(skillsCatalog.map((s) => [s.skill_id, s])),
    [skillsCatalog],
  )
  const employeeById = useMemo(
    () => new Map(employees.map((e) => [e.employee_id, e])),
    [employees],
  )
  const availableSkills = useMemo(() => {
    const existingIds = new Set(requiredSkills.map((item) => item.skill_id))
    return skillsCatalog.filter((skill) => !existingIds.has(skill.skill_id))
  }, [requiredSkills, skillsCatalog])

  const allocationSummary = useMemo(() => {
    const counts = { active: 0, planned: 0, completed: 0, cancelled: 0 }
    allocations.forEach((a) => {
      if (counts[a.status] !== undefined) counts[a.status] += 1
    })
    return counts
  }, [allocations])

  const refreshAll = useCallback(() => {
    fetchedSkillsRef.current.clear()
    setEmployeeSkillsState({})
    setProjectLoading(true)
    setReqSkillsLoading(true)
    setAllocationsLoading(true)
    if (isAdmin) setManagersLoading(true)
    setProjectError(null)
    setReqSkillsError(null)
    setAllocationsError(null)
    setManagersError(null)
    setReloadAllCount((c) => c + 1)
  }, [isAdmin])

  const refreshRequiredSkills = () => {
    setReqSkillsLoading(true)
    setReqSkillsError(null)
    setReqSkillsReloadCount((c) => c + 1)
  }

  const handleEditProject = async (projectData) => {
    setIsSavingProject(true)
    setEditProjectError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      const updated = await updateProject(projectId, projectData)
      setProject(updated)
      setEditProjectOpen(false)
      setSuccessMessage('Project updated.')
    } catch (error) {
      setEditProjectError(getErrorMessage(error))
    } finally {
      setIsSavingProject(false)
    }
  }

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
      refreshRequiredSkills()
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
      refreshRequiredSkills()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setRequirementToRemove(null)
    } finally {
      setIsRemovingSkill(false)
    }
  }

  const teamColumns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (allocation) => {
        const emp = employeeById.get(allocation.employee_id)
        return emp ? (
          <div>
            <strong>{emp.name}</strong>
            <span className="management-page__subtext">{emp.email}</span>
          </div>
        ) : (
          <span className="management-page__mono">
            {allocation.employee_id}
          </span>
        )
      },
    },
    {
      key: 'skills',
      header: 'Skills',
      render: (allocation) => {
        const entry = employeeSkillsState[allocation.employee_id]
        if (!entry) {
          return (
            <span className="management-page__subtext">Loading skills...</span>
          )
        }
        if (entry.status === 'error') {
          return (
            <span className="management-page__subtext">Skills unavailable</span>
          )
        }
        if (!entry.skills || entry.skills.length === 0) {
          return (
            <span className="management-page__subtext">No skills recorded</span>
          )
        }
        return (
          <ul className="project-details__skill-tags">
            {entry.skills.map((skill) => (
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
      key: 'allocation_percentage',
      header: 'Allocation %',
      render: (a) => formatPercentage(getAllocationPercentage(a)),
    },
    { key: 'start_date', header: 'Start date' },
    { key: 'end_date', header: 'End date' },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge status={a.status} />,
    },
  ]

  const requiredSkillColumns = [
    {
      key: 'skill_id',
      header: 'Skill',
      render: (item) => {
        const skill = skillById.get(item.skill_id)
        return (
          <div>
            <strong>{skill?.skill_name || `Skill #${item.skill_id}`}</strong>
            {skill?.description && (
              <span className="management-page__subtext">
                {skill.description}
              </span>
            )}
          </div>
        )
      },
    },
    {
      key: 'minimum_proficiency',
      header: 'Minimum proficiency',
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
              setOperationError(null)
              setSuccessMessage(null)
              setSkillFormOpen(true)
            }}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              setOperationError(null)
              setSuccessMessage(null)
              setRequirementToRemove(item)
            }}
          >
            Remove
          </Button>
        </div>
      ),
    },
  ]

  if (projectLoading) {
    return (
      <div className="management-page">
        <Link to="/manager/projects" className="project-details__back">
          &larr; Back to My Projects
        </Link>
        <div className="data-table-state">
          <Loader size="md" label="Loading project details" />
          <p className="data-table-state__text">Loading project details...</p>
        </div>
      </div>
    )
  }

  if (projectError || !project) {
    return (
      <div className="management-page">
        <Link to="/manager/projects" className="project-details__back">
          &larr; Back to My Projects
        </Link>
        <ErrorMessage
          message={
            projectError || 'Project not found or outside your manager scope.'
          }
          onRetry={refreshAll}
        />
      </div>
    )
  }

  return (
    <div className="management-page">
      <Link to="/manager/projects" className="project-details__back">
        &larr; Back to My Projects
      </Link>

      <PageHeader
        title={project.project_name}
        description={
          project.description ||
          'Project overview, allocated team, and required skills.'
        }
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={refreshAll}
            >
              Refresh
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setEditProjectError(null)
                setOperationError(null)
                setSuccessMessage(null)
                setEditProjectOpen(true)
              }}
            >
              Edit project
            </Button>
          </>
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {operationError && <ErrorMessage message={operationError} />}

      <section className="project-details__stats" aria-label="Project summary">
        <StatCard
          title="Status"
          value={project.status}
          description="Current project status"
        />
        <StatCard
          title="Team size"
          value={allocationsLoading ? '—' : uniqueAllocatedEmployeeIds.length}
          description="Distinct allocated employees"
        />
        <StatCard
          title="Active allocations"
          value={allocationsLoading ? '—' : allocationSummary.active}
          description={`${allocationSummary.planned} planned · ${allocationSummary.completed} completed`}
        />
        <StatCard
          title="Required skills"
          value={reqSkillsLoading ? '—' : requiredSkills.length}
          description="Skill requirements defined"
        />
      </section>

      <div
        className="management-page__tabs"
        role="tablist"
        aria-label="Manager project sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          className={`management-page__tab${activeTab === 'overview' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'team'}
          className={`management-page__tab${activeTab === 'team' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('team')}
        >
          Team
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'skills'}
          className={`management-page__tab${activeTab === 'skills' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('skills')}
        >
          Required Skills
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'managers'}
          className={`management-page__tab${activeTab === 'managers' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('managers')}
        >
          Managers
        </button>
      </div>

      {activeTab === 'overview' && (
        <div className="management-page">
          <section className="card management-page__card">
            <h2 className="management-page__section-title">
              Project information
            </h2>
            <dl className="management-page__detail-grid">
              <div>
                <dt>Project name</dt>
                <dd>{project.project_name}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={project.status} />
                </dd>
              </div>
              <div>
                <dt>Start date</dt>
                <dd>{project.start_date || '—'}</dd>
              </div>
              <div>
                <dt>End date</dt>
                <dd>{project.end_date || '—'}</dd>
              </div>
              <div>
                <dt>Allocation summary</dt>
                <dd>
                  {allocationSummary.active} active · {allocationSummary.planned}{' '}
                  planned · {allocationSummary.completed} completed ·{' '}
                  {allocationSummary.cancelled} cancelled
                </dd>
              </div>
              <div>
                <dt>Description</dt>
                <dd>{project.description || '—'}</dd>
              </div>
            </dl>
          </section>

          <section className="card management-page__card">
            <div className="management-page__section-header">
              <h2 className="management-page__section-title">
                Required skills
              </h2>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setActiveTab('skills')}
              >
                Manage required skills
              </Button>
            </div>
            {reqSkillsError ? (
              <ErrorMessage
                message={reqSkillsError}
                onRetry={refreshRequiredSkills}
              />
            ) : reqSkillsLoading ? (
              <Loader size="sm" label="Loading required skills" />
            ) : requiredSkills.length === 0 ? (
              <EmptyState
                title="No required skills"
                description="Add required skills in the Required Skills tab."
              />
            ) : (
              <ul className="project-details__skill-tags">
                {requiredSkills.map((req) => {
                  const skill = skillById.get(req.skill_id)
                  return (
                    <li
                      key={req.skill_id}
                      className="project-details__skill-tag"
                    >
                      <strong>
                        {skill?.skill_name || `Skill #${req.skill_id}`}
                      </strong>
                      <span>
                        Min {req.minimum_proficiency}/5 (
                        {req.is_mandatory ? 'Mandatory' : 'Optional'})
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === 'team' && (
        <section className="card management-page__card">
          <div className="management-page__section-header">
            <div>
              <h2 className="management-page__section-title">
                Project team &amp; allocations
              </h2>
              <p className="management-page__section-description">
                Allocated employees visible within your scope.
              </p>
            </div>
            <Link to="/manager/allocations" className="btn btn--secondary btn--sm">
              Manage allocations
            </Link>
          </div>
          {allocationsError ? (
            <ErrorMessage message={allocationsError} onRetry={refreshAll} />
          ) : (
            <DataTable
              columns={teamColumns}
              data={allocations}
              rowKey="allocation_id"
              loading={allocationsLoading}
              emptyTitle="No employees allocated"
              emptyDescription="No allocations are currently assigned to this project."
            />
          )}
        </section>
      )}

      {activeTab === 'skills' && (
        <section className="card management-page__card">
          <div className="management-page__section-header">
            <div>
              <h2 className="management-page__section-title">
                Required skills
              </h2>
              <p className="management-page__section-description">
                Manage required skills and proficiency thresholds.
              </p>
            </div>
            <Button
              type="button"
              onClick={() => {
                setEditingRequirement(null)
                setSkillFormError(null)
                setOperationError(null)
                setSuccessMessage(null)
                setSkillFormOpen(true)
              }}
              disabled={reqSkillsLoading || availableSkills.length === 0}
            >
              Add required skill
            </Button>
          </div>
          {reqSkillsError ? (
            <ErrorMessage
              message={reqSkillsError}
              onRetry={refreshRequiredSkills}
            />
          ) : (
            <DataTable
              columns={requiredSkillColumns}
              data={requiredSkills}
              rowKey="skill_id"
              loading={reqSkillsLoading}
              emptyTitle="No required skills"
              emptyDescription="Add required skills to define project needs."
            />
          )}
        </section>
      )}

      {activeTab === 'managers' && (
        <section className="card management-page__card">
          <h2 className="management-page__section-title">Project managers</h2>
          {!isAdmin ? (
            <EmptyState
              title="Admin authorization required"
              description="The backend restricts viewing and modifying project manager assignments to Admin accounts (role:read / role:assign)."
            />
          ) : managersError ? (
            <ErrorMessage message={managersError} onRetry={refreshAll} />
          ) : (
            <DataTable
              columns={[
                { key: 'name', header: 'Manager' },
                { key: 'email', header: 'Email' },
              ]}
              data={managers}
              rowKey="employee_id"
              loading={managersLoading}
              emptyTitle="No project managers assigned"
              emptyDescription="No project managers were returned."
            />
          )}
        </section>
      )}

      {editProjectOpen && (
        <Modal
          isOpen={editProjectOpen}
          onClose={() => {
            if (!isSavingProject) setEditProjectOpen(false)
          }}
          title="Edit project"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditProjectOpen(false)}
              disabled={isSavingProject}
            >
              Cancel
            </Button>
          }
        >
          <ProjectForm
            key={project.project_id}
            project={project}
            onSubmit={handleEditProject}
            submitting={isSavingProject}
            error={editProjectError}
          />
        </Modal>
      )}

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
            editingRequirement ? 'Edit required skill' : 'Add required skill'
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
          <RequiredSkillModalForm
            key={editingRequirement?.skill_id || 'new-mgr-req'}
            requirement={editingRequirement}
            availableSkills={availableSkills}
            onSubmit={handleSaveRequirement}
            submitting={isSavingSkill}
            error={skillFormError}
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
          message={`Remove "${skillById.get(requirementToRemove.skill_id)?.skill_name || `Skill #${requirementToRemove.skill_id}`}" from project requirements?`}
          confirmLabel="Remove skill"
          loading={isRemovingSkill}
        />
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Button } from '../common/Button'
import { ErrorMessage } from '../common/ErrorMessage'
import { Input } from '../common/Input'
import { Loader } from '../common/Loader'
import { StatusBadge } from '../common/StatusBadge'
import './Projects.css'

const PROJECT_STATUS_OPTIONS = [
  { value: 'planned', label: 'Planned' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

export function ProjectForm({
  project = null,
  createdProject = null,
  isAdmin = false,
  skills = [],
  skillsLoading = false,
  skillsError = null,
  onRetrySkills,
  managerCandidates = [],
  managersLoading = false,
  managersError = null,
  onRetryManagers,
  initialSelectedSkills = [],
  initialSelectedManagerIds = [],
  onSubmit,
  submitting,
  error,
}) {
  const isEditing = Boolean(project)
  const isRetryAfterPartial = Boolean(!project && createdProject)

  const [projectName, setProjectName] = useState(
    project?.project_name || createdProject?.project_name || '',
  )
  const [description, setDescription] = useState(
    project?.description || createdProject?.description || '',
  )
  const [startDate, setStartDate] = useState(
    project?.start_date || createdProject?.start_date || '',
  )
  const [endDate, setEndDate] = useState(
    project?.end_date || createdProject?.end_date || '',
  )
  const [status, setStatus] = useState(
    project?.status || createdProject?.status || 'planned',
  )

  const [selectedSkills, setSelectedSkills] = useState(initialSelectedSkills)
  const [draftSkillId, setDraftSkillId] = useState('')
  const [draftProficiency, setDraftProficiency] = useState('3')
  const [draftMandatory, setDraftMandatory] = useState('mandatory')

  const [selectedManagerIds, setSelectedManagerIds] = useState(
    initialSelectedManagerIds,
  )
  const [validationError, setValidationError] = useState('')

  const skillById = useMemo(
    () => new Map(skills.map((skill) => [skill.skill_id, skill])),
    [skills],
  )

  const availableSkills = useMemo(() => {
    const selectedIds = new Set(selectedSkills.map((item) => item.skill_id))
    return skills.filter((skill) => !selectedIds.has(skill.skill_id))
  }, [skills, selectedSkills])

  const handleAddSkillRow = () => {
    if (!draftSkillId) {
      setValidationError('Select a skill before adding it.')
      return
    }
    const proficiency = Number(draftProficiency)
    if (!Number.isInteger(proficiency) || proficiency < 1 || proficiency > 5) {
      setValidationError('Minimum proficiency must be an integer from 1 to 5.')
      return
    }

    const numericSkillId = Number(draftSkillId)
    if (selectedSkills.some((item) => item.skill_id === numericSkillId)) {
      setValidationError('That skill has already been added.')
      return
    }

    setValidationError('')
    setSelectedSkills((current) => [
      ...current,
      {
        skill_id: numericSkillId,
        minimum_proficiency: proficiency,
        is_mandatory: draftMandatory === 'mandatory',
      },
    ])
    setDraftSkillId('')
    setDraftProficiency('3')
    setDraftMandatory('mandatory')
  }

  const handleRemoveSkillRow = (skillId) => {
    setSelectedSkills((current) =>
      current.filter((item) => item.skill_id !== skillId),
    )
  }

  const toggleManager = (employeeId) => {
    setSelectedManagerIds((current) =>
      current.includes(employeeId)
        ? current.filter((id) => id !== employeeId)
        : [...current, employeeId],
    )
  }

  const handleSubmit = (event) => {
    event.preventDefault()

    if (!isRetryAfterPartial) {
      const trimmedName = projectName.trim()
      const trimmedDescription = description.trim()

      if (trimmedName.length < 2 || trimmedName.length > 200) {
        setValidationError('Project name must be between 2 and 200 characters.')
        return
      }

      if (startDate && endDate && endDate < startDate) {
        setValidationError('End date must be on or after start date.')
        return
      }

      if (isEditing) {
        setValidationError('')
        onSubmit({
          project_name: trimmedName,
          description: trimmedDescription || null,
          start_date: startDate || null,
          end_date: endDate || null,
          status,
        })
        return
      }

      setValidationError('')
      onSubmit({
        projectData: {
          project_name: trimmedName,
          description: trimmedDescription || null,
          start_date: startDate || null,
          end_date: endDate || null,
          status,
        },
        requiredSkills: selectedSkills,
        managerIds: selectedManagerIds,
      })
      return
    }

    setValidationError('')
    onSubmit({
      projectData: null,
      requiredSkills: selectedSkills,
      managerIds: selectedManagerIds,
    })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}

      {isRetryAfterPartial && (
        <div className="alert alert--info" role="status">
          Project <strong>{createdProject.project_name}</strong> was created.
          Review or adjust the remaining skills and managers below and retry.
        </div>
      )}

      <Input
        label="Project name"
        name="project_name"
        value={projectName}
        onChange={(event) => {
          setProjectName(event.target.value)
          setValidationError('')
        }}
        placeholder="e.g. Customer Portal Modernization"
        disabled={isRetryAfterPartial}
        required
      />

      <div className="field-group">
        <label className="field-label" htmlFor="project-description">
          Description
        </label>
        <textarea
          id="project-description"
          className="field-input management-page__textarea"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            setValidationError('')
          }}
          disabled={isRetryAfterPartial}
          placeholder="Optional project overview"
        />
      </div>

      <div className="management-page__form-grid">
        <Input
          label="Start date"
          name="start_date"
          type="date"
          value={startDate}
          onChange={(event) => {
            setStartDate(event.target.value)
            setValidationError('')
          }}
          disabled={isRetryAfterPartial}
        />
        <Input
          label="End date"
          name="end_date"
          type="date"
          value={endDate}
          onChange={(event) => {
            setEndDate(event.target.value)
            setValidationError('')
          }}
          disabled={isRetryAfterPartial}
        />
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="project-status">
          Status
        </label>
        <select
          id="project-status"
          className="field-input management-page__select"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          disabled={isRetryAfterPartial}
          required
        >
          {PROJECT_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {!isEditing && (
        <>
          <div className="project-form__section">
            <div className="project-form__section-header">
              <h3 className="project-form__section-title">
                Required skills (optional)
              </h3>
            </div>

            {skillsLoading ? (
              <div className="employee-form__role-loading">
                <Loader size="sm" label="Loading skills" />
                <span>Loading skills catalog...</span>
              </div>
            ) : skillsError ? (
              <ErrorMessage message={skillsError} onRetry={onRetrySkills} />
            ) : skills.length === 0 ? (
              <p className="field-hint">No skills available in the catalog yet.</p>
            ) : (
              <>
                <div className="project-form__skill-builder">
                  <div className="field-group">
                    <label
                      className="field-label"
                      htmlFor="create-project-skill-select"
                    >
                      Skill
                    </label>
                    <select
                      id="create-project-skill-select"
                      className="field-input management-page__select"
                      value={draftSkillId}
                      onChange={(event) => {
                        setDraftSkillId(event.target.value)
                        setValidationError('')
                      }}
                      disabled={availableSkills.length === 0}
                    >
                      <option value="">
                        {availableSkills.length === 0
                          ? 'All skills added'
                          : 'Select skill'}
                      </option>
                      {availableSkills.map((skill) => (
                        <option key={skill.skill_id} value={skill.skill_id}>
                          {skill.skill_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Input
                    label="Min level (1-5)"
                    name="draft_proficiency"
                    type="number"
                    min="1"
                    max="5"
                    value={draftProficiency}
                    onChange={(event) => {
                      setDraftProficiency(event.target.value)
                      setValidationError('')
                    }}
                  />

                  <div className="field-group">
                    <label
                      className="field-label"
                      htmlFor="create-project-skill-mandatory"
                    >
                      Priority
                    </label>
                    <select
                      id="create-project-skill-mandatory"
                      className="field-input management-page__select"
                      value={draftMandatory}
                      onChange={(event) => setDraftMandatory(event.target.value)}
                    >
                      <option value="mandatory">Mandatory</option>
                      <option value="optional">Optional</option>
                    </select>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleAddSkillRow}
                    disabled={!draftSkillId}
                  >
                    Add
                  </Button>
                </div>

                {selectedSkills.length > 0 && (
                  <ul className="project-form__list">
                    {selectedSkills.map((item) => {
                      const skill = skillById.get(item.skill_id)
                      return (
                        <li
                          key={item.skill_id}
                          className="project-form__list-item"
                        >
                          <div className="project-form__list-item-main">
                            <strong>
                              {skill?.skill_name || `Skill #${item.skill_id}`}
                            </strong>
                            <span>Min proficiency: {item.minimum_proficiency}/5</span>
                            <StatusBadge
                              status={item.is_mandatory ? 'assigned' : 'neutral'}
                              label={item.is_mandatory ? 'Mandatory' : 'Optional'}
                            />
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRemoveSkillRow(item.skill_id)}
                          >
                            Remove
                          </Button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </>
            )}
          </div>

          {isAdmin && (
            <div className="project-form__section">
              <div className="project-form__section-header">
                <h3 className="project-form__section-title">
                  Project managers (optional)
                </h3>
              </div>
              <p className="field-hint">
                Showing active employees with the Manager role.
              </p>

              {managersLoading ? (
                <div className="employee-form__role-loading">
                  <Loader size="sm" label="Loading managers" />
                  <span>Loading eligible managers...</span>
                </div>
              ) : managersError ? (
                <ErrorMessage
                  message={managersError}
                  onRetry={onRetryManagers}
                />
              ) : managerCandidates.length === 0 ? (
                <p className="field-hint">
                  No active employees with the Manager role are available.
                </p>
              ) : (
                <div
                  className="project-form__manager-grid"
                  role="group"
                  aria-label="Project managers"
                >
                  {managerCandidates.map((emp) => (
                    <label
                      key={emp.employee_id}
                      className="project-form__manager-option"
                    >
                      <input
                        type="checkbox"
                        checked={selectedManagerIds.includes(emp.employee_id)}
                        onChange={() => toggleManager(emp.employee_id)}
                      />
                      <span>
                        <strong>{emp.name}</strong>
                        <span className="management-page__subtext">
                          {emp.email}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}

      <Button type="submit" loading={submitting} fullWidth>
        {isEditing
          ? 'Save changes'
          : isRetryAfterPartial
            ? 'Retry remaining associations'
            : 'Create project'}
      </Button>
    </form>
  )
}

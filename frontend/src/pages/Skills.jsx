import { useEffect, useMemo, useState } from 'react'
import { extractApiErrorMessage } from '../api/axiosInstance'
import {
  createSkill,
  deleteSkill,
  getProjectsRequiringSkill,
  getSkills,
  updateSkill,
} from '../api/skillApi'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { DataTable } from '../components/common/DataTable'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { Input } from '../components/common/Input'
import { Modal } from '../components/common/Modal'
import { PageHeader } from '../components/common/PageHeader'
import { SearchBar } from '../components/common/SearchBar'
import { StatusBadge } from '../components/common/StatusBadge'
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

function SkillForm({ skill, onSubmit, submitting, error }) {
  const [skillName, setSkillName] = useState(skill?.skill_name || '')
  const [description, setDescription] = useState(skill?.description || '')
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const trimmedName = skillName.trim()
    const trimmedDescription = description.trim()

    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setValidationError('Skill name must be between 2 and 100 characters.')
      return
    }
    if (trimmedDescription.length > 500) {
      setValidationError('Description must be 500 characters or fewer.')
      return
    }

    setValidationError('')
    onSubmit({
      skill_name: trimmedName,
      description: trimmedDescription || null,
    })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}
      <Input
        label="Skill name"
        name="skill_name"
        value={skillName}
        onChange={(event) => {
          setSkillName(event.target.value)
          setValidationError('')
        }}
        placeholder="e.g. FastAPI"
        required
      />
      <div className="field-group">
        <label className="field-label" htmlFor="skill-description">
          Description
        </label>
        <textarea
          id="skill-description"
          className="field-input management-page__textarea"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            setValidationError('')
          }}
          maxLength={500}
          placeholder="Optional description of the skill (max 500 characters)"
        />
      </div>
      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}
      <Button type="submit" loading={submitting} fullWidth>
        {skill ? 'Save changes' : 'Create skill'}
      </Button>
    </form>
  )
}

export function Skills() {
  const [skills, setSkills] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingSkill, setEditingSkill] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [skillToDelete, setSkillToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const [projectsSkill, setProjectsSkill] = useState(null)
  const [requiredProjects, setRequiredProjects] = useState([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [projectsError, setProjectsError] = useState(null)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true
    getSkills()
      .then((result) => {
        if (isCurrent) {
          setSkills(result)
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

  const filteredSkills = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    if (!normalizedSearch) {
      return skills
    }
    return skills.filter(
      (skill) =>
        skill.skill_name.toLowerCase().includes(normalizedSearch) ||
        (skill.description || '').toLowerCase().includes(normalizedSearch),
    )
  }, [skills, search])

  const pageCount = Math.max(1, Math.ceil(filteredSkills.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
const paginatedSkills = filteredSkills
  .slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )
  .map((skill, index) => ({
    ...skill,
    serial_number: (currentPage - 1) * PAGE_SIZE + index + 1,
  }))

  const refreshSkills = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((count) => count + 1)
  }

  const openForm = (skill = null) => {
    setEditingSkill(skill)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    if (isSaving) return
    setFormOpen(false)
    setEditingSkill(null)
    setFormError(null)
  }

  const handleSaveSkill = async (skillData) => {
    setIsSaving(true)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingSkill) {
        await updateSkill(editingSkill.skill_id, skillData)
        setSuccessMessage('Skill updated.')
      } else {
        await createSkill(skillData)
        setSuccessMessage('Skill created.')
      }
      setFormOpen(false)
      setEditingSkill(null)
      refreshSkills()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteSkill = async () => {
    if (!skillToDelete) return
    setIsDeleting(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await deleteSkill(skillToDelete.skill_id)
      setSuccessMessage(`Skill "${skillToDelete.skill_name}" deleted.`)
      setSkillToDelete(null)
      refreshSkills()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setSkillToDelete(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const openRequiredProjects = async (skill) => {
    setProjectsSkill(skill)
    setRequiredProjects([])
    setProjectsError(null)
    setProjectsLoading(true)

    try {
      const result = await getProjectsRequiringSkill(skill.skill_id)
      setRequiredProjects(result)
    } catch (error) {
      setProjectsError(getErrorMessage(error))
    } finally {
      setProjectsLoading(false)
    }
  }

  const columns = [
    { key: 'skill_name', header: 'Skill name' },
    {
      key: 'description',
      header: 'Description',
      render: (skill) => skill.description || '—',
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (skill) => (
        <div className="management-page__actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => openRequiredProjects(skill)}
          >
            Projects
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openForm(skill)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              setOperationError(null)
              setSuccessMessage(null)
              setSkillToDelete(skill)
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ]

  const projectColumns = [
    { key: 'project_name', header: 'Project' },
    {
      key: 'status',
      header: 'Status',
      render: (project) => <StatusBadge status={project.status} />,
    },
    {
      key: 'start_date',
      header: 'Start date',
      render: (project) => project.start_date || '—',
    },
    {
      key: 'end_date',
      header: 'End date',
      render: (project) => project.end_date || '—',
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Skills"
        description="Manage the organization skill catalog."
        actions={
          <Button type="button" onClick={() => openForm()}>
            Add skill
          </Button>
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {operationError && <ErrorMessage message={operationError} />}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refreshSkills}
        />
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
              placeholder="Search skills by name or description"
              label="Search skills by name or description"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={refreshSkills}
            loading={isLoading}
          >
            Refresh
          </Button>
        </div>

        {!listError && (
          <>
            <DataTable
              columns={columns}
              data={paginatedSkills}
              rowKey="skill_id"
              loading={isLoading}
              emptyTitle={
                skills.length === 0 ? 'No skills yet' : 'No matching skills'
              }
              emptyDescription={
                skills.length === 0
                  ? 'Add a skill to build the catalog.'
                  : 'Try changing your search query.'
              }
            />

            {!isLoading && filteredSkills.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredSkills.length)} of{' '}
                  {filteredSkills.length} skills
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

      {formOpen && (
        <Modal
          isOpen={formOpen}
          onClose={closeForm}
          title={editingSkill ? 'Edit skill' : 'Add skill'}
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
          <SkillForm
            key={editingSkill?.skill_id || 'new-skill'}
            skill={editingSkill}
            onSubmit={handleSaveSkill}
            submitting={isSaving}
            error={formError}
          />
        </Modal>
      )}

      {skillToDelete && (
        <ConfirmDialog
          isOpen={Boolean(skillToDelete)}
          onClose={() => {
            if (!isDeleting) {
              setSkillToDelete(null)
            }
          }}
          onConfirm={handleDeleteSkill}
          title="Delete skill?"
          message={`Delete "${skillToDelete.skill_name}"? Skills associated with employees or projects cannot be deleted.`}
          confirmLabel="Delete skill"
          loading={isDeleting}
        />
      )}

      {projectsSkill && (
        <Modal
          isOpen={Boolean(projectsSkill)}
          onClose={() => setProjectsSkill(null)}
          title={`Projects requiring ${projectsSkill.skill_name}`}
          maxWidth="44rem"
        >
          {projectsError ? (
            <ErrorMessage
              message={projectsError}
              onRetry={() => openRequiredProjects(projectsSkill)}
            />
          ) : (
            <DataTable
              columns={projectColumns}
              data={requiredProjects}
              rowKey="project_id"
              loading={projectsLoading}
              emptyTitle="No matching projects"
              emptyDescription="No visible projects currently require this skill."
            />
          )}
        </Modal>
      )}
    </div>
  )
}

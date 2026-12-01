import { useEffect, useMemo, useState } from 'react'
import { extractApiErrorMessage } from '../api/axiosInstance'
import {
  activateModule,
  createModule,
  deactivateModule,
  getActiveModules,
  getModules,
  updateModule,
} from '../api/moduleApi'
import { getSkills } from '../api/skillApi'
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
const ACTIVE_FILTER_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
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

function ModuleForm({ module = null, skills = [], onSubmit, submitting, error }) {
  const [skillId, setSkillId] = useState(
    module ? String(module.skill_id) : '',
  )
  const [moduleName, setModuleName] = useState(module?.module_name || '')
  const [description, setDescription] = useState(module?.description || '')
  const [content, setContent] = useState(module?.content || '')
  const [isActive, setIsActive] = useState(module?.is_active ?? true)
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const trimmedName = moduleName.trim()
    const trimmedDescription = description.trim()
    const trimmedContent = content.trim()

    if (!skillId) {
      setValidationError('Select a skill for this training module.')
      return
    }
    if (trimmedName.length < 1 || trimmedName.length > 150) {
      setValidationError('Module name must be between 1 and 150 characters.')
      return
    }
    if (trimmedDescription.length > 500) {
      setValidationError('Description must be 500 characters or fewer.')
      return
    }

    setValidationError('')
    onSubmit({
      skill_id: Number(skillId),
      module_name: trimmedName,
      description: trimmedDescription || null,
      content: trimmedContent || null,
      is_active: isActive,
    })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}

      <div className="field-group">
        <label className="field-label" htmlFor="module-skill-id">
          Skill
        </label>
        <select
          id="module-skill-id"
          className="field-input management-page__select"
          value={skillId}
          onChange={(event) => {
            setSkillId(event.target.value)
            setValidationError('')
          }}
          required
        >
          <option value="">Select a skill</option>
          {skills.map((skill) => (
            <option key={skill.skill_id} value={skill.skill_id}>
              {skill.skill_name}
            </option>
          ))}
        </select>
        <p className="field-hint">
          Each skill can be linked to one training module.
        </p>
      </div>

      <Input
        label="Module name"
        name="module_name"
        value={moduleName}
        onChange={(event) => {
          setModuleName(event.target.value)
          setValidationError('')
        }}
        placeholder="e.g. FastAPI Fundamentals"
        required
      />

      <div className="field-group">
        <label className="field-label" htmlFor="module-description">
          Description
        </label>
        <textarea
          id="module-description"
          className="field-input management-page__textarea"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            setValidationError('')
          }}
          maxLength={500}
          placeholder="Optional summary (max 500 characters)"
        />
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="module-content">
          Content
        </label>
        <textarea
          id="module-content"
          className="field-input management-page__textarea"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder="Optional training material, syllabus, or instructions"
        />
      </div>

      <label className="management-page__checkbox">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
        />
        Active module
      </label>

      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}

      <Button type="submit" loading={submitting} fullWidth>
        {module ? 'Save changes' : 'Create module'}
      </Button>
    </form>
  )
}

export function TrainingModules() {
  const { currentUserRoles } = useAuth()
  const isAdmin = currentUserRoles.some((role) => role.role_name === 'Admin')

  const [modules, setModules] = useState([])
  const [skills, setSkills] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [skillsError, setSkillsError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingModule, setEditingModule] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [viewingModule, setViewingModule] = useState(null)
  const [moduleToDeactivate, setModuleToDeactivate] = useState(null)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [activatingId, setActivatingId] = useState(null)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true
    const fetchModules = isAdmin ? getModules() : getActiveModules()

    Promise.allSettled([fetchModules, getSkills()]).then(
      ([modulesResult, skillsResult]) => {
        if (!isCurrent) return

        if (modulesResult.status === 'fulfilled') {
          setModules(modulesResult.value)
          setListError(null)
        } else {
          setListError(getErrorMessage(modulesResult.reason))
        }

        if (skillsResult.status === 'fulfilled') {
          setSkills(skillsResult.value)
          setSkillsError(null)
        } else {
          setSkillsError(getErrorMessage(skillsResult.reason))
        }

        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [isAdmin, reloadCount])

  const skillNameById = useMemo(
    () => new Map(skills.map((skill) => [skill.skill_id, skill.skill_name])),
    [skills],
  )

  const filteredModules = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    return modules.filter((mod) => {
      const skillName = skillNameById.get(mod.skill_id) || ''
      const matchesSearch =
        !normalizedSearch ||
        mod.module_name.toLowerCase().includes(normalizedSearch) ||
        (mod.description || '').toLowerCase().includes(normalizedSearch) ||
        skillName.toLowerCase().includes(normalizedSearch)

      const matchesSkill =
        !skillFilter || String(mod.skill_id) === String(skillFilter)
      const matchesStatus =
        !statusFilter ||
        (statusFilter === 'active' ? mod.is_active : !mod.is_active)

      return matchesSearch && matchesSkill && matchesStatus
    })
  }, [modules, skillNameById, search, skillFilter, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filteredModules.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paginatedModules = filteredModules.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const refreshModules = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((count) => count + 1)
  }

  const openForm = (mod = null) => {
    setEditingModule(mod)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)
    setFormOpen(true)
  }

  const closeForm = () => {
    if (isSaving) return
    setFormOpen(false)
    setEditingModule(null)
    setFormError(null)
  }

  const handleSaveModule = async (moduleData) => {
    setIsSaving(true)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingModule) {
        await updateModule(editingModule.module_id, moduleData)
        setSuccessMessage('Training module updated.')
      } else {
        await createModule(moduleData)
        setSuccessMessage('Training module created.')
      }
      setFormOpen(false)
      setEditingModule(null)
      refreshModules()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleActivate = async (mod) => {
    setActivatingId(mod.module_id)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await activateModule(mod.module_id)
      setSuccessMessage(`Module "${mod.module_name}" activated.`)
      refreshModules()
    } catch (error) {
      setOperationError(getErrorMessage(error))
    } finally {
      setActivatingId(null)
    }
  }

  const handleDeactivate = async () => {
    if (!moduleToDeactivate) return
    setIsDeactivating(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await deactivateModule(moduleToDeactivate.module_id)
      setSuccessMessage(
        `Module "${moduleToDeactivate.module_name}" deactivated.`,
      )
      setModuleToDeactivate(null)
      refreshModules()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setModuleToDeactivate(null)
    } finally {
      setIsDeactivating(false)
    }
  }

  const columns = [
    {
      key: 'module_name',
      header: 'Module',
      render: (mod) => (
        <div>
          <strong>{mod.module_name}</strong>
          {mod.description && (
            <span className="management-page__subtext">{mod.description}</span>
          )}
        </div>
      ),
    },
    {
      key: 'skill_id',
      header: 'Skill',
      render: (mod) =>
        skillNameById.get(mod.skill_id) || `Skill #${mod.skill_id}`,
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (mod) => (
        <StatusBadge
          status={mod.is_active ? 'active' : 'inactive'}
          label={mod.is_active ? 'Active' : 'Inactive'}
        />
      ),
    },
    {
      key: 'updated_at',
      header: 'Updated',
      render: (mod) => formatDateTime(mod.updated_at),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (mod) => (
        <div className="management-page__actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setViewingModule(mod)}
          >
            View
          </Button>
          {isAdmin && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openForm(mod)}
              >
                Edit
              </Button>
              {mod.is_active ? (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setOperationError(null)
                    setSuccessMessage(null)
                    setModuleToDeactivate(mod)
                  }}
                >
                  Deactivate
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={activatingId === mod.module_id}
                  onClick={() => handleActivate(mod)}
                >
                  Activate
                </Button>
              )}
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Training Modules"
        description="Manage skill-linked training modules."
        actions={
          isAdmin ? (
            <Button
              type="button"
              onClick={() => openForm()}
              disabled={isLoading || skills.length === 0}
            >
              Add module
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
      {skillsError && <ErrorMessage message={`Skills: ${skillsError}`} />}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refreshModules}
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
              placeholder="Search modules by name, skill, or description"
              label="Search training modules"
            />
            <FilterDropdown
              label="Skill"
              value={skillFilter}
              options={skills.map((skill) => ({
                value: String(skill.skill_id),
                label: skill.skill_name,
              }))}
              onChange={(value) => {
                setSkillFilter(value)
                setPage(1)
              }}
            />
            {isAdmin && (
              <FilterDropdown
                label="Status"
                value={statusFilter}
                options={ACTIVE_FILTER_OPTIONS}
                onChange={(value) => {
                  setStatusFilter(value)
                  setPage(1)
                }}
              />
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={refreshModules}
            loading={isLoading}
          >
            Refresh
          </Button>
        </div>

        {!listError && (
          <>
            <DataTable
              columns={columns}
              data={paginatedModules}
              rowKey="module_id"
              loading={isLoading}
              emptyTitle={
                modules.length === 0
                  ? 'No training modules yet'
                  : 'No matching training modules'
              }
              emptyDescription={
                modules.length === 0
                  ? 'Create a training module linked to a skill to get started.'
                  : 'Try changing your search or filters.'
              }
            />

            {!isLoading && filteredModules.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredModules.length)} of{' '}
                  {filteredModules.length} modules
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
          title={editingModule ? 'Edit training module' : 'Create training module'}
          maxWidth="40rem"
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
          <ModuleForm
            key={editingModule?.module_id || 'new-module'}
            module={editingModule}
            skills={skills}
            onSubmit={handleSaveModule}
            submitting={isSaving}
            error={formError}
          />
        </Modal>
      )}

      {viewingModule && (
        <Modal
          isOpen={Boolean(viewingModule)}
          onClose={() => setViewingModule(null)}
          title={viewingModule.module_name}
          maxWidth="44rem"
        >
          <div className="management-page">
            <dl className="management-page__detail-grid">
              <div>
                <dt>Skill</dt>
                <dd>
                  {skillNameById.get(viewingModule.skill_id) ||
                    `Skill #${viewingModule.skill_id}`}
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge
                    status={viewingModule.is_active ? 'active' : 'inactive'}
                    label={viewingModule.is_active ? 'Active' : 'Inactive'}
                  />
                </dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatDateTime(viewingModule.created_at)}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{formatDateTime(viewingModule.updated_at)}</dd>
              </div>
              <div>
                <dt>Description</dt>
                <dd>{viewingModule.description || '—'}</dd>
              </div>
              <div>
                <dt>Content</dt>
                <dd>{viewingModule.content || '—'}</dd>
              </div>
            </dl>
          </div>
        </Modal>
      )}

      {moduleToDeactivate && (
        <ConfirmDialog
          isOpen={Boolean(moduleToDeactivate)}
          onClose={() => {
            if (!isDeactivating) {
              setModuleToDeactivate(null)
            }
          }}
          onConfirm={handleDeactivate}
          title="Deactivate training module?"
          message={`Deactivate "${moduleToDeactivate.module_name}"? It can be reactivated later.`}
          confirmLabel="Deactivate"
          loading={isDeactivating}
        />
      )}
    </div>
  )
}

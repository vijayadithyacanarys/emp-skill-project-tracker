import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { extractApiErrorMessage } from '../api/axiosInstance'
import { getEmployees } from '../api/employeeApi'
import {
  addProjectRequiredSkill,
  assignProjectManager,
  createProject,
  deleteProject,
  getProjects,
  updateProject,
} from '../api/projectApi'
import { getRoles } from '../api/roleApi'
import { getProjectsRequiringSkill, getSkills } from '../api/skillApi'
import { Button } from '../components/common/Button'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { DataTable } from '../components/common/DataTable'
import { ErrorMessage } from '../components/common/ErrorMessage'
import { FilterDropdown } from '../components/common/FilterDropdown'
import { Modal } from '../components/common/Modal'
import { PageHeader } from '../components/common/PageHeader'
import { SearchBar } from '../components/common/SearchBar'
import { StatusBadge } from '../components/common/StatusBadge'
import { ProjectForm } from '../components/projects/ProjectForm'
import '../components/projects/Projects.css'
import { useAuth } from '../hooks/useAuth'
import './ManagementPages.css'

const PAGE_SIZE = 10
const PROJECT_STATUS_OPTIONS = [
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

function compareDatesWithNullsLast(dateA, dateB, descending) {
  if (!dateA && !dateB) return 0
  if (!dateA) return 1
  if (!dateB) return -1
  if (dateA === dateB) return 0
  const cmp = dateA < dateB ? -1 : 1
  return descending ? -cmp : cmp
}

export function Projects() {
  const { currentUserRoles } = useAuth()
  const isAdmin = currentUserRoles.some((role) => role.role_name === 'Admin')

  const [projects, setProjects] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [skills, setSkills] = useState([])
  const [skillsLoading, setSkillsLoading] = useState(true)
  const [skillsError, setSkillsError] = useState(null)
  const [skillsReloadCount, setSkillsReloadCount] = useState(0)

  const [roles, setRoles] = useState([])
  const [employees, setEmployees] = useState([])
  const [managersLoading, setManagersLoading] = useState(false)
  const [managersError, setManagersError] = useState(null)
  const [managersReloadCount, setManagersReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [skillProjectIds, setSkillProjectIds] = useState(null)
  const [skillFilterLoading, setSkillFilterLoading] = useState(false)
  const [skillFilterError, setSkillFilterError] = useState(null)
  const [sortBy, setSortBy] = useState('start_date_desc')
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingProject, setEditingProject] = useState(null)
  const [partialProject, setPartialProject] = useState(null)
  const [partialSkills, setPartialSkills] = useState([])
  const [partialManagerIds, setPartialManagerIds] = useState([])
  const [partialAttempt, setPartialAttempt] = useState(0)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [projectToDelete, setProjectToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true
    getProjects()
      .then((result) => {
        if (isCurrent) {
          setProjects(result)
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
    getSkills()
      .then((result) => {
        if (isCurrent) {
          setSkills(result)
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
  }, [skillsReloadCount])

  useEffect(() => {
    if (!isAdmin) return undefined
    let isCurrent = true
    Promise.all([getRoles(), getEmployees()])
      .then(([roleList, employeeList]) => {
        if (isCurrent) {
          setRoles(roleList)
          setEmployees(employeeList)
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
  }, [isAdmin, managersReloadCount])

  useEffect(() => {
    if (!skillFilter) {
      return undefined
    }
    let isCurrent = true
    getProjectsRequiringSkill(Number(skillFilter))
      .then((matchingProjects) => {
        if (isCurrent) {
          setSkillProjectIds(
            new Set(matchingProjects.map((project) => project.project_id)),
          )
          setSkillFilterError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setSkillProjectIds(new Set())
          setSkillFilterError(getErrorMessage(error))
        }
      })
      .finally(() => {
        if (isCurrent) {
          setSkillFilterLoading(false)
        }
      })

    return () => {
      isCurrent = false
    }
  }, [skillFilter])

  const hasCreatedAt = useMemo(
    () => projects.some((project) => Boolean(project?.created_at)),
    [projects],
  )

  const sortOptions = useMemo(
    () => [
      {
        value: 'start_date_desc',
        label: hasCreatedAt
          ? 'Created: Latest first'
          : 'Start date: Latest first',
      },
      {
        value: 'start_date_asc',
        label: hasCreatedAt
          ? 'Created: Oldest first'
          : 'Start date: Oldest first',
      },
      { value: 'name_asc', label: 'Name: A–Z' },
      { value: 'name_desc', label: 'Name: Z–A' },
    ],
    [hasCreatedAt],
  )

  const managerCandidates = useMemo(() => {
    const managerRole = roles.find((role) => role.role_name === 'Manager')
    if (!managerRole) {
      return []
    }
    return employees.filter(
      (employee) =>
        employee.status === 'active' &&
        Array.isArray(employee.role_ids) &&
        employee.role_ids.includes(managerRole.role_id),
    )
  }, [roles, employees])

  const filteredAndSortedProjects = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()
    const filtered = projects.filter((project) => {
      const matchesSearch =
        !normalizedSearch ||
        project.project_name.toLowerCase().includes(normalizedSearch) ||
        (project.description || '').toLowerCase().includes(normalizedSearch)
      const matchesStatus = !statusFilter || project.status === statusFilter
      const matchesSkill =
        !skillFilter ||
        (skillProjectIds !== null && skillProjectIds.has(project.project_id))
      return matchesSearch && matchesStatus && matchesSkill
    })

    const sorted = [...filtered]
    sorted.sort((a, b) => {
      if (sortBy === 'name_asc') {
        return a.project_name.localeCompare(b.project_name)
      }
      if (sortBy === 'name_desc') {
        return b.project_name.localeCompare(a.project_name)
      }
      const dateFieldA = hasCreatedAt ? a.created_at : a.start_date
      const dateFieldB = hasCreatedAt ? b.created_at : b.start_date
      const dateComparison = compareDatesWithNullsLast(
        dateFieldA,
        dateFieldB,
        sortBy === 'start_date_desc',
      )
      if (dateComparison !== 0) {
        return dateComparison
      }
      return a.project_name.localeCompare(b.project_name)
    })

    return sorted
  }, [
    projects,
    search,
    statusFilter,
    skillFilter,
    skillProjectIds,
    sortBy,
    hasCreatedAt,
  ])

  const pageCount = Math.max(
    1,
    Math.ceil(filteredAndSortedProjects.length / PAGE_SIZE),
  )
  const currentPage = Math.min(page, pageCount)
  const paginatedProjects = filteredAndSortedProjects.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const hasActiveFilters = Boolean(
    search.trim() || statusFilter || skillFilter,
  )

  const refreshProjects = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((count) => count + 1)
  }

  const retrySkills = () => {
    setSkillsLoading(true)
    setSkillsError(null)
    setSkillsReloadCount((count) => count + 1)
  }

  const retryManagers = () => {
    if (!isAdmin) return
    setManagersLoading(true)
    setManagersError(null)
    setManagersReloadCount((count) => count + 1)
  }

  const handleSkillFilterChange = (nextSkillId) => {
    setSkillFilter(nextSkillId)
    setPage(1)
    setSkillFilterError(null)
    if (!nextSkillId) {
      setSkillProjectIds(null)
      setSkillFilterLoading(false)
    } else {
      setSkillFilterLoading(true)
    }
  }

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setSkillFilter('')
    setSkillProjectIds(null)
    setSkillFilterError(null)
    setSkillFilterLoading(false)
    setPage(1)
  }

  const openForm = (project = null) => {
    setEditingProject(project)
    setPartialProject(null)
    setPartialSkills([])
    setPartialManagerIds([])
    setPartialAttempt(0)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)
    if (!project && isAdmin && roles.length === 0 && !managersError) {
      setManagersLoading(true)
      setManagersReloadCount((count) => count + 1)
    }
    setFormOpen(true)
  }

  const closeForm = () => {
    if (isSaving) return
    if (partialProject) {
      setOperationError(
        `Project "${partialProject.project_name}" was created, but some skill or manager associations were not saved. Open its details page to complete configuration.`,
      )
    }
    setFormOpen(false)
    setEditingProject(null)
    setPartialProject(null)
    setPartialSkills([])
    setPartialManagerIds([])
    setFormError(null)
  }

  const handleSaveProject = async (payload) => {
    setIsSaving(true)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingProject) {
        await updateProject(editingProject.project_id, payload)
        setSuccessMessage('Project updated.')
        setFormOpen(false)
        setEditingProject(null)
        refreshProjects()
        return
      }

      const { projectData, requiredSkills, managerIds } = payload
      const targetProject =
        partialProject || (await createProject(projectData))

      if (!partialProject) {
        refreshProjects()
      }

      const skillById = new Map(
        skills.map((skill) => [skill.skill_id, skill.skill_name]),
      )
      const employeeById = new Map(
        employees.map((emp) => [emp.employee_id, emp.name]),
      )

      const skillResults = await Promise.allSettled(
        requiredSkills.map((item) =>
          addProjectRequiredSkill(targetProject.project_id, item),
        ),
      )

      const managerResults = await Promise.allSettled(
        managerIds.map((managerId) =>
          assignProjectManager(targetProject.project_id, managerId),
        ),
      )

      const failedSkills = []
      const failedManagerIds = []
      const failureMessages = []

      skillResults.forEach((result, index) => {
        if (result.status === 'rejected') {
          const item = requiredSkills[index]
          failedSkills.push(item)
          const label =
            skillById.get(item.skill_id) || `Skill #${item.skill_id}`
          failureMessages.push(`${label}: ${getErrorMessage(result.reason)}`)
        }
      })

      managerResults.forEach((result, index) => {
        if (result.status === 'rejected') {
          const managerId = managerIds[index]
          failedManagerIds.push(managerId)
          const label = employeeById.get(managerId) || managerId
          failureMessages.push(
            `Manager ${label}: ${getErrorMessage(result.reason)}`,
          )
        }
      })

      if (failureMessages.length > 0) {
        setPartialProject(targetProject)
        setPartialSkills(failedSkills)
        setPartialManagerIds(failedManagerIds)
        setPartialAttempt((attempt) => attempt + 1)
        setFormError(
          `Some associations failed to save: ${failureMessages.join(' | ')}`,
        )
        return
      }

      setSuccessMessage(
        `Project "${targetProject.project_name}" created${
          requiredSkills.length || managerIds.length
            ? ` with ${requiredSkills.length} required skill(s) and ${managerIds.length} manager(s)`
            : ''
        }.`,
      )
      setPartialProject(null)
      setPartialSkills([])
      setPartialManagerIds([])
      setFormOpen(false)
      refreshProjects()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteProject = async () => {
    if (!projectToDelete) return
    setIsDeleting(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await deleteProject(projectToDelete.project_id)
      setSuccessMessage(`Project "${projectToDelete.project_name}" deleted.`)
      setProjectToDelete(null)
      refreshProjects()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setProjectToDelete(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const columns = [
    {
      key: 'project_name',
      header: 'Project',
      render: (project) => (
        <div>
          <Link
            to={`/projects/${project.project_id}`}
            className="project-link"
          >
            {project.project_name}
          </Link>
          {project.description && (
            <span className="management-page__subtext">
              {project.description}
            </span>
          )}
        </div>
      ),
    },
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
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (project) => (
        <div className="management-page__actions">
          <Link
            to={`/projects/${project.project_id}`}
            className="btn btn--ghost btn--sm"
          >
            Details
          </Link>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => openForm(project)}
          >
            Edit
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              setOperationError(null)
              setSuccessMessage(null)
              setProjectToDelete(project)
            }}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="Projects"
        description="Search, filter, sort, and manage projects, required skills, and managers."
        actions={
          <Button type="button" onClick={() => openForm()}>
            Add project
          </Button>
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {operationError && <ErrorMessage message={operationError} />}
      {skillFilterError && (
        <ErrorMessage message={`Skill filter: ${skillFilterError}`} />
      )}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refreshProjects}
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
              placeholder="Search projects by name or description"
              label="Search projects by name or description"
            />
            <FilterDropdown
              label="Status"
              value={statusFilter}
              options={PROJECT_STATUS_OPTIONS}
              onChange={(value) => {
                setStatusFilter(value)
                setPage(1)
              }}
            />
            <FilterDropdown
              label="Required skill"
              value={skillFilter}
              options={skills.map((skill) => ({
                value: String(skill.skill_id),
                label: skill.skill_name,
              }))}
              onChange={handleSkillFilterChange}
            />
            <FilterDropdown
              label="Sort by"
              value={sortBy}
              options={sortOptions}
              onChange={(value) => {
                setSortBy(value)
                setPage(1)
              }}
              includeAll={false}
            />
          </div>
          <div className="management-page__toolbar-actions">
            {hasActiveFilters && (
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
              onClick={refreshProjects}
              loading={isLoading || skillFilterLoading}
            >
              Refresh
            </Button>
          </div>
        </div>

        {!listError && (
          <>
            <DataTable
              columns={columns}
              data={paginatedProjects}
              rowKey="project_id"
              loading={isLoading || skillFilterLoading}
              emptyTitle={
                projects.length === 0
                  ? 'No projects yet'
                  : 'No matching projects'
              }
              emptyDescription={
                projects.length === 0
                  ? 'Create a project to begin staffing and skill tracking.'
                  : 'Try changing or clearing your search and filter criteria.'
              }
              emptyAction={
                hasActiveFilters ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </Button>
                ) : null
              }
            />

            {!isLoading &&
              !skillFilterLoading &&
              filteredAndSortedProjects.length > 0 && (
                <div className="management-page__pagination">
                  <p>
                    Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(
                      currentPage * PAGE_SIZE,
                      filteredAndSortedProjects.length,
                    )}{' '}
                    of {filteredAndSortedProjects.length} projects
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
          title={editingProject ? 'Edit project' : 'Create project'}
          maxWidth="44rem"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={closeForm}
              disabled={isSaving}
            >
              {partialProject ? 'Close' : 'Cancel'}
            </Button>
          }
        >
          <ProjectForm
            key={
              editingProject?.project_id ||
              (partialProject
                ? `${partialProject.project_id}-retry-${partialAttempt}`
                : 'new-project')
            }
            project={editingProject}
            createdProject={partialProject}
            isAdmin={isAdmin}
            skills={skills}
            skillsLoading={skillsLoading}
            skillsError={skillsError}
            onRetrySkills={retrySkills}
            managerCandidates={managerCandidates}
            managersLoading={managersLoading}
            managersError={managersError}
            onRetryManagers={retryManagers}
            initialSelectedSkills={partialSkills}
            initialSelectedManagerIds={partialManagerIds}
            onSubmit={handleSaveProject}
            submitting={isSaving}
            error={formError}
          />
        </Modal>
      )}

      {projectToDelete && (
        <ConfirmDialog
          isOpen={Boolean(projectToDelete)}
          onClose={() => {
            if (!isDeleting) {
              setProjectToDelete(null)
            }
          }}
          onConfirm={handleDeleteProject}
          title="Delete project?"
          message={`Delete "${projectToDelete.project_name}"? Projects with existing employee allocations cannot be deleted.`}
          confirmLabel="Delete project"
          loading={isDeleting}
        />
      )}
    </div>
  )
}

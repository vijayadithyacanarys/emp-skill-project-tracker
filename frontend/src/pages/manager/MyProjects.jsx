import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import {
  getProjectRequiredSkills,
  getProjects,
  updateProject,
} from '../../api/projectApi'
import { getProjectsRequiringSkill, getSkills } from '../../api/skillApi'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { FilterDropdown } from '../../components/common/FilterDropdown'
import { Modal } from '../../components/common/Modal'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchBar } from '../../components/common/SearchBar'
import { StatusBadge } from '../../components/common/StatusBadge'
import { ProjectForm } from '../../components/projects/ProjectForm'
import '../../components/projects/Projects.css'
import '../ManagementPages.css'

const PAGE_SIZE = 10
const STATUS_OPTIONS = [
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

export function MyProjects() {
  const [projects, setProjects] = useState([])
  const [allocations, setAllocations] = useState([])
  const [skills, setSkills] = useState([])
  const [requiredSkillCounts, setRequiredSkillCounts] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [partialError, setPartialError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [skillProjectIds, setSkillProjectIds] = useState(null)
  const [skillFilterLoading, setSkillFilterLoading] = useState(false)
  const [sortBy, setSortBy] = useState('start_date_desc')
  const [page, setPage] = useState(1)

  const [editingProject, setEditingProject] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([getProjects(), getAllocations(), getSkills()]).then(
      async ([projRes, allocRes, skillRes]) => {
        if (!isCurrent) return

        const warnings = []
        let loadedProjects = []

        if (projRes.status === 'fulfilled') {
          loadedProjects = projRes.value
          setProjects(loadedProjects)
          setListError(null)
        } else {
          setProjects([])
          setListError(getErrorMessage(projRes.reason))
        }

        if (allocRes.status === 'fulfilled') {
          setAllocations(allocRes.value)
        } else {
          setAllocations([])
          warnings.push(`Allocations: ${getErrorMessage(allocRes.reason)}`)
        }

        if (skillRes.status === 'fulfilled') {
          setSkills(skillRes.value)
        } else {
          setSkills([])
          warnings.push(`Skills: ${getErrorMessage(skillRes.reason)}`)
        }

        setPartialError(warnings.length > 0 ? warnings.join(' ') : null)
        setIsLoading(false)

        if (loadedProjects.length > 0) {
          const reqResults = await Promise.allSettled(
            loadedProjects.map((project) =>
              getProjectRequiredSkills(project.project_id),
            ),
          )
          if (!isCurrent) return
          const counts = {}
          reqResults.forEach((result, index) => {
            const pid = loadedProjects[index].project_id
            counts[pid] =
              result.status === 'fulfilled' ? result.value.length : null
          })
          setRequiredSkillCounts(counts)
        } else {
          setRequiredSkillCounts({})
        }
      },
    )

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  useEffect(() => {
    if (!skillFilter) return undefined
    let isCurrent = true
    getProjectsRequiringSkill(Number(skillFilter))
      .then((result) => {
        if (isCurrent) {
          setSkillProjectIds(new Set(result.map((p) => p.project_id)))
        }
      })
      .catch(() => {
        if (isCurrent) {
          setSkillProjectIds(new Set())
        }
      })
      .finally(() => {
        if (isCurrent) setSkillFilterLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [skillFilter])

  const allocatedEmployeeCountByProject = useMemo(() => {
    const sets = new Map()
    allocations.forEach((alloc) => {
      if (!sets.has(alloc.project_id)) {
        sets.set(alloc.project_id, new Set())
      }
      sets.get(alloc.project_id).add(alloc.employee_id)
    })
    const counts = new Map()
    sets.forEach((empSet, projectId) => counts.set(projectId, empSet.size))
    return counts
  }, [allocations])

  const hasCreatedAt = useMemo(
    () => projects.some((p) => Boolean(p?.created_at)),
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

  const filteredProjects = useMemo(() => {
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
      const dateA = hasCreatedAt ? a.created_at : a.start_date
      const dateB = hasCreatedAt ? b.created_at : b.start_date
      const cmp = compareDatesWithNullsLast(
        dateA,
        dateB,
        sortBy === 'start_date_desc',
      )
      return cmp !== 0 ? cmp : a.project_name.localeCompare(b.project_name)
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

  const pageCount = Math.max(1, Math.ceil(filteredProjects.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paginatedProjects = filteredProjects.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const hasFilters = Boolean(search.trim() || statusFilter || skillFilter)

  const refresh = () => {
    setIsLoading(true)
    setListError(null)
    setReloadCount((c) => c + 1)
  }

  const handleSkillFilterChange = (nextSkill) => {
    setSkillFilter(nextSkill)
    setPage(1)
    if (!nextSkill) {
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
    setSkillFilterLoading(false)
    setPage(1)
  }

  const handleEditProject = async (projectData) => {
    if (!editingProject) return
    setIsSaving(true)
    setFormError(null)
    setSuccessMessage(null)

    try {
      await updateProject(editingProject.project_id, projectData)
      setSuccessMessage('Project updated.')
      setEditingProject(null)
      refresh()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const columns = [
    {
      key: 'project_name',
      header: 'Project',
      render: (project) => (
        <div>
          <Link
            to={`/manager/projects/${project.project_id}`}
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
      key: 'team_count',
      header: 'Allocated employees',
      render: (project) =>
        allocatedEmployeeCountByProject.get(project.project_id) ?? 0,
    },
    {
      key: 'req_skills',
      header: 'Required skills',
      render: (project) => {
        const count = requiredSkillCounts[project.project_id]
        return count === undefined ? '…' : count === null ? '—' : count
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (project) => (
        <div className="management-page__actions">
          <Link
            to={`/manager/projects/${project.project_id}`}
            className="btn btn--ghost btn--sm"
          >
            Details &amp; Skills
          </Link>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setFormError(null)
              setSuccessMessage(null)
              setEditingProject(project)
            }}
          >
            Edit
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="My Projects"
        description="Projects accessible within your manager scope. Project manager assignment lists require Admin permissions."
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {partialError && <ErrorMessage message={partialError} />}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refresh}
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
              label="Search my projects"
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
            {hasFilters && (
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
              onClick={refresh}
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
                  ? 'No assigned projects'
                  : 'No matching projects'
              }
              emptyDescription={
                projects.length === 0
                  ? 'Projects assigned to you will appear here.'
                  : 'Try clearing or adjusting your filters.'
              }
            />

            {!isLoading &&
              !skillFilterLoading &&
              filteredProjects.length > 0 && (
                <div className="management-page__pagination">
                  <p>
                    Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(currentPage * PAGE_SIZE, filteredProjects.length)}{' '}
                    of {filteredProjects.length} projects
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

      {editingProject && (
        <Modal
          isOpen={Boolean(editingProject)}
          onClose={() => {
            if (!isSaving) setEditingProject(null)
          }}
          title="Edit project"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingProject(null)}
              disabled={isSaving}
            >
              Cancel
            </Button>
          }
        >
          <ProjectForm
            key={editingProject.project_id}
            project={editingProject}
            onSubmit={handleEditProject}
            submitting={isSaving}
            error={formError}
          />
        </Modal>
      )}
    </div>
  )
}

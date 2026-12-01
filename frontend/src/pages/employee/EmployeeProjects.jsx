import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getProjectRequiredSkills, getProjects } from '../../api/projectApi'
import { getProjectsRequiringSkill, getSkills } from '../../api/skillApi'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { FilterDropdown } from '../../components/common/FilterDropdown'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchBar } from '../../components/common/SearchBar'
import { StatusBadge } from '../../components/common/StatusBadge'
import '../../components/projects/Projects.css'
import {
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
  isCurrentAllocation,
} from '../../utils/allocationUtils'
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

export function EmployeeProjects() {
  const [projects, setProjects] = useState([])
  const [allocations, setAllocations] = useState([])
  const [skills, setSkills] = useState([])
  const [requiredSkillsByProject, setRequiredSkillsByProject] = useState({})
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
          const map = {}
          reqResults.forEach((result, index) => {
            const pid = loadedProjects[index].project_id
            map[pid] = result.status === 'fulfilled' ? result.value : null
          })
          setRequiredSkillsByProject(map)
        } else {
          setRequiredSkillsByProject({})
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

  const todayIso = getLocalTodayIso()

  const skillById = useMemo(
    () => new Map(skills.map((s) => [s.skill_id, s])),
    [skills],
  )

  const allocationsByProject = useMemo(() => {
    const map = new Map()
    allocations.forEach((alloc) => {
      const list = map.get(alloc.project_id) || []
      list.push(alloc)
      map.set(alloc.project_id, list)
    })
    return map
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

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('')
    setSkillFilter('')
    setSkillProjectIds(null)
    setSkillFilterLoading(false)
    setPage(1)
  }

  const columns = [
    {
      key: 'project_name',
      header: 'Project',
      render: (project) => (
        <div>
          <Link
            to={`/employee/projects/${project.project_id}`}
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
      key: 'dates',
      header: 'Timeline',
      render: (project) => (
        <span>
          {project.start_date || '—'} to {project.end_date || '—'}
        </span>
      ),
    },
    {
      key: 'required_skills',
      header: 'Required skills',
      render: (project) => {
        const reqs = requiredSkillsByProject[project.project_id]
        if (reqs === undefined) {
          return <span className="management-page__subtext">Loading...</span>
        }
        if (reqs === null) {
          return <span className="management-page__subtext">Unavailable</span>
        }
        if (reqs.length === 0) {
          return <span className="management-page__subtext">None</span>
        }
        return (
          <ul className="project-details__skill-tags">
            {reqs.map((req) => (
              <li key={req.skill_id} className="project-details__skill-tag">
                <span>
                  {skillById.get(req.skill_id)?.skill_name ||
                    `Skill #${req.skill_id}`}
                </span>
                <span>(Lvl {req.minimum_proficiency}/5)</span>
              </li>
            ))}
          </ul>
        )
      },
    },
    {
      key: 'my_allocation',
      header: 'My allocation %',
      render: (project) => {
        const list = allocationsByProject.get(project.project_id) || []
        if (list.length === 0) return '—'
        const current = list.filter((a) => isCurrentAllocation(a, todayIso))
        if (current.length > 0) {
          const total = current.reduce(
            (sum, a) => sum + getAllocationPercentage(a),
            0,
          )
          return formatPercentage(total)
        }
        const latest = [...list].sort((a, b) =>
          b.start_date.localeCompare(a.start_date),
        )[0]
        return `${formatPercentage(getAllocationPercentage(latest))} (${latest.status})`
      },
    },
    {
      key: 'actions',
      header: 'Details',
      align: 'right',
      render: (project) => (
        <Link
          to={`/employee/projects/${project.project_id}`}
          className="btn btn--ghost btn--sm"
        >
          View details
        </Link>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="My Projects"
        description="Read-only list of projects assigned to your account."
      />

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
              onChange={(value) => {
                setSkillFilter(value)
                setPage(1)
                if (!value) {
                  setSkillProjectIds(null)
                  setSkillFilterLoading(false)
                } else {
                  setSkillFilterLoading(true)
                }
              }}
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
              loading={isLoading}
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
                  ? 'No projects assigned'
                  : 'No matching projects'
              }
              emptyDescription={
                projects.length === 0
                  ? 'You do not currently have access to any allocated projects.'
                  : 'Try adjusting your search or filter selections.'
              }
            />

            {!isLoading && filteredProjects.length > 0 && (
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
    </div>
  )
}

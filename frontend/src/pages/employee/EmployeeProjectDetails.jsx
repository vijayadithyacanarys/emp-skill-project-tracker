import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getProjectAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployeeSkills } from '../../api/employeeSkillApi'
import { getProjectById, getProjectRequiredSkills } from '../../api/projectApi'
import { getSkills } from '../../api/skillApi'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { Loader } from '../../components/common/Loader'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { StatusBadge } from '../../components/common/StatusBadge'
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

export function EmployeeProjectDetails() {
  const { projectId } = useParams()
  return <EmployeeProjectDetailsContent key={projectId} projectId={projectId} />
}

function EmployeeProjectDetailsContent({ projectId }) {
  const { currentUser } = useAuth()
  const employeeId = currentUser?.employee_id || null

  const [project, setProject] = useState(null)
  const [projectLoading, setProjectLoading] = useState(true)
  const [projectError, setProjectError] = useState(null)

  const [requiredSkills, setRequiredSkills] = useState([])
  const [skillsCatalog, setSkillsCatalog] = useState([])
  const [employeeSkills, setEmployeeSkills] = useState([])
  const [reqSkillsLoading, setReqSkillsLoading] = useState(true)
  const [reqSkillsError, setReqSkillsError] = useState(null)

  const [allocations, setAllocations] = useState([])
  const [allocationsLoading, setAllocationsLoading] = useState(true)
  const [allocationsError, setAllocationsError] = useState(null)

  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    if (!projectId) return undefined
    let isCurrent = true

    Promise.allSettled([
      getProjectById(projectId),
      getProjectRequiredSkills(projectId),
      getSkills(),
      getProjectAllocations(projectId),
      employeeId ? getEmployeeSkills(employeeId) : Promise.resolve([]),
    ]).then(([projRes, reqRes, skillsRes, allocRes, empSkillsRes]) => {
      if (!isCurrent) return

      if (projRes.status === 'fulfilled') {
        setProject(projRes.value)
        setProjectError(null)
      } else {
        setProject(null)
        setProjectError(getErrorMessage(projRes.reason))
      }
      setProjectLoading(false)

      if (reqRes.status === 'fulfilled') {
        setRequiredSkills(reqRes.value)
        setReqSkillsError(null)
      } else {
        setRequiredSkills([])
        setReqSkillsError(getErrorMessage(reqRes.reason))
      }

      if (skillsRes.status === 'fulfilled') {
        setSkillsCatalog(skillsRes.value)
      } else {
        setSkillsCatalog([])
      }

      if (empSkillsRes.status === 'fulfilled') {
        setEmployeeSkills(empSkillsRes.value)
      } else {
        setEmployeeSkills([])
      }
      setReqSkillsLoading(false)

      if (allocRes.status === 'fulfilled') {
        setAllocations(allocRes.value)
        setAllocationsError(null)
      } else {
        setAllocations([])
        setAllocationsError(getErrorMessage(allocRes.reason))
      }
      setAllocationsLoading(false)
    })

    return () => {
      isCurrent = false
    }
  }, [projectId, employeeId, reloadCount])

  const skillById = useMemo(
    () => new Map(skillsCatalog.map((s) => [s.skill_id, s])),
    [skillsCatalog],
  )
  const employeeSkillById = useMemo(
    () => new Map(employeeSkills.map((s) => [s.skill_id, s])),
    [employeeSkills],
  )

  const refreshAll = useCallback(() => {
    setProjectLoading(true)
    setReqSkillsLoading(true)
    setAllocationsLoading(true)
    setReloadCount((c) => c + 1)
  }, [])

  if (projectLoading) {
    return (
      <div className="management-page">
        <Link to="/employee/projects" className="project-details__back">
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
        <Link to="/employee/projects" className="project-details__back">
          &larr; Back to My Projects
        </Link>
        <ErrorMessage
          message={
            projectError ||
            'Project not found or you are not authorized to view it.'
          }
          onRetry={refreshAll}
        />
      </div>
    )
  }

  const requiredSkillColumns = [
    {
      key: 'skill_id',
      header: 'Skill',
      render: (req) => {
        const skill = skillById.get(req.skill_id)
        return (
          <div>
            <strong>{skill?.skill_name || `Skill #${req.skill_id}`}</strong>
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
      render: (req) => `${req.minimum_proficiency} / 5`,
    },
    {
      key: 'is_mandatory',
      header: 'Requirement',
      render: (req) => (
        <StatusBadge
          status={req.is_mandatory ? 'assigned' : 'neutral'}
          label={req.is_mandatory ? 'Mandatory' : 'Optional'}
        />
      ),
    },
    {
      key: 'my_level',
      header: 'My skill match',
      render: (req) => {
        const mine = employeeSkillById.get(req.skill_id)
        if (!mine) {
          return <StatusBadge status="failed" label="Not recorded" />
        }
        if (mine.proficiency_level < req.minimum_proficiency) {
          return (
            <StatusBadge
              status="planned"
              label={`Lvl ${mine.proficiency_level}/5 (Below min)`}
            />
          )
        }
        return (
          <StatusBadge
            status="completed"
            label={`Lvl ${mine.proficiency_level}/5 (Meets)`}
          />
        )
      },
    },
  ]

  const allocationColumns = [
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
    {
      key: 'assigned_by',
      header: 'Assigned by',
      render: (a) =>
        a.assigned_by ? (
          <span className="management-page__mono">{a.assigned_by}</span>
        ) : (
          '—'
        ),
    },
  ]

  return (
    <div className="management-page">
      <Link to="/employee/projects" className="project-details__back">
        &larr; Back to My Projects
      </Link>

      <PageHeader
        title={project.project_name}
        description={
          project.description ||
          'Read-only project details, skill requirements, and your allocations.'
        }
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={refreshAll}
          >
            Refresh
          </Button>
        }
      />

      <section className="project-details__stats" aria-label="Project summary">
        <StatCard
          title="Status"
          value={project.status}
          description="Current project status"
        />
        <StatCard
          title="Start date"
          value={project.start_date || '—'}
          description="Scheduled start"
        />
        <StatCard
          title="End date"
          value={project.end_date || '—'}
          description="Scheduled end"
        />
        <StatCard
          title="Required skills"
          value={reqSkillsLoading ? '—' : requiredSkills.length}
          description="Skill requirements defined"
        />
      </section>

      <section className="card management-page__card">
        <h2 className="management-page__section-title">Project overview</h2>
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
            <dt>Description</dt>
            <dd>{project.description || '—'}</dd>
          </div>
        </dl>
      </section>

      <section className="card management-page__card">
        <h2 className="management-page__section-title">
          Required project skills ({requiredSkills.length})
        </h2>
        {reqSkillsError ? (
          <ErrorMessage message={reqSkillsError} onRetry={refreshAll} />
        ) : (
          <DataTable
            columns={requiredSkillColumns}
            data={requiredSkills}
            rowKey="skill_id"
            loading={reqSkillsLoading}
            emptyTitle="No required skills"
            emptyDescription="No skill requirements are defined for this project."
          />
        )}
      </section>

      <section className="card management-page__card">
        <h2 className="management-page__section-title">
          My allocations on this project ({allocations.length})
        </h2>
        {allocationsError ? (
          <ErrorMessage message={allocationsError} onRetry={refreshAll} />
        ) : (
          <DataTable
            columns={allocationColumns}
            data={allocations}
            rowKey="allocation_id"
            loading={allocationsLoading}
            emptyTitle="No allocations"
            emptyDescription="No allocations were returned for this project."
          />
        )}
      </section>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAllocations } from '../../api/allocationApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getEmployeeSkills } from '../../api/employeeSkillApi'
import { getProjectRequiredSkills, getProjects } from '../../api/projectApi'
import { getSkills } from '../../api/skillApi'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { PageHeader } from '../../components/common/PageHeader'
import { StatCard } from '../../components/common/StatCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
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

export function MySkills() {
  const { currentUser } = useAuth()
  const employeeId = currentUser?.employee_id || null

  const [employeeSkills, setEmployeeSkills] = useState([])
  const [skillsCatalog, setSkillsCatalog] = useState([])
  const [projects, setProjects] = useState([])
  const [allocations, setAllocations] = useState([])
  const [projectReqMap, setProjectReqMap] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [partialError, setPartialError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([
      employeeId ? getEmployeeSkills(employeeId) : Promise.resolve([]),
      getSkills(),
      getProjects(),
      getAllocations(),
    ]).then(async ([empSkillRes, catalogRes, projRes, allocRes]) => {
      if (!isCurrent) return
      const warnings = []

      if (empSkillRes.status === 'fulfilled') {
        setEmployeeSkills(empSkillRes.value)
        setError(null)
      } else {
        setEmployeeSkills([])
        setError(getErrorMessage(empSkillRes.reason))
      }

      if (catalogRes.status === 'fulfilled') {
        setSkillsCatalog(catalogRes.value)
      } else {
        setSkillsCatalog([])
      }

      if (projRes.status === 'fulfilled') {
        setProjects(projRes.value)
      } else {
        setProjects([])
        warnings.push(`Projects: ${getErrorMessage(projRes.reason)}`)
      }

      let loadedAllocs = []
      if (allocRes.status === 'fulfilled') {
        loadedAllocs = allocRes.value
        setAllocations(loadedAllocs)
      } else {
        setAllocations([])
        warnings.push(`Allocations: ${getErrorMessage(allocRes.reason)}`)
      }

      const activeOrPlannedProjectIds = Array.from(
        new Set(
          loadedAllocs
            .filter((a) => a.status === 'active' || a.status === 'planned')
            .map((a) => a.project_id),
        ),
      )

      if (activeOrPlannedProjectIds.length > 0) {
        const reqResults = await Promise.allSettled(
          activeOrPlannedProjectIds.map((pid) => getProjectRequiredSkills(pid)),
        )
        if (!isCurrent) return
        const nextReqMap = {}
        reqResults.forEach((res, idx) => {
          const pid = activeOrPlannedProjectIds[idx]
          if (res.status === 'fulfilled') {
            nextReqMap[pid] = res.value
          }
        })
        setProjectReqMap(nextReqMap)
      } else {
        setProjectReqMap({})
      }

      setPartialError(warnings.length > 0 ? warnings.join(' ') : null)
      setIsLoading(false)
    })

    return () => {
      isCurrent = false
    }
  }, [employeeId, reloadCount])

  const skillById = useMemo(
    () => new Map(skillsCatalog.map((s) => [s.skill_id, s])),
    [skillsCatalog],
  )
  const employeeSkillById = useMemo(
    () => new Map(employeeSkills.map((s) => [s.skill_id, s])),
    [employeeSkills],
  )
  const projectById = useMemo(
    () => new Map(projects.map((p) => [p.project_id, p])),
    [projects],
  )

  const requirementComparisons = useMemo(() => {
    const activeProjectIds = Array.from(
      new Set(
        allocations
          .filter((a) => a.status === 'active' || a.status === 'planned')
          .map((a) => a.project_id),
      ),
    )

    const rows = []
    activeProjectIds.forEach((projectId) => {
      const reqs = projectReqMap[projectId] || []
      const proj = projectById.get(projectId)
      reqs.forEach((req) => {
        const empSkill = employeeSkillById.get(req.skill_id)
        const catalogSkill = skillById.get(req.skill_id)
        let matchStatus = 'meets'
        if (!empSkill) {
          matchStatus = 'missing'
        } else if (empSkill.proficiency_level < req.minimum_proficiency) {
          matchStatus = 'insufficient'
        }
        rows.push({
          row_key: `${projectId}-${req.skill_id}`,
          project_id: projectId,
          project_name: proj?.project_name || projectId,
          skill_id: req.skill_id,
          skill_name:
            catalogSkill?.skill_name ||
            empSkill?.skill_name ||
            `Skill #${req.skill_id}`,
          minimum_proficiency: req.minimum_proficiency,
          is_mandatory: req.is_mandatory,
          current_proficiency: empSkill ? empSkill.proficiency_level : null,
          verified: empSkill ? empSkill.verified : false,
          matchStatus,
        })
      })
    })
    return rows
  }, [allocations, projectReqMap, projectById, employeeSkillById, skillById])

  const gapCount = useMemo(
    () =>
      requirementComparisons.filter((row) => row.matchStatus !== 'meets')
        .length,
    [requirementComparisons],
  )
  const verifiedCount = useMemo(
    () => employeeSkills.filter((s) => s.verified).length,
    [employeeSkills],
  )

  const refresh = () => {
    setIsLoading(true)
    setReloadCount((c) => c + 1)
  }

  const skillColumns = [
    {
      key: 'skill_name',
      header: 'Skill',
      render: (item) => {
        const catalog = skillById.get(item.skill_id)
        return (
          <div>
            <strong>{item.skill_name}</strong>
            {catalog?.description && (
              <span className="management-page__subtext">
                {catalog.description}
              </span>
            )}
          </div>
        )
      },
    },
    {
      key: 'proficiency_level',
      header: 'Proficiency level',
      render: (item) => `${item.proficiency_level} / 5`,
    },
    {
      key: 'years_of_experience',
      header: 'Experience',
      render: (item) => `${item.years_of_experience} years`,
    },
    {
      key: 'verified',
      header: 'Verification',
      render: (item) => (
        <StatusBadge
          status={item.verified ? 'completed' : 'neutral'}
          label={item.verified ? 'Verified' : 'Unverified'}
        />
      ),
    },
  ]

  const comparisonColumns = [
    {
      key: 'project_name',
      header: 'Assigned project',
      render: (row) => (
        <Link
          to={`/employee/projects/${row.project_id}`}
          className="project-link"
        >
          {row.project_name}
        </Link>
      ),
    },
    { key: 'skill_name', header: 'Required skill' },
    {
      key: 'minimum_proficiency',
      header: 'Required level',
      render: (row) => `${row.minimum_proficiency} / 5`,
    },
    {
      key: 'is_mandatory',
      header: 'Priority',
      render: (row) => (
        <StatusBadge
          status={row.is_mandatory ? 'assigned' : 'neutral'}
          label={row.is_mandatory ? 'Mandatory' : 'Optional'}
        />
      ),
    },
    {
      key: 'current_proficiency',
      header: 'My level',
      render: (row) =>
        row.current_proficiency !== null
          ? `${row.current_proficiency} / 5`
          : 'Not recorded',
    },
    {
      key: 'matchStatus',
      header: 'Gap status',
      render: (row) => {
        if (row.matchStatus === 'missing') {
          return <StatusBadge status="failed" label="Missing skill" />
        }
        if (row.matchStatus === 'insufficient') {
          return <StatusBadge status="planned" label="Below minimum" />
        }
        return <StatusBadge status="completed" label="Meets requirement" />
      },
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="My Skills"
        description="Read-only record of your skills and how they compare to your planned and active project requirements."
        actions={
          <>
            {gapCount > 0 && (
              <Link to="/employee/training" className="btn btn--primary btn--sm">
                View skill-gap training
              </Link>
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
          </>
        }
      />

      {partialError && <ErrorMessage message={partialError} />}
      {error && (
        <ErrorMessage message={error} onRetry={isLoading ? null : refresh} />
      )}

      {!error && (
        <>
          <section className="allocations-stats" aria-label="Skill summary">
            <StatCard
              title="Recorded skills"
              value={isLoading ? '—' : employeeSkills.length}
              description="Skills on your profile"
            />
            <StatCard
              title="Verified skills"
              value={isLoading ? '—' : verifiedCount}
              description="Confirmed by administrator"
            />
            <StatCard
              title="Project skill gaps"
              value={isLoading ? '—' : gapCount}
              description="Missing or below required proficiency"
            />
          </section>

          <section className="card management-page__card">
            <h2 className="management-page__section-title">
              My recorded skills ({employeeSkills.length})
            </h2>
            <DataTable
              columns={skillColumns}
              data={employeeSkills}
              rowKey="skill_id"
              loading={isLoading}
              emptyTitle="No recorded skills"
              emptyDescription="No skills are currently recorded on your profile."
            />
          </section>

          <section className="card management-page__card">
            <div className="management-page__section-header">
              <div>
                <h2 className="management-page__section-title">
                  Project skill comparison ({requirementComparisons.length})
                </h2>
                <p className="management-page__section-description">
                  Compares your recorded skills against required skills on your
                  planned and active project allocations.
                </p>
              </div>
            </div>
            <DataTable
              columns={comparisonColumns}
              data={requirementComparisons}
              rowKey="row_key"
              loading={isLoading}
              emptyTitle="No active project skill requirements"
              emptyDescription="Skill requirements for your planned or active allocated projects will appear here."
            />
          </section>
        </>
      )}
    </div>
  )
}

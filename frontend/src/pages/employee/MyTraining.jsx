import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getMySkillGapModules } from '../../api/moduleApi'
import { getSkills } from '../../api/skillApi'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { FilterDropdown } from '../../components/common/FilterDropdown'
import { Modal } from '../../components/common/Modal'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchBar } from '../../components/common/SearchBar'
import { StatusBadge } from '../../components/common/StatusBadge'
import '../ManagementPages.css'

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

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString()
}

export function MyTraining() {
  const [modules, setModules] = useState([])
  const [skills, setSkills] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [page, setPage] = useState(1)
  const [viewingModule, setViewingModule] = useState(null)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([getMySkillGapModules(), getSkills()]).then(
      ([modRes, skillRes]) => {
        if (!isCurrent) return

        if (modRes.status === 'fulfilled') {
          setModules(modRes.value)
          setError(null)
        } else {
          setModules([])
          setError(getErrorMessage(modRes.reason))
        }

        if (skillRes.status === 'fulfilled') {
          setSkills(skillRes.value)
        } else {
          setSkills([])
        }

        setIsLoading(false)
      },
    )

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  const skillById = useMemo(
    () => new Map(skills.map((s) => [s.skill_id, s])),
    [skills],
  )

  const filteredModules = useMemo(() => {
    const normalized = search.trim().toLowerCase()
    return modules.filter((mod) => {
      const skillName = skillById.get(mod.skill_id)?.skill_name || ''
      const matchesSearch =
        !normalized ||
        mod.module_name.toLowerCase().includes(normalized) ||
        (mod.description || '').toLowerCase().includes(normalized) ||
        (mod.content || '').toLowerCase().includes(normalized) ||
        skillName.toLowerCase().includes(normalized)
      const matchesSkill =
        !skillFilter || String(mod.skill_id) === String(skillFilter)
      return matchesSearch && matchesSkill
    })
  }, [modules, skillById, search, skillFilter])

  const pageCount = Math.max(1, Math.ceil(filteredModules.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const paginatedModules = filteredModules.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const refresh = () => {
    setIsLoading(true)
    setReloadCount((c) => c + 1)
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
        skillById.get(mod.skill_id)?.skill_name || `Skill #${mod.skill_id}`,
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
      header: 'Content',
      align: 'right',
      render: (mod) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setViewingModule(mod)}
        >
          Read content
        </Button>
      ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="My Training"
        description="Active training modules matched to your skill gaps across planned and active project allocations."
        actions={
          <Link to="/employee/assessments" className="btn btn--secondary btn--sm">
            Go to My Assessments
          </Link>
        }
      />

      <p className="management-page__hint">
        Modules listed below come from GET /modules/my/skill-gaps. Module
        completion tracking is not stored by the backend; complete assigned
        assessments in{' '}
        <Link to="/employee/assessments" className="project-link">
          My Assessments
        </Link>
        .
      </p>

      {error && (
        <ErrorMessage message={error} onRetry={isLoading ? null : refresh} />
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
              placeholder="Search training modules or skills"
              label="Search training modules"
            />
            <FilterDropdown
              label="Skill"
              value={skillFilter}
              options={skills.map((s) => ({
                value: String(s.skill_id),
                label: s.skill_name,
              }))}
              onChange={(value) => {
                setSkillFilter(value)
                setPage(1)
              }}
            />
          </div>
          <div className="management-page__toolbar-actions">
            {(search || skillFilter) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setSkillFilter('')
                  setPage(1)
                }}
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

        {!error && (
          <>
            <DataTable
              columns={columns}
              data={paginatedModules}
              rowKey="module_id"
              loading={isLoading}
              emptyTitle={
                modules.length === 0
                  ? 'No skill-gap training modules'
                  : 'No matching training modules'
              }
              emptyDescription={
                modules.length === 0
                  ? 'You currently have no active training modules matched to project skill gaps.'
                  : 'Try clearing or adjusting your filters.'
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

      {viewingModule && (
        <Modal
          isOpen={Boolean(viewingModule)}
          onClose={() => setViewingModule(null)}
          title={viewingModule.module_name}
          maxWidth="48rem"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setViewingModule(null)}
            >
              Close
            </Button>
          }
        >
          <div className="management-page">
            <dl className="management-page__detail-grid">
              <div>
                <dt>Skill</dt>
                <dd>
                  {skillById.get(viewingModule.skill_id)?.skill_name ||
                    `Skill #${viewingModule.skill_id}`}
                </dd>
              </div>
              <div>
                <dt>Updated</dt>
                <dd>{formatDateTime(viewingModule.updated_at)}</dd>
              </div>
            </dl>
            {viewingModule.description && (
              <div>
                <strong>Description</strong>
                <p className="management-page__hint">
                  {viewingModule.description}
                </p>
              </div>
            )}
            <div className="management-page__module-content">
              {viewingModule.content || 'No module content recorded.'}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

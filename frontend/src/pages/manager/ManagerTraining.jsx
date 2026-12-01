import { useEffect, useMemo, useState } from 'react'
import {
  getActiveAssignments,
  getManagerAssignmentReports,
  getManagerAssignmentSummaries,
} from '../../api/assessmentApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { getActiveModules } from '../../api/moduleApi'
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

export function ManagerTraining() {
  const [activeTab, setActiveTab] = useState('modules')

  const [modules, setModules] = useState([])
  const [skills, setSkills] = useState([])
  const [modulesLoading, setModulesLoading] = useState(true)
  const [modulesError, setModulesError] = useState(null)

  const [assessments, setAssessments] = useState([])
  const [summaries, setSummaries] = useState([])
  const [reports, setReports] = useState([])
  const [assessmentsLoading, setAssessmentsLoading] = useState(true)
  const [assessmentsError, setAssessmentsError] = useState(null)

  const [reloadCount, setReloadCount] = useState(0)

  const [moduleSearch, setModuleSearch] = useState('')
  const [skillFilter, setSkillFilter] = useState('')
  const [modulePage, setModulePage] = useState(1)
  const [viewingModule, setViewingModule] = useState(null)

  const [assessmentSearch, setAssessmentSearch] = useState('')
  const [reportPage, setReportPage] = useState(1)

  useEffect(() => {
    let isCurrent = true

    Promise.allSettled([getActiveModules(), getSkills()]).then(
      ([modRes, skillRes]) => {
        if (!isCurrent) return
        if (modRes.status === 'fulfilled') {
          setModules(modRes.value)
          setModulesError(null)
        } else {
          setModules([])
          setModulesError(getErrorMessage(modRes.reason))
        }

        if (skillRes.status === 'fulfilled') {
          setSkills(skillRes.value)
        } else {
          setSkills([])
        }
        setModulesLoading(false)
      },
    )

    Promise.allSettled([
      getActiveAssignments(),
      getManagerAssignmentSummaries(),
      getManagerAssignmentReports(),
    ]).then(([assignRes, summaryRes, reportRes]) => {
      if (!isCurrent) return
      const errs = []

      if (assignRes.status === 'fulfilled') {
        setAssessments(assignRes.value)
      } else {
        setAssessments([])
        errs.push(getErrorMessage(assignRes.reason))
      }

      if (summaryRes.status === 'fulfilled') {
        setSummaries(summaryRes.value)
      } else {
        setSummaries([])
        errs.push(getErrorMessage(summaryRes.reason))
      }

      if (reportRes.status === 'fulfilled') {
        const flattened = reportRes.value.flatMap((report) =>
          report.employee_assignments.map((ea) => ({
            employee_assignment_id: ea.employee_assignment_id,
            employee_name: ea.employee.name,
            employee_email: ea.employee.email,
            assignment_title: report.title,
            status: ea.status,
            score: ea.score,
            result: ea.result,
            assigned_at: ea.assigned_at,
            submitted_at: ea.submitted_at,
          })),
        )
        setReports(flattened)
      } else {
        setReports([])
        errs.push(getErrorMessage(reportRes.reason))
      }

      setAssessmentsError(errs.length > 0 ? errs.join(' ') : null)
      setAssessmentsLoading(false)
    })

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  const skillNameById = useMemo(
    () => new Map(skills.map((s) => [s.skill_id, s.skill_name])),
    [skills],
  )

  const filteredModules = useMemo(() => {
    const normalized = moduleSearch.trim().toLowerCase()
    return modules.filter((mod) => {
      const skillName = skillNameById.get(mod.skill_id) || ''
      const matchesSearch =
        !normalized ||
        mod.module_name.toLowerCase().includes(normalized) ||
        (mod.description || '').toLowerCase().includes(normalized) ||
        skillName.toLowerCase().includes(normalized)
      const matchesSkill =
        !skillFilter || String(mod.skill_id) === String(skillFilter)
      return matchesSearch && matchesSkill
    })
  }, [modules, skillNameById, moduleSearch, skillFilter])

  const modulePageCount = Math.max(
    1,
    Math.ceil(filteredModules.length / PAGE_SIZE),
  )
  const currentModulePage = Math.min(modulePage, modulePageCount)
  const paginatedModules = filteredModules.slice(
    (currentModulePage - 1) * PAGE_SIZE,
    currentModulePage * PAGE_SIZE,
  )

  const filteredAssessments = useMemo(() => {
    const normalized = assessmentSearch.trim().toLowerCase()
    if (!normalized) return assessments
    return assessments.filter(
      (item) =>
        item.title.toLowerCase().includes(normalized) ||
        (item.description || '').toLowerCase().includes(normalized),
    )
  }, [assessments, assessmentSearch])

  const reportPageCount = Math.max(1, Math.ceil(reports.length / PAGE_SIZE))
  const currentReportPage = Math.min(reportPage, reportPageCount)
  const paginatedReports = reports.slice(
    (currentReportPage - 1) * PAGE_SIZE,
    currentReportPage * PAGE_SIZE,
  )

  const refresh = () => {
    setModulesLoading(true)
    setAssessmentsLoading(true)
    setReloadCount((c) => c + 1)
  }

  return (
    <div className="management-page">
      <PageHeader
        title="Training & Assessments"
        description="View active training modules, active assessments, and scoped team assessment reports."
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={refresh}
            loading={modulesLoading || assessmentsLoading}
          >
            Refresh
          </Button>
        }
      />

      <div
        className="management-page__tabs"
        role="tablist"
        aria-label="Manager training sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'modules'}
          className={`management-page__tab${activeTab === 'modules' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('modules')}
        >
          Active Training Modules
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'assessments'}
          className={`management-page__tab${activeTab === 'assessments' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('assessments')}
        >
          Active Assessments
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reports'}
          className={`management-page__tab${activeTab === 'reports' ? ' management-page__tab--active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          Team Assessment Reports
        </button>
      </div>

      {activeTab === 'modules' && (
        <section className="card management-page__card">
          {modulesError && (
            <ErrorMessage
              message={modulesError}
              onRetry={modulesLoading ? null : refresh}
            />
          )}

          <div className="management-page__toolbar">
            <div className="management-page__filters">
              <SearchBar
                value={moduleSearch}
                onChange={(value) => {
                  setModuleSearch(value)
                  setModulePage(1)
                }}
                placeholder="Search active modules"
                label="Search active modules"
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
                  setModulePage(1)
                }}
              />
            </div>
          </div>

          {!modulesError && (
            <>
              <DataTable
                columns={[
                  {
                    key: 'module_name',
                    header: 'Module',
                    render: (mod) => (
                      <div>
                        <strong>{mod.module_name}</strong>
                        {mod.description && (
                          <span className="management-page__subtext">
                            {mod.description}
                          </span>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'skill_id',
                    header: 'Skill',
                    render: (mod) =>
                      skillNameById.get(mod.skill_id) ||
                      `Skill #${mod.skill_id}`,
                  },
                  {
                    key: 'is_active',
                    header: 'Status',
                    render: () => <StatusBadge status="active" label="Active" />,
                  },
                  {
                    key: 'actions',
                    header: 'Actions',
                    align: 'right',
                    render: (mod) => (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setViewingModule(mod)}
                      >
                        View content
                      </Button>
                    ),
                  },
                ]}
                data={paginatedModules}
                rowKey="module_id"
                loading={modulesLoading}
                emptyTitle="No active training modules"
                emptyDescription="Active training modules will appear here."
              />

              {!modulesLoading && filteredModules.length > 0 && (
                <div className="management-page__pagination">
                  <p>
                    Showing {(currentModulePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(
                      currentModulePage * PAGE_SIZE,
                      filteredModules.length,
                    )}{' '}
                    of {filteredModules.length} modules
                  </p>
                  {modulePageCount > 1 && (
                    <div className="management-page__pagination-controls">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={currentModulePage === 1}
                        onClick={() => setModulePage(currentModulePage - 1)}
                      >
                        Previous
                      </Button>
                      <span>
                        Page {currentModulePage} of {modulePageCount}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={currentModulePage === modulePageCount}
                        onClick={() => setModulePage(currentModulePage + 1)}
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
      )}

      {activeTab === 'assessments' && (
        <section className="card management-page__card">
          {assessmentsError && (
            <ErrorMessage
              message={assessmentsError}
              onRetry={assessmentsLoading ? null : refresh}
            />
          )}

          <div className="management-page__toolbar">
            <div className="management-page__filters">
              <SearchBar
                value={assessmentSearch}
                onChange={setAssessmentSearch}
                placeholder="Search active assessments"
                label="Search active assessments"
              />
            </div>
          </div>

          <DataTable
            columns={[
              {
                key: 'title',
                header: 'Assessment',
                render: (item) => (
                  <div>
                    <strong>{item.title}</strong>
                    {item.description && (
                      <span className="management-page__subtext">
                        {item.description}
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'pass_percentage',
                header: 'Pass %',
                render: (item) => `${item.pass_percentage}%`,
              },
              {
                key: 'is_active',
                header: 'Status',
                render: () => <StatusBadge status="active" label="Active" />,
              },
              {
                key: 'updated_at',
                header: 'Updated',
                render: (item) => formatDateTime(item.updated_at),
              },
            ]}
            data={filteredAssessments}
            rowKey="assignment_id"
            loading={assessmentsLoading}
            emptyTitle="No active assessments"
            emptyDescription="Active assessments will appear here."
          />
        </section>
      )}

      {activeTab === 'reports' && (
        <>
          {assessmentsError && (
            <ErrorMessage
              message={assessmentsError}
              onRetry={assessmentsLoading ? null : refresh}
            />
          )}

          <section className="card management-page__card">
            <h2 className="management-page__section-title">
              Scoped assessment summaries
            </h2>
            <DataTable
              columns={[
                { key: 'title', header: 'Assessment' },
                { key: 'total_count', header: 'Total' },
                { key: 'assigned_count', header: 'Assigned' },
                { key: 'submitted_count', header: 'Submitted' },
                { key: 'passed_count', header: 'Passed' },
                { key: 'failed_count', header: 'Failed' },
              ]}
              data={summaries}
              rowKey="assignment_id"
              loading={assessmentsLoading}
              emptyTitle="No assessment summaries"
              emptyDescription="Summaries for employees in your scope will appear here."
            />
          </section>

          <section className="card management-page__card">
            <h2 className="management-page__section-title">
              Team assessment results
            </h2>
            <DataTable
              columns={[
                {
                  key: 'employee_name',
                  header: 'Employee',
                  render: (row) => (
                    <div>
                      <strong>{row.employee_name}</strong>
                      <span className="management-page__subtext">
                        {row.employee_email}
                      </span>
                    </div>
                  ),
                },
                { key: 'assignment_title', header: 'Assessment' },
                {
                  key: 'status',
                  header: 'Status',
                  render: (row) => <StatusBadge status={row.status} />,
                },
                {
                  key: 'score',
                  header: 'Score',
                  render: (row) =>
                    row.score !== null && row.score !== undefined
                      ? `${Number(row.score)}%`
                      : '—',
                },
                {
                  key: 'result',
                  header: 'Result',
                  render: (row) =>
                    row.result ? <StatusBadge status={row.result} /> : '—',
                },
                {
                  key: 'submitted_at',
                  header: 'Submitted at',
                  render: (row) => formatDateTime(row.submitted_at),
                },
              ]}
              data={paginatedReports}
              rowKey="employee_assignment_id"
              loading={assessmentsLoading}
              emptyTitle="No team assessment results"
              emptyDescription="Assessment results for employees in your scope will appear here."
            />

            {!assessmentsLoading && reports.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentReportPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentReportPage * PAGE_SIZE, reports.length)} of{' '}
                  {reports.length} records
                </p>
                {reportPageCount > 1 && (
                  <div className="management-page__pagination-controls">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentReportPage === 1}
                      onClick={() => setReportPage(currentReportPage - 1)}
                    >
                      Previous
                    </Button>
                    <span>
                      Page {currentReportPage} of {reportPageCount}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={currentReportPage === reportPageCount}
                      onClick={() => setReportPage(currentReportPage + 1)}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {viewingModule && (
        <Modal
          isOpen={Boolean(viewingModule)}
          onClose={() => setViewingModule(null)}
          title={viewingModule.module_name}
          maxWidth="44rem"
        >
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
                <StatusBadge status="active" label="Active" />
              </dd>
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
        </Modal>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import {
  getMyAssignmentQuestions,
  getMyAssignmentResult,
  getMyAssignments,
  submitMyAssignment,
} from '../../api/assessmentApi'
import { Button } from '../../components/common/Button'
import { DataTable } from '../../components/common/DataTable'
import { EmptyState } from '../../components/common/EmptyState'
import { ErrorMessage } from '../../components/common/ErrorMessage'
import { FilterDropdown } from '../../components/common/FilterDropdown'
import { Loader } from '../../components/common/Loader'
import { Modal } from '../../components/common/Modal'
import { PageHeader } from '../../components/common/PageHeader'
import { SearchBar } from '../../components/common/SearchBar'
import { StatCard } from '../../components/common/StatCard'
import { StatusBadge } from '../../components/common/StatusBadge'
import '../ManagementPages.css'

const PAGE_SIZE = 10
const STATUS_OPTIONS = [
  { value: 'assigned', label: 'Pending (assigned)' },
  { value: 'submitted', label: 'Submitted' },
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

export function MyAssessments() {
  const [assignments, setAssignments] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)

  const [activeAttempt, setActiveAttempt] = useState(null)
  const [questions, setQuestions] = useState([])
  const [questionsLoading, setQuestionsLoading] = useState(false)
  const [questionsError, setQuestionsError] = useState(null)
  const [answers, setAnswers] = useState({})
  const [submitError, setSubmitError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const [resultModalItem, setResultModalItem] = useState(null)
  const [resultDetail, setResultDetail] = useState(null)
  const [resultLoading, setResultLoading] = useState(false)
  const [resultError, setResultError] = useState(null)

  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    let isCurrent = true

    getMyAssignments()
      .then((data) => {
        if (!isCurrent) return
        setAssignments(data)
        setListError(null)
        setIsLoading(false)
      })
      .catch((error) => {
        if (!isCurrent) return
        setAssignments([])
        setListError(getErrorMessage(error))
        setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [reloadCount])

  const metrics = useMemo(() => {
    const pending = assignments.filter((a) => a.status === 'assigned').length
    const submitted = assignments.filter((a) => a.status === 'submitted').length
    const passed = assignments.filter((a) => a.result === 'passed').length
    return { total: assignments.length, pending, submitted, passed }
  }, [assignments])

  const filteredAssignments = useMemo(() => {
    const normalized = search.trim().toLowerCase()
    return assignments.filter((item) => {
      const matchesSearch =
        !normalized ||
        item.assignment.title.toLowerCase().includes(normalized) ||
        (item.assignment.description || '').toLowerCase().includes(normalized)
      const matchesStatus = !statusFilter || item.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [assignments, search, statusFilter])

  const pageCount = Math.max(
    1,
    Math.ceil(filteredAssignments.length / PAGE_SIZE),
  )
  const currentPage = Math.min(page, pageCount)
  const paginatedAssignments = filteredAssignments.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  const refresh = () => {
    setIsLoading(true)
    setReloadCount((c) => c + 1)
  }

  const handleStartAssessment = async (item) => {
    if (item.status !== 'assigned') return
    setActiveAttempt(item)
    setQuestions([])
    setAnswers({})
    setQuestionsError(null)
    setSubmitError(null)
    setSuccessMessage(null)
    setQuestionsLoading(true)

    try {
      const loadedQuestions = await getMyAssignmentQuestions(
        item.employee_assignment_id,
      )
      setQuestions(loadedQuestions)
    } catch (error) {
      setQuestionsError(getErrorMessage(error))
    } finally {
      setQuestionsLoading(false)
    }
  }

  const closeAttemptModal = () => {
    if (isSubmitting) return
    setActiveAttempt(null)
    setQuestions([])
    setAnswers({})
    setQuestionsError(null)
    setSubmitError(null)
  }

  const handleSelectChoice = (questionId, choiceId) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: choiceId,
    }))
    setSubmitError(null)
  }

  const answeredCount = questions.filter((q) => Boolean(answers[q.question_id]))
    .length
  const allAnswered =
    questions.length > 0 && answeredCount === questions.length

  const handleSubmitAttempt = async (event) => {
    event.preventDefault()
    if (!activeAttempt) return

    if (!allAnswered) {
      setSubmitError(
        `Please select an answer for all ${questions.length} question(s) before submitting.`,
      )
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const result = await submitMyAssignment(
        activeAttempt.employee_assignment_id,
        answers,
      )
      const submittedItem = activeAttempt
      setActiveAttempt(null)
      setQuestions([])
      setAnswers({})
      setSuccessMessage(
        `Assessment "${submittedItem.assignment.title}" submitted: ${result.score}% (${result.result}).`,
      )
      setResultModalItem(submittedItem)
      setResultDetail(result)
      setResultLoading(false)
      setResultError(null)
      refresh()
    } catch (error) {
      setSubmitError(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleViewResult = async (item) => {
    setResultModalItem(item)
    setResultDetail(null)
    setResultError(null)
    setResultLoading(true)

    try {
      const result = await getMyAssignmentResult(item.employee_assignment_id)
      setResultDetail(result)
    } catch (error) {
      setResultError(getErrorMessage(error))
    } finally {
      setResultLoading(false)
    }
  }

  const columns = [
    {
      key: 'title',
      header: 'Assessment',
      render: (item) => (
        <div>
          <strong>{item.assignment.title}</strong>
          {item.assignment.description && (
            <span className="management-page__subtext">
              {item.assignment.description}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'pass_percentage',
      header: 'Pass %',
      render: (item) => `${item.assignment.pass_percentage}%`,
    },
    {
      key: 'assigned_at',
      header: 'Assigned',
      render: (item) => formatDateTime(item.assigned_at),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: 'score',
      header: 'Score / Result',
      render: (item) => {
        if (item.status !== 'submitted') {
          return <span className="management-page__subtext">Pending</span>
        }
        return (
          <div className="management-page__toolbar-actions">
            <span>{item.score !== null ? `${item.score}%` : '—'}</span>
            {item.result && <StatusBadge status={item.result} />}
          </div>
        )
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) =>
        item.status === 'assigned' ? (
          <Button
            size="sm"
            onClick={() => handleStartAssessment(item)}
          >
            Start assessment
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => handleViewResult(item)}
          >
            View result
          </Button>
        ),
    },
  ]

  return (
    <div className="management-page">
      <PageHeader
        title="My Assessments"
        description="Complete pending assessments and review submitted scores and pass/fail results."
        actions={
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={refresh}
            loading={isLoading}
          >
            Refresh
          </Button>
        }
      />

      {successMessage && (
        <p className="alert alert--success" role="status">
          {successMessage}
        </p>
      )}
      {listError && (
        <ErrorMessage
          message={listError}
          onRetry={isLoading ? null : refresh}
        />
      )}

      {!listError && (
        <>
          <section className="allocations-stats" aria-label="Assessment summary">
            <StatCard
              title="Assigned total"
              value={isLoading ? '—' : metrics.total}
              description="Assessments allocated to you"
            />
            <StatCard
              title="Pending"
              value={isLoading ? '—' : metrics.pending}
              description="Ready to complete"
            />
            <StatCard
              title="Submitted"
              value={isLoading ? '—' : metrics.submitted}
              description="Single-attempt completed"
            />
            <StatCard
              title="Passed"
              value={isLoading ? '—' : metrics.passed}
              description="Met pass threshold"
            />
          </section>

          <section className="card management-page__card">
            <div className="management-page__toolbar">
              <div className="management-page__filters">
                <SearchBar
                  value={search}
                  onChange={(value) => {
                    setSearch(value)
                    setPage(1)
                  }}
                  placeholder="Search assessments"
                  label="Search my assessments"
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
              </div>
              {(search || statusFilter) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch('')
                    setStatusFilter('')
                    setPage(1)
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>

            <DataTable
              columns={columns}
              data={paginatedAssignments}
              rowKey="employee_assignment_id"
              loading={isLoading}
              emptyTitle={
                assignments.length === 0
                  ? 'No assessments assigned'
                  : 'No matching assessments'
              }
              emptyDescription={
                assignments.length === 0
                  ? 'Assessments allocated to you will appear here.'
                  : 'Try adjusting your search or status filter.'
              }
            />

            {!isLoading && filteredAssignments.length > 0 && (
              <div className="management-page__pagination">
                <p>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(
                    currentPage * PAGE_SIZE,
                    filteredAssignments.length,
                  )}{' '}
                  of {filteredAssignments.length} assessments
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
          </section>
        </>
      )}

      {activeAttempt && (
        <Modal
          isOpen={Boolean(activeAttempt)}
          onClose={closeAttemptModal}
          title={activeAttempt.assignment.title}
          maxWidth="52rem"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={closeAttemptModal}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
          }
        >
          <div className="management-page">
            {activeAttempt.assignment.description && (
              <p className="management-page__hint">
                {activeAttempt.assignment.description}
              </p>
            )}
            <p className="management-page__hint">
              Pass mark: {activeAttempt.assignment.pass_percentage}%. Only one
              submission attempt is permitted.
            </p>

            {questionsLoading ? (
              <div className="data-table-state">
                <Loader size="md" label="Loading questions" />
                <p className="data-table-state__text">
                  Loading assessment questions...
                </p>
              </div>
            ) : questionsError ? (
              <ErrorMessage message={questionsError} />
            ) : questions.length === 0 ? (
              <EmptyState
                title="No questions available"
                description="This assessment currently has no questions."
              />
            ) : (
              <form className="management-page__form" onSubmit={handleSubmitAttempt}>
                {submitError && <ErrorMessage message={submitError} />}

                <p className="management-page__hint">
                  Answered {answeredCount} of {questions.length} question(s).
                </p>

                {questions.map((question, index) => (
                  <fieldset
                    key={question.question_id}
                    className="card management-page__card"
                  >
                    <legend className="management-page__section-title">
                      Question {question.question_order || index + 1} (
                      {question.marks} mark{question.marks === 1 ? '' : 's'})
                    </legend>
                    <p>{question.question_text}</p>
                    <ul className="management-page__choice-list">
                      {question.choices.map((choice) => (
                        <li key={choice.choice_id}>
                          <label className="management-page__checkbox">
                            <input
                              type="radio"
                              name={`question-${question.question_id}`}
                              value={choice.choice_id}
                              checked={
                                answers[question.question_id] === choice.choice_id
                              }
                              onChange={() =>
                                handleSelectChoice(
                                  question.question_id,
                                  choice.choice_id,
                                )
                              }
                              disabled={isSubmitting}
                            />
                            <span>{choice.choice_text}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </fieldset>
                ))}

                <Button
                  type="submit"
                  loading={isSubmitting}
                  disabled={!allAnswered}
                  fullWidth
                >
                  Submit assessment
                </Button>
              </form>
            )}
          </div>
        </Modal>
      )}

      {resultModalItem && (
        <Modal
          isOpen={Boolean(resultModalItem)}
          onClose={() => {
            setResultModalItem(null)
            setResultDetail(null)
            setResultError(null)
          }}
          title={`Assessment result: ${resultModalItem.assignment.title}`}
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setResultModalItem(null)
                setResultDetail(null)
                setResultError(null)
              }}
            >
              Close
            </Button>
          }
        >
          {resultLoading ? (
            <div className="data-table-state">
              <Loader size="md" label="Loading assessment result" />
              <p className="data-table-state__text">Loading result...</p>
            </div>
          ) : resultError ? (
            <ErrorMessage message={resultError} />
          ) : (
            resultDetail && (
              <div className="management-page">
                <dl className="management-page__detail-grid">
                  <div>
                    <dt>Score</dt>
                    <dd>
                      <strong>{resultDetail.score}%</strong>
                    </dd>
                  </div>
                  <div>
                    <dt>Result</dt>
                    <dd>
                      <StatusBadge status={resultDetail.result} />
                    </dd>
                  </div>
                  <div>
                    <dt>Pass threshold</dt>
                    <dd>{resultModalItem.assignment.pass_percentage}%</dd>
                  </div>
                  <div>
                    <dt>Submitted at</dt>
                    <dd>{formatDateTime(resultDetail.submitted_at)}</dd>
                  </div>
                </dl>
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  )
}

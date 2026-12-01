import { useCallback, useEffect, useState } from 'react'
import {
  addAssignmentQuestion,
  deleteAssignmentQuestion,
  getAssignmentQuestions,
  updateAssignmentQuestion,
  updateQuestionChoice,
} from '../../api/assessmentApi'
import { extractApiErrorMessage } from '../../api/axiosInstance'
import { Button } from '../common/Button'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { EmptyState } from '../common/EmptyState'
import { ErrorMessage } from '../common/ErrorMessage'
import { Input } from '../common/Input'
import { Loader } from '../common/Loader'
import { Modal } from '../common/Modal'
import { StatusBadge } from '../common/StatusBadge'

function getErrorMessage(error) {
  if (typeof error?.userMessage === 'string') {
    return error.userMessage
  }
  if (error instanceof Error) {
    return error.message
  }
  return extractApiErrorMessage(error)
}

function QuestionForm({
  question = null,
  defaultOrder = 1,
  onSubmit,
  submitting,
  error,
}) {
  const isEditing = Boolean(question)
  const [questionText, setQuestionText] = useState(question?.question_text || '')
  const [questionOrder, setQuestionOrder] = useState(
    String(question?.question_order ?? defaultOrder),
  )
  const [marks, setMarks] = useState(String(question?.marks ?? 1))
  const [choices, setChoices] = useState(() => {
    if (question?.choices?.length === 4) {
      return question.choices.map((c) => ({
        choice_id: c.choice_id,
        choice_order: c.choice_order,
        choice_text: c.choice_text,
        is_correct: c.is_correct,
      }))
    }
    return [1, 2, 3, 4].map((order) => ({
      choice_order: order,
      choice_text: '',
      is_correct: order === 1,
    }))
  })
  const [validationError, setValidationError] = useState('')

  const handleChoiceTextChange = (order, text) => {
    setChoices((current) =>
      current.map((item) =>
        item.choice_order === order ? { ...item, choice_text: text } : item,
      ),
    )
    setValidationError('')
  }

  const handleCorrectChoiceChange = (order) => {
    setChoices((current) =>
      current.map((item) => ({
        ...item,
        is_correct: item.choice_order === order,
      })),
    )
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const trimmedText = questionText.trim()
    const parsedOrder = Number(questionOrder)
    const parsedMarks = Number(marks)

    if (!trimmedText) {
      setValidationError('Question text is required.')
      return
    }
    if (!Number.isInteger(parsedOrder) || parsedOrder <= 0) {
      setValidationError('Question order must be a positive integer.')
      return
    }
    if (!Number.isInteger(parsedMarks) || parsedMarks <= 0) {
      setValidationError('Marks must be a positive integer.')
      return
    }
    if (choices.some((c) => !c.choice_text.trim())) {
      setValidationError('All four answer choices must have text.')
      return
    }
    if (!isEditing && choices.filter((c) => c.is_correct).length !== 1) {
      setValidationError('Select exactly one correct choice.')
      return
    }

    setValidationError('')
    onSubmit({
      question_text: trimmedText,
      question_order: parsedOrder,
      marks: parsedMarks,
      choices: choices.map((c) => ({
        ...(c.choice_id ? { choice_id: c.choice_id } : {}),
        choice_order: c.choice_order,
        choice_text: c.choice_text.trim(),
        is_correct: c.is_correct,
      })),
    })
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}

      <div className="field-group">
        <label className="field-label" htmlFor="question-text-input">
          Question text
        </label>
        <textarea
          id="question-text-input"
          className="field-input management-page__textarea"
          value={questionText}
          onChange={(event) => {
            setQuestionText(event.target.value)
            setValidationError('')
          }}
          placeholder="Enter the assessment question"
          required
        />
      </div>

      <div className="management-page__form-grid">
        <Input
          label="Question order"
          name="question_order"
          type="number"
          value={questionOrder}
          onChange={(event) => {
            setQuestionOrder(event.target.value)
            setValidationError('')
          }}
          min="1"
          required
        />
        <Input
          label="Marks"
          name="marks"
          type="number"
          value={marks}
          onChange={(event) => {
            setMarks(event.target.value)
            setValidationError('')
          }}
          min="1"
          required
        />
      </div>

      <div className="field-group">
        <span className="field-label">
          Answer choices {isEditing ? '(text editable while unallocated)' : '(select 1 correct)'}
        </span>
        <div className="management-page__choice-list">
          {choices.map((choice) => (
            <div
              key={choice.choice_order}
              className="management-page__choice-row"
            >
              <input
                type="radio"
                name="correct_choice"
                checked={choice.is_correct}
                onChange={() => handleCorrectChoiceChange(choice.choice_order)}
                disabled={isEditing}
                aria-label={`Mark choice ${choice.choice_order} as correct`}
              />
              <input
                type="text"
                className="field-input"
                value={choice.choice_text}
                onChange={(event) =>
                  handleChoiceTextChange(
                    choice.choice_order,
                    event.target.value,
                  )
                }
                placeholder={`Choice ${choice.choice_order}`}
                required
              />
              <span className="management-page__subtext">
                {choice.is_correct ? 'Correct' : `#${choice.choice_order}`}
              </span>
            </div>
          ))}
        </div>
        {isEditing && (
          <p className="field-hint">
            To change which choice is marked correct on an unallocated question,
            delete and re-add the question.
          </p>
        )}
      </div>

      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}

      <Button type="submit" loading={submitting} fullWidth>
        {isEditing ? 'Save question' : 'Add question'}
      </Button>
    </form>
  )
}

export function AssessmentQuestionsModal({
  assignment,
  isOpen,
  onClose,
}) {
  const [questions, setQuestions] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadCount, setReloadCount] = useState(0)

  const [formOpen, setFormOpen] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [questionToDelete, setQuestionToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [operationError, setOperationError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  const assignmentId = assignment?.assignment_id

  useEffect(() => {
    if (!isOpen || !assignmentId) return undefined
    let isCurrent = true
    getAssignmentQuestions(assignmentId)
      .then((result) => {
        if (isCurrent) {
          setQuestions(result)
          setLoadError(null)
        }
      })
      .catch((error) => {
        if (isCurrent) {
          setLoadError(getErrorMessage(error))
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
  }, [isOpen, assignmentId, reloadCount])

  const refreshQuestions = useCallback(() => {
    setIsLoading(true)
    setLoadError(null)
    setReloadCount((count) => count + 1)
  }, [])

  const handleSaveQuestion = async (payload) => {
    if (!assignmentId) return
    setIsSaving(true)
    setFormError(null)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      if (editingQuestion) {
        const questionUpdates = {}
        if (payload.question_text !== editingQuestion.question_text) {
          questionUpdates.question_text = payload.question_text
        }
        if (payload.question_order !== editingQuestion.question_order) {
          questionUpdates.question_order = payload.question_order
        }
        if (payload.marks !== editingQuestion.marks) {
          questionUpdates.marks = payload.marks
        }

        if (Object.keys(questionUpdates).length > 0) {
          await updateAssignmentQuestion(
            assignmentId,
            editingQuestion.question_id,
            questionUpdates,
          )
        }

        const originalChoicesById = new Map(
          editingQuestion.choices.map((c) => [c.choice_id, c]),
        )
        const choiceUpdates = payload.choices.filter((c) => {
          const orig = originalChoicesById.get(c.choice_id)
          return orig && orig.choice_text !== c.choice_text
        })

        if (choiceUpdates.length > 0) {
          await Promise.all(
            choiceUpdates.map((c) =>
              updateQuestionChoice(
                assignmentId,
                editingQuestion.question_id,
                c.choice_id,
                { choice_text: c.choice_text },
              ),
            ),
          )
        }

        setSuccessMessage('Question updated.')
      } else {
        await addAssignmentQuestion(assignmentId, payload)
        setSuccessMessage('Question added.')
      }

      setFormOpen(false)
      setEditingQuestion(null)
      refreshQuestions()
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteQuestion = async () => {
    if (!assignmentId || !questionToDelete) return
    setIsDeleting(true)
    setOperationError(null)
    setSuccessMessage(null)

    try {
      await deleteAssignmentQuestion(assignmentId, questionToDelete.question_id)
      setSuccessMessage('Question deleted.')
      setQuestionToDelete(null)
      refreshQuestions()
    } catch (error) {
      setOperationError(getErrorMessage(error))
      setQuestionToDelete(null)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          assignment
            ? `Questions: ${assignment.title}`
            : 'Assessment questions'
        }
        maxWidth="52rem"
      >
        <div className="management-page">
          <div className="management-page__section-header">
            <p className="management-page__section-description">
              Questions and choices can only be modified while the assessment
              has no employee allocations.
            </p>
            <Button
              size="sm"
              onClick={() => {
                setEditingQuestion(null)
                setFormError(null)
                setOperationError(null)
                setSuccessMessage(null)
                setFormOpen(true)
              }}
              disabled={!assignment?.is_active}
            >
              Add question
            </Button>
          </div>

          {!assignment?.is_active && (
            <p className="field-hint">
              Activate this assessment before adding new questions.
            </p>
          )}

          {successMessage && (
            <p className="alert alert--success" role="status">
              {successMessage}
            </p>
          )}
          {operationError && <ErrorMessage message={operationError} />}
          {loadError && (
            <ErrorMessage
              message={loadError}
              onRetry={isLoading ? null : refreshQuestions}
            />
          )}

          {isLoading ? (
            <div className="data-table-state">
              <Loader size="md" label="Loading questions" />
              <p className="data-table-state__text">Loading questions...</p>
            </div>
          ) : !loadError && questions.length === 0 ? (
            <EmptyState
              title="No questions yet"
              description="Add at least one 4-choice question before allocating this assessment."
            />
          ) : (
            questions.map((question) => (
              <div
                key={question.question_id}
                className="card management-page__card"
              >
                <div className="management-page__section-header">
                  <div>
                    <strong>
                      Q{question.question_order}. {question.question_text}
                    </strong>
                    <span className="management-page__subtext">
                      Marks: {question.marks}
                    </span>
                  </div>
                  <div className="management-page__actions">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setEditingQuestion(question)
                        setFormError(null)
                        setFormOpen(true)
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setOperationError(null)
                        setSuccessMessage(null)
                        setQuestionToDelete(question)
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                <ul className="management-page__choice-list">
                  {question.choices.map((choice) => (
                    <li
                      key={choice.choice_id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                      }}
                    >
                      <span>
                        {choice.choice_order}. {choice.choice_text}
                      </span>
                      {choice.is_correct && (
                        <StatusBadge status="verified" label="Correct" />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      </Modal>

      {formOpen && (
        <Modal
          isOpen={formOpen}
          onClose={() => {
            if (!isSaving) {
              setFormOpen(false)
              setEditingQuestion(null)
            }
          }}
          title={editingQuestion ? 'Edit question' : 'Add question'}
          maxWidth="42rem"
          footer={
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={isSaving}
            >
              Cancel
            </Button>
          }
        >
          <QuestionForm
            key={editingQuestion?.question_id || 'new-question'}
            question={editingQuestion}
            defaultOrder={questions.length + 1}
            onSubmit={handleSaveQuestion}
            submitting={isSaving}
            error={formError}
          />
        </Modal>
      )}

      {questionToDelete && (
        <ConfirmDialog
          isOpen={Boolean(questionToDelete)}
          onClose={() => {
            if (!isDeleting) setQuestionToDelete(null)
          }}
          onConfirm={handleDeleteQuestion}
          title="Delete question?"
          message={`Delete question #${questionToDelete.question_order}? This only succeeds if the assessment has not been allocated.`}
          confirmLabel="Delete question"
          loading={isDeleting}
        />
      )}
    </>
  )
}

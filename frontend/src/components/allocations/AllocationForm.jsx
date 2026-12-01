import { useState } from 'react'
import { Button } from '../common/Button'
import { ErrorMessage } from '../common/ErrorMessage'
import { Input } from '../common/Input'

export function AllocationForm({
  allocation = null,
  employees = [],
  projects = [],
  onSubmit,
  submitting,
  error,
}) {
  const isEditing = Boolean(allocation)
  const [employeeId, setEmployeeId] = useState(allocation?.employee_id || '')
  const [projectId, setProjectId] = useState(allocation?.project_id || '')
  const [percentage, setPercentage] = useState(
    allocation ? String(Number(allocation.allocation_percentage)) : '50',
  )
  const [startDate, setStartDate] = useState(allocation?.start_date || '')
  const [endDate, setEndDate] = useState(allocation?.end_date || '')
  const [validationError, setValidationError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()
    const numericPercentage = Number(percentage)

    if (!isEditing && (!employeeId || !projectId)) {
      setValidationError('Select both an employee and a project.')
      return
    }

    if (
      !Number.isFinite(numericPercentage) ||
      numericPercentage <= 0 ||
      numericPercentage > 100
    ) {
      setValidationError(
        'Allocation percentage must be greater than 0 and at most 100.',
      )
      return
    }

    if (!startDate || !endDate) {
      setValidationError('Both start date and end date are required.')
      return
    }

    if (endDate < startDate) {
      setValidationError('End date must be on or after start date.')
      return
    }

    setValidationError('')
    if (isEditing) {
      onSubmit({
        allocation_percentage: Number(numericPercentage.toFixed(2)),
        start_date: startDate,
        end_date: endDate,
      })
    } else {
      onSubmit({
        employee_id: employeeId,
        project_id: projectId,
        allocation_percentage: Number(numericPercentage.toFixed(2)),
        start_date: startDate,
        end_date: endDate,
      })
    }
  }

  return (
    <form className="management-page__form" onSubmit={handleSubmit}>
      {error && <ErrorMessage message={error} />}

      {!isEditing && (
        <>
          <div className="field-group">
            <label className="field-label" htmlFor="allocation-employee">
              Employee
            </label>
            <select
              id="allocation-employee"
              className="field-input management-page__select"
              value={employeeId}
              onChange={(event) => {
                setEmployeeId(event.target.value)
                setValidationError('')
              }}
              required
            >
              <option value="">Select an employee</option>
              {employees.map((employee) => (
                <option key={employee.employee_id} value={employee.employee_id}>
                  {employee.name} ({employee.email})
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="allocation-project">
              Project
            </label>
            <select
              id="allocation-project"
              className="field-input management-page__select"
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value)
                setValidationError('')
              }}
              required
            >
              <option value="">Select a project</option>
              {projects.map((project) => (
                <option key={project.project_id} value={project.project_id}>
                  {project.project_name} ({project.status})
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      <Input
        label="Allocation percentage (%)"
        name="allocation_percentage"
        type="number"
        value={percentage}
        onChange={(event) => {
          setPercentage(event.target.value)
          setValidationError('')
        }}
        min="0.01"
        max="100"
        step="0.01"
        required
      />

      <div className="management-page__form-grid">
        <Input
          label="Start date"
          name="start_date"
          type="date"
          value={startDate}
          onChange={(event) => {
            setStartDate(event.target.value)
            setValidationError('')
          }}
          required
        />
        <Input
          label="End date"
          name="end_date"
          type="date"
          value={endDate}
          onChange={(event) => {
            setEndDate(event.target.value)
            setValidationError('')
          }}
          required
        />
      </div>

      {validationError && (
        <p className="field-error" role="alert">
          {validationError}
        </p>
      )}

      <Button type="submit" loading={submitting} fullWidth>
        {isEditing ? 'Save changes' : 'Create allocation'}
      </Button>
    </form>
  )
}

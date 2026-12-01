import { EmptyState } from '../common/EmptyState'
import { ErrorMessage } from '../common/ErrorMessage'
import { Loader } from '../common/Loader'
import { Modal } from '../common/Modal'
import { StatusBadge } from '../common/StatusBadge'

function DetailSection({ title, children }) {
  return (
    <section className="employee-detail-section">
      <h3 className="employee-detail-section__title">{title}</h3>
      {children}
    </section>
  )
}

function DataUnavailable({ message }) {
  return (
    <p className="employee-details__unavailable">
      {message || 'This information is not available.'}
    </p>
  )
}

export function EmployeeDetailsModal({
  isOpen,
  onClose,
  loading,
  employee,
  roles,
  skills,
  allocations,
  errors,
  onRetry,
}) {
  const getError = (key) => errors.find((error) => error.key === key)?.message
  const errorMessage = errors.map((error) => error.message).join(' ')

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Employee details"
      maxWidth="48rem"
    >
      <div className="employee-details" aria-busy={loading}>
        {loading && (
          <div className="employee-details__loading">
            <Loader size="sm" label="Loading employee details" />
            <span>Loading employee details...</span>
          </div>
        )}

        {errorMessage && (
          <ErrorMessage
            message={errorMessage}
            onRetry={loading ? null : onRetry}
          />
        )}

        {(!loading ||
          employee ||
          roles !== null ||
          skills !== null ||
          allocations !== null) && (
          <>
            <DetailSection title="Basic information">
              {employee ? (
                <dl className="employee-detail-list">
                  <div>
                    <dt>Name</dt>
                    <dd>{employee.name}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{employee.email}</dd>
                  </div>
                  <div>
                    <dt>Employee ID</dt>
                    <dd className="employee-detail-list__id">
                      {employee.employee_id}
                    </dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>
                      <StatusBadge status={employee.status} />
                    </dd>
                  </div>
                  <div>
                    <dt>Experience</dt>
                    <dd>{employee.experience_years} years</dd>
                  </div>
                </dl>
              ) : (
                <DataUnavailable message={getError('employee')} />
              )}
            </DetailSection>

            <DetailSection title="Assigned roles">
              {roles === null ? (
                <DataUnavailable message={getError('roles')} />
              ) : roles.length > 0 ? (
                <ul className="employee-detail-tags">
                  {roles.map((role) => (
                    <li key={role.role_id}>{role.role_name}</li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="No roles assigned"
                  description="No role assignments were returned for this employee."
                />
              )}
            </DetailSection>

            <DetailSection title="Skills">
              {skills === null ? (
                <DataUnavailable message={getError('skills')} />
              ) : skills.length > 0 ? (
                <div className="employee-detail-table-wrapper">
                  <table className="employee-detail-table">
                    <thead>
                      <tr>
                        <th>Skill</th>
                        <th>Proficiency</th>
                        <th>Experience</th>
                        <th>Verification</th>
                      </tr>
                    </thead>
                    <tbody>
                      {skills.map((skill) => (
                        <tr key={skill.skill_id}>
                          <td>{skill.skill_name}</td>
                          <td>{skill.proficiency_level} / 5</td>
                          <td>{skill.years_of_experience} years</td>
                          <td>
                            {skill.verified ? 'Verified' : 'Not verified'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="No skills assigned"
                  description="No employee skill records were returned."
                />
              )}
            </DetailSection>

            <DetailSection title="Project allocations">
              {allocations === null ? (
                <DataUnavailable message={getError('allocations')} />
              ) : allocations.length > 0 ? (
                <div className="employee-detail-table-wrapper">
                  <table className="employee-detail-table">
                    <thead>
                      <tr>
                        <th>Project ID</th>
                        <th>Allocation</th>
                        <th>Status</th>
                        <th>Start date</th>
                        <th>End date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allocations.map((allocation) => (
                        <tr key={allocation.allocation_id}>
                          <td className="employee-detail-list__id">
                            {allocation.project_id}
                          </td>
                          <td>{allocation.allocation_percentage}%</td>
                          <td>
                            <StatusBadge status={allocation.status} />
                          </td>
                          <td>{allocation.start_date}</td>
                          <td>{allocation.end_date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="No project allocations"
                  description="No allocation records were returned for this employee."
                />
              )}
            </DetailSection>
          </>
        )}
      </div>
    </Modal>
  )
}

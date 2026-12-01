import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  calculateEmployeeCapacity,
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
  isCurrentAllocation,
  isUpcomingAllocation,
} from '../../utils/allocationUtils'
import { Button } from '../common/Button'
import { DataTable } from '../common/DataTable'
import { EmptyState } from '../common/EmptyState'
import { Modal } from '../common/Modal'
import { StatCard } from '../common/StatCard'
import { StatusBadge } from '../common/StatusBadge'
import { UtilizationBar } from './UtilizationBar'
import './Allocations.css'

export function EmployeeAllocationModal({
  isOpen,
  onClose,
  employeeRecord,
  employeeSkills = null,
  projectById,
  employeeById,
  projectManagersByProjectId,
  isAdmin,
  allowActions = true,
  onEditAllocation,
  onStatusAllocation,
  onCompleteAllocation,
  onCancelAllocation,
  completingId,
}) {
  const todayIso = getLocalTodayIso()
  const employeeAllocations = useMemo(
    () => employeeRecord?.allocations ?? [],
    [employeeRecord],
  )

  const capacity = useMemo(
    () => calculateEmployeeCapacity(employeeAllocations, todayIso),
    [employeeAllocations, todayIso],
  )

  const currentAllocations = useMemo(
    () =>
      employeeAllocations.filter((item) =>
        isCurrentAllocation(item, todayIso),
      ),
    [employeeAllocations, todayIso],
  )

  const otherActiveOrPlanned = useMemo(
    () =>
      employeeAllocations.filter(
        (item) =>
          (item.status === 'planned' || item.status === 'active') &&
          !isCurrentAllocation(item, todayIso),
      ),
    [employeeAllocations, todayIso],
  )

  const completedAllocations = useMemo(
    () => employeeAllocations.filter((item) => item.status === 'completed'),
    [employeeAllocations],
  )

  const cancelledAllocations = useMemo(
    () => employeeAllocations.filter((item) => item.status === 'cancelled'),
    [employeeAllocations],
  )

  if (!employeeRecord) {
    return null
  }

  const renderProjectCell = (allocation) => {
    const project = projectById.get(allocation.project_id)
    const projectPath = isAdmin
      ? `/projects/${allocation.project_id}`
      : `/manager/projects/${allocation.project_id}`
    return project ? (
      <Link to={projectPath} className="project-link">
        {project.project_name}
      </Link>
    ) : (
      <span className="management-page__mono">{allocation.project_id}</span>
    )
  }

  const renderProjectManagersCell = (allocation) => {
    if (!isAdmin) {
      return <span className="management-page__subtext">Admin only</span>
    }
    const entry = projectManagersByProjectId[allocation.project_id]
    if (!entry) {
      return <span className="management-page__subtext">Loading...</span>
    }
    if (entry.error) {
      return <span className="management-page__subtext">Unavailable</span>
    }
    if (entry.managers.length === 0) {
      return <span className="management-page__subtext">None assigned</span>
    }
    return entry.managers.map((mgr) => mgr.name).join(', ')
  }

  const renderAssignedByCell = (allocation) => {
    if (!allocation.assigned_by) {
      return '—'
    }
    const assigner = employeeById.get(allocation.assigned_by)
    if (assigner) {
      return (
        <div>
          <span>{assigner.name}</span>
          <span className="management-page__subtext">{assigner.email}</span>
        </div>
      )
    }
    return (
      <span className="management-page__mono" title={allocation.assigned_by}>
        {allocation.assigned_by}
      </span>
    )
  }

  const activeColumns = [
    { key: 'project_id', header: 'Project', render: renderProjectCell },
    {
      key: 'allocation_percentage',
      header: 'Allocation %',
      render: (item) => formatPercentage(getAllocationPercentage(item)),
    },
    { key: 'start_date', header: 'Start date' },
    { key: 'end_date', header: 'End date' },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <div>
          <StatusBadge status={item.status} />
          {isUpcomingAllocation(item, todayIso) && (
            <span className="management-page__subtext">Upcoming</span>
          )}
          {!isCurrentAllocation(item, todayIso) &&
            !isUpcomingAllocation(item, todayIso) && (
              <span className="management-page__subtext">Past end date</span>
            )}
        </div>
      ),
    },
    {
      key: 'project_managers',
      header: 'Project manager(s)',
      render: renderProjectManagersCell,
    },
    {
      key: 'assigned_by',
      header: 'Assigned by',
      render: renderAssignedByCell,
    },
    ...(allowActions
      ? [
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (item) => (
              <div className="management-page__actions">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onEditAllocation(item)}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onStatusAllocation(item)}
                >
                  Status
                </Button>
                {item.status === 'active' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={completingId === item.allocation_id}
                    onClick={() => onCompleteAllocation(item)}
                  >
                    Complete
                  </Button>
                )}
                {(item.status === 'planned' || item.status === 'active') && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => onCancelAllocation(item)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ]

  const historyColumns = [
    { key: 'project_id', header: 'Project', render: renderProjectCell },
    {
      key: 'allocation_percentage',
      header: 'Allocation %',
      render: (item) => formatPercentage(getAllocationPercentage(item)),
    },
    { key: 'start_date', header: 'Start date' },
    { key: 'end_date', header: 'End date' },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: 'project_managers',
      header: 'Project manager(s)',
      render: renderProjectManagersCell,
    },
    {
      key: 'assigned_by',
      header: 'Assigned by',
      render: renderAssignedByCell,
    },
  ]

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Employee allocations: ${employeeRecord.name}`}
      maxWidth="64rem"
    >
      <div className="management-page">
        <dl className="management-page__detail-grid">
          <div>
            <dt>Employee</dt>
            <dd>
              <strong>{employeeRecord.name}</strong>
              <span className="management-page__subtext">
                {employeeRecord.email || employeeRecord.employee_id}
              </span>
            </dd>
          </div>
          <div>
            <dt>{isAdmin ? 'Current utilization' : 'Visible utilization (in scope)'}</dt>
            <dd>
              <UtilizationBar
                allocatedPercentage={capacity.currentPercentage}
                availablePercentage={capacity.availablePercentage}
                scoped={!isAdmin}
              />
            </dd>
          </div>
        </dl>

        {!isAdmin && (
          <p className="management-page__hint">
            Totals reflect only allocations visible within your authorized
            projects; allocations on other managers&rsquo; projects are not
            shown and total capacity is validated by the backend.
          </p>
        )}

        {Array.isArray(employeeSkills) && (
          <section className="card management-page__card">
            <h3 className="management-page__section-title">
              Employee skills ({employeeSkills.length})
            </h3>
            {employeeSkills.length === 0 ? (
              <p className="management-page__hint">No skills recorded.</p>
            ) : (
              <ul className="project-details__skill-tags">
                {employeeSkills.map((skill) => (
                  <li key={skill.skill_id} className="project-details__skill-tag">
                    <strong>{skill.skill_name}</strong>
                    <span>
                      Lvl {skill.proficiency_level}/5 ·{' '}
                      {skill.years_of_experience}y
                      {skill.verified ? ' · Verified' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <div className="allocations-stats">
          <StatCard
            title={isAdmin ? 'Current allocated' : 'Visible allocated (scope)'}
            value={formatPercentage(capacity.currentPercentage)}
            description={`${capacity.currentCount} active/planned allocation(s) covering ${todayIso}`}
          />
          <StatCard
            title={isAdmin ? 'Remaining capacity' : 'Unallocated in scope'}
            value={formatPercentage(capacity.availablePercentage)}
            description={
              capacity.isOverAllocated
                ? `Over-allocated by ${formatPercentage(capacity.overAllocatedBy)}${isAdmin ? '' : ' in scope'}`
                : isAdmin
                  ? 'Available for current dates'
                  : 'Before 100% within visible projects'
            }
          />
          <StatCard
            title="Completed history"
            value={completedAllocations.length}
            description="Completed project allocations"
          />
          <StatCard
            title="Cancelled history"
            value={cancelledAllocations.length}
            description="Cancelled project allocations"
          />
        </div>

        <section className="card management-page__card">
          <h3 className="management-page__section-title">
            Current projects ({currentAllocations.length})
          </h3>
          {currentAllocations.length === 0 ? (
            <EmptyState
              title="No current project allocations"
              description={`No planned or active allocations include today (${todayIso}).`}
            />
          ) : (
            <DataTable
              columns={activeColumns}
              data={currentAllocations}
              rowKey="allocation_id"
            />
          )}
        </section>

        {otherActiveOrPlanned.length > 0 && (
          <section className="card management-page__card">
            <h3 className="management-page__section-title">
              Upcoming &amp; other planned/active allocations (
              {otherActiveOrPlanned.length})
            </h3>
            <DataTable
              columns={activeColumns}
              data={otherActiveOrPlanned}
              rowKey="allocation_id"
            />
          </section>
        )}

        <section className="card management-page__card">
          <h3 className="management-page__section-title">
            Completed allocation history ({completedAllocations.length})
          </h3>
          <DataTable
            columns={historyColumns}
            data={completedAllocations}
            rowKey="allocation_id"
            emptyTitle="No completed allocations"
            emptyDescription="Completed allocations for this employee will appear here."
          />
        </section>

        <section className="card management-page__card">
          <h3 className="management-page__section-title">
            Cancelled allocation history ({cancelledAllocations.length})
          </h3>
          <DataTable
            columns={historyColumns}
            data={cancelledAllocations}
            rowKey="allocation_id"
            emptyTitle="No cancelled allocations"
            emptyDescription="Cancelled allocations for this employee will appear here."
          />
        </section>
      </div>
    </Modal>
  )
}

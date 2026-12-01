import { useMemo } from 'react'
import {
  formatPercentage,
  getAllocationPercentage,
  getLocalTodayIso,
  parseIsoDateUtcMs,
} from '../../utils/allocationUtils'
import { EmptyState } from '../common/EmptyState'
import './Allocations.css'

const DAY_MS = 24 * 60 * 60 * 1000

export function AllocationTimeline({
  employeeGroups,
  projectById,
  onSelectEmployee,
}) {
  const todayIso = getLocalTodayIso()

  const timelineBounds = useMemo(() => {
    let minMs = null
    let maxMs = null

    employeeGroups.forEach((group) => {
      group.allocations.forEach((allocation) => {
        const startMs = parseIsoDateUtcMs(allocation.start_date)
        const endMs = parseIsoDateUtcMs(allocation.end_date)
        if (startMs !== null && (minMs === null || startMs < minMs)) {
          minMs = startMs
        }
        if (endMs !== null && (maxMs === null || endMs > maxMs)) {
          maxMs = endMs
        }
      })
    })

    if (minMs === null || maxMs === null) {
      return null
    }

    const totalMs = Math.max(DAY_MS, maxMs - minMs + DAY_MS)
    const minIso = new Date(minMs).toISOString().slice(0, 10)
    const midIso = new Date(minMs + totalMs / 2).toISOString().slice(0, 10)
    const maxIso = new Date(maxMs).toISOString().slice(0, 10)
    const todayMs = parseIsoDateUtcMs(todayIso)
    const todayOffsetPct =
      todayMs !== null && todayMs >= minMs && todayMs <= maxMs + DAY_MS
        ? ((todayMs - minMs) / totalMs) * 100
        : null

    return { minMs, totalMs, minIso, midIso, maxIso, todayOffsetPct }
  }, [employeeGroups, todayIso])

  const groupsWithAllocations = useMemo(
    () => employeeGroups.filter((group) => group.allocations.length > 0),
    [employeeGroups],
  )

  if (!timelineBounds || groupsWithAllocations.length === 0) {
    return (
      <EmptyState
        title="No timeline records to display"
        description="Allocation bars appear here when matching allocation start and end dates are available."
      />
    )
  }

  return (
    <div className="management-page">
      <div className="allocations-timeline__legend">
        <span className="allocations-timeline__legend-item">
          <span className="allocations-timeline__swatch allocations-timeline__bar--active" />
          Active
        </span>
        <span className="allocations-timeline__legend-item">
          <span className="allocations-timeline__swatch allocations-timeline__bar--planned" />
          Planned
        </span>
        <span className="allocations-timeline__legend-item">
          <span className="allocations-timeline__swatch allocations-timeline__bar--completed" />
          Completed
        </span>
        <span className="allocations-timeline__legend-item">
          <span className="allocations-timeline__swatch allocations-timeline__bar--cancelled" />
          Cancelled
        </span>
        {timelineBounds.todayOffsetPct !== null && (
          <span className="allocations-timeline__legend-item">
            Red marker: Today ({todayIso})
          </span>
        )}
      </div>

      <div className="allocations-timeline-wrapper">
        <div className="allocations-timeline">
          <div className="allocations-timeline__header">
            <div className="allocations-timeline__header-label">Employee</div>
            <div className="allocations-timeline__axis">
              <span>{timelineBounds.minIso}</span>
              <span>{timelineBounds.midIso}</span>
              <span>{timelineBounds.maxIso}</span>
            </div>
          </div>

          {groupsWithAllocations.map((group) => (
            <div
              key={group.employee_id}
              className="allocations-timeline__row"
            >
              <div className="allocations-timeline__employee">
                <button
                  type="button"
                  className="allocations-employee-btn"
                  onClick={() => onSelectEmployee(group)}
                >
                  {group.name}
                </button>
                <span className="management-page__subtext">
                  Current: {formatPercentage(group.capacity.currentPercentage)}
                </span>
              </div>

              <div className="allocations-timeline__lanes">
                {timelineBounds.todayOffsetPct !== null && (
                  <div
                    className="allocations-timeline__today"
                    style={{ left: `${timelineBounds.todayOffsetPct}%` }}
                    aria-hidden="true"
                  />
                )}
                {group.allocations.map((allocation) => {
                  const startMs = parseIsoDateUtcMs(allocation.start_date)
                  const endMs = parseIsoDateUtcMs(allocation.end_date)
                  const leftPct =
                    startMs !== null
                      ? ((startMs - timelineBounds.minMs) /
                          timelineBounds.totalMs) *
                        100
                      : 0
                  const widthPct =
                    startMs !== null && endMs !== null
                      ? Math.max(
                          2,
                          ((endMs - startMs + DAY_MS) /
                            timelineBounds.totalMs) *
                            100,
                        )
                      : 10
                  const projectName =
                    projectById.get(allocation.project_id)?.project_name ||
                    allocation.project_id
                  const pctText = formatPercentage(
                    getAllocationPercentage(allocation),
                  )

                  return (
                    <div
                      key={allocation.allocation_id}
                      className="allocations-timeline__lane"
                    >
                      <button
                        type="button"
                        className={`allocations-timeline__bar allocations-timeline__bar--${allocation.status}`}
                        style={{
                          left: `${leftPct}%`,
                          width: `${Math.min(100 - leftPct, widthPct)}%`,
                        }}
                        title={`${projectName} • ${pctText} • ${allocation.start_date} to ${allocation.end_date} (${allocation.status})`}
                        onClick={() => onSelectEmployee(group)}
                      >
                        <span>
                          {projectName} ({pctText})
                        </span>
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

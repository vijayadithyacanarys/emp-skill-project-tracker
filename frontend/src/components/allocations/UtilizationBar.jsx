import { formatPercentage } from '../../utils/allocationUtils'
import './Allocations.css'

export function UtilizationBar({
  allocatedPercentage,
  availablePercentage,
  showDetails = true,
  scoped = false,
}) {
  const clampedWidth = Math.min(100, Math.max(0, allocatedPercentage))
  const isOver = allocatedPercentage > 100
  const isFull = allocatedPercentage === 100

  const fillClass = isOver
    ? 'allocations-utilization__fill allocations-utilization__fill--over'
    : isFull
      ? 'allocations-utilization__fill allocations-utilization__fill--full'
      : 'allocations-utilization__fill'

  const allocatedSuffix = scoped ? 'allocated (in scope)' : 'allocated'
  const overSuffix = scoped ? 'over (in scope)' : 'over'
  const freeSuffix = scoped ? 'unallocated in scope' : 'free'

  return (
    <div className="allocations-utilization">
      <div className="allocations-utilization__header">
        <span
          className={
            isOver ? 'allocations-utilization__value--over' : undefined
          }
        >
          {formatPercentage(allocatedPercentage)} {allocatedSuffix}
        </span>
        {showDetails && (
          <span className="management-page__subtext">
            {isOver
              ? `${formatPercentage(allocatedPercentage - 100)} ${overSuffix}`
              : `${formatPercentage(availablePercentage)} ${freeSuffix}`}
          </span>
        )}
      </div>
      <div
        className="allocations-utilization__track"
        role="progressbar"
        aria-valuenow={Math.round(allocatedPercentage)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Allocated capacity ${formatPercentage(allocatedPercentage)}${scoped ? ' in manager scope' : ''}`}
      >
        <div className={fillClass} style={{ width: `${clampedWidth}%` }} />
      </div>
    </div>
  )
}

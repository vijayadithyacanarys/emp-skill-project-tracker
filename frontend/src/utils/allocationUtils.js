export const CAPACITY_ACTIVE_STATUSES = ['planned', 'active']

export function getLocalTodayIso() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isCurrentAllocation(allocation, todayIso = getLocalTodayIso()) {
  return (
    CAPACITY_ACTIVE_STATUSES.includes(allocation.status) &&
    allocation.start_date <= todayIso &&
    allocation.end_date >= todayIso
  )
}

export function isUpcomingAllocation(allocation, todayIso = getLocalTodayIso()) {
  return (
    CAPACITY_ACTIVE_STATUSES.includes(allocation.status) &&
    allocation.start_date > todayIso
  )
}

export function getAllocationPercentage(allocation) {
  const numeric = Number(allocation?.allocation_percentage ?? 0)
  return Number.isFinite(numeric) ? numeric : 0
}

export function formatPercentage(value) {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(2)}%`
}

export function calculateEmployeeCapacity(
  employeeAllocations,
  todayIso = getLocalTodayIso(),
) {
  let currentPercentage = 0
  let currentCount = 0
  let upcomingCount = 0
  let completedCount = 0
  let cancelledCount = 0

  employeeAllocations.forEach((allocation) => {
    if (isCurrentAllocation(allocation, todayIso)) {
      currentPercentage += getAllocationPercentage(allocation)
      currentCount += 1
    } else if (isUpcomingAllocation(allocation, todayIso)) {
      upcomingCount += 1
    }

    if (allocation.status === 'completed') {
      completedCount += 1
    } else if (allocation.status === 'cancelled') {
      cancelledCount += 1
    }
  })

  const roundedCurrent = Math.round(currentPercentage * 100) / 100
  const availablePercentage = Math.max(
    0,
    Math.round((100 - roundedCurrent) * 100) / 100,
  )
  const overAllocatedBy = Math.max(
    0,
    Math.round((roundedCurrent - 100) * 100) / 100,
  )

  return {
    currentPercentage: roundedCurrent,
    availablePercentage,
    overAllocatedBy,
    isOverAllocated: roundedCurrent > 100,
    isFullyAllocated: roundedCurrent === 100,
    currentCount,
    upcomingCount,
    completedCount,
    cancelledCount,
    totalCount: employeeAllocations.length,
  }
}

export function parseIsoDateUtcMs(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return null
  const parts = isoDate.split('-').map(Number)
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return null
  }
  return Date.UTC(parts[0], parts[1] - 1, parts[2])
}

export function addDaysIso(isoDate, days) {
  const ms = parseIsoDateUtcMs(isoDate)
  if (ms === null) return isoDate
  return new Date(ms + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

export function isCurrentActiveWorkload(
  allocation,
  todayIso = getLocalTodayIso(),
) {
  return (
    allocation.status === 'active' &&
    allocation.start_date <= todayIso &&
    allocation.end_date >= todayIso
  )
}

export function calculateActiveWorkloadCapacity(
  employeeAllocations,
  todayIso = getLocalTodayIso(),
) {
  let activePercentage = 0
  let plannedPercentage = 0
  let activeCount = 0
  let plannedCount = 0
  let completedCount = 0
  let cancelledCount = 0

  employeeAllocations.forEach((allocation) => {
    if (isCurrentActiveWorkload(allocation, todayIso)) {
      activePercentage += getAllocationPercentage(allocation)
      activeCount += 1
    } else if (allocation.status === 'planned') {
      plannedPercentage += getAllocationPercentage(allocation)
      plannedCount += 1
    } else if (allocation.status === 'completed') {
      completedCount += 1
    } else if (allocation.status === 'cancelled') {
      cancelledCount += 1
    }
  })

  const roundedActive = Math.round(activePercentage * 100) / 100
  const roundedPlanned = Math.round(plannedPercentage * 100) / 100
  const availablePercentage = Math.max(
    0,
    Math.round((100 - roundedActive) * 100) / 100,
  )
  const overAllocatedBy = Math.max(
    0,
    Math.round((roundedActive - 100) * 100) / 100,
  )

  return {
    activePercentage: roundedActive,
    plannedPercentage: roundedPlanned,
    availablePercentage,
    overAllocatedBy,
    isOverAllocated: roundedActive > 100,
    isFullyAllocated: roundedActive === 100,
    isUnderAllocated: roundedActive < 100,
    activeCount,
    plannedCount,
    completedCount,
    cancelledCount,
    totalCount: employeeAllocations.length,
  }
}

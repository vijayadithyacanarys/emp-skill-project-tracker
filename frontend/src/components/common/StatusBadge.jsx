import './StatusBadge.css'

const VARIANT_MAP = {
  active: 'success',
  passed: 'success',
  completed: 'success',
  verified: 'success',
  submitted: 'info',
  planned: 'info',
  assigned: 'warning',
  inactive: 'neutral',
  cancelled: 'danger',
  failed: 'danger',
}

export function StatusBadge({ status, label }) {
  const normalized = String(status || '').toLowerCase()
  const variant = VARIANT_MAP[normalized] || 'neutral'

  return (
    <span className={`status-badge status-badge--${variant}`}>
      {label || status}
    </span>
  )
}

import './EmptyState.css'

export function EmptyState({ title, description, action = null }) {
  return (
    <div className="empty-state">
      <p className="empty-state__title">{title}</p>
      {description && (
        <p className="empty-state__description">{description}</p>
      )}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  )
}

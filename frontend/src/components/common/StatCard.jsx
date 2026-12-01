import { useId } from 'react'
import './StatCard.css'

export function StatCard({ title, value, description, icon = null }) {
  const titleId = useId()

  return (
    <article className="stat-card" aria-labelledby={titleId}>
      <div className="stat-card__content">
        <h2 id={titleId} className="stat-card__title">
          {title}
        </h2>
        <p className="stat-card__value">{value}</p>
        {description && (
          <p className="stat-card__description">{description}</p>
        )}
      </div>
      {icon && (
        <span className="stat-card__icon" aria-hidden="true">
          {icon}
        </span>
      )}
    </article>
  )
}

import { Button } from './Button'
import './ErrorMessage.css'

export function ErrorMessage({ message, onRetry = null }) {
  if (!message) {
    return null
  }

  return (
    <div className="error-message alert alert--error" role="alert">
      <span className="error-message__text">{message}</span>
      {onRetry && (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

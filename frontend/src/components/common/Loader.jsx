import './Loader.css'

export function Loader({ size = 'md', label = 'Loading' }) {
  return (
    <span className={`loader loader--${size}`} role="status" aria-label={label}>
      <span className="loader__spinner" aria-hidden="true" />
    </span>
  )
}

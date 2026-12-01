import { useId } from 'react'
import './SearchBar.css'

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search...',
  label = 'Search',
}) {
  const inputId = useId()

  return (
    <div className="search-bar">
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        type="search"
        className="field-input search-bar__input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
      {value && (
        <button
          type="button"
          className="search-bar__clear"
          onClick={() => onChange('')}
          aria-label="Clear search"
        >
          Clear
        </button>
      )}
    </div>
  )
}

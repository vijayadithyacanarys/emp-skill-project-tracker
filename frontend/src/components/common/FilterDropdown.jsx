import { useId } from 'react'
import './FilterDropdown.css'

export function FilterDropdown({
  label,
  value,
  onChange,
  options,
  allLabel = 'All',
  includeAll = true,
}) {
  const selectId = useId()

  return (
    <div className="filter-dropdown">
      {label && (
        <label className="filter-dropdown__label" htmlFor={selectId}>
          {label}
        </label>
      )}
      <select
        id={selectId}
        className="field-input filter-dropdown__select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {includeAll && <option value="">{allLabel}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

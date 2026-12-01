import { Loader } from './Loader'
import { EmptyState } from './EmptyState'
import './DataTable.css'

export function DataTable({
  columns,
  data,
  rowKey,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items to display.',
  emptyAction = null,
}) {
  if (loading) {
    return (
      <div className="data-table-state">
        <Loader size="md" label="Loading data" />
        <p className="data-table-state__text">Loading records...</p>
      </div>
    )
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    )
  }

  return (
    <div className="data-table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={column.align === 'right' ? 'text-right' : ''}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, index) => {
            const key =
              typeof rowKey === 'function'
                ? rowKey(row, index)
                : row[rowKey] ?? index
            return (
              <tr key={key}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={column.align === 'right' ? 'text-right' : ''}
                  >
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

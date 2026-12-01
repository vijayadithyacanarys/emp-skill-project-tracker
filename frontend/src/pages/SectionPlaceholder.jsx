import { PageHeader } from '../components/common/PageHeader'
import { EmptyState } from '../components/common/EmptyState'

export function SectionPlaceholder({ title, description, phaseLabel }) {
  return (
    <div>
      <PageHeader title={title} description={description} />
      <EmptyState
        title={`${title} module`}
        description={`This section is scheduled for ${phaseLabel}. Navigation and layout shell are active.`}
      />
    </div>
  )
}

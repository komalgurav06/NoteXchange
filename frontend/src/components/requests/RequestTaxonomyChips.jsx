import { Chip } from '../../components/ui'
import { departmentLabel, semesterLabel } from '../../utils/format'

export default function RequestTaxonomyChips({ request }) {
  const chips = [
    request.subject?.name && `${request.subject.name}${request.subject.code ? ` (${request.subject.code})` : ''}`,
    request.department && departmentLabel(request.department),
    request.semester && semesterLabel(request.semester),
  ].filter(Boolean)

  if (chips.length === 0) {
    return null
  }

  return (
    <ul aria-label="Request course details" className="flex min-w-0 flex-wrap gap-1.5">
      {chips.map((chip) => (
        <li className="min-w-0" key={chip}>
          <Chip className="max-w-full truncate">{chip}</Chip>
        </li>
      ))}
    </ul>
  )
}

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
    <ul aria-label="Request course details" className="mt-3 flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <li
          className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
          key={chip}
        >
          {chip}
        </li>
      ))}
    </ul>
  )
}

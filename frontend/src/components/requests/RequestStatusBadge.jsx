import { requestStatusClass, requestStatusLabel } from '../../utils/requests'

export default function RequestStatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${requestStatusClass(status)}`}
    >
      {requestStatusLabel(status)}
    </span>
  )
}

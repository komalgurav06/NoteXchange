import { requestStatusClass, requestStatusLabel } from '../../utils/requests'

export default function RequestStatusBadge({ status }) {
  return (
    <span className={requestStatusClass(status)}>
      {requestStatusLabel(status)}
    </span>
  )
}

import { Link } from 'react-router-dom'
import {
  fullDateTime,
  isValidDateValue,
  notificationBody,
  notificationMeta,
  notificationTarget,
  notificationTitle,
  relativeTime,
} from '../../utils/notifications'
import NotificationIcon from './NotificationIcon'

const ACCENT_CLASSES = {
  registration_approved: 'bg-success-soft text-success ring-success',
  registration_rejected: 'bg-danger-soft text-danger ring-danger',
  request_fulfilled: 'bg-brand-50 text-brand-700 ring-brand-200',
  request_removed: 'bg-danger-soft text-danger ring-danger',
  comment_reply: 'bg-warning-soft text-warning ring-warning',
  subject_approved: 'bg-success-soft text-success ring-success',
  subject_rejected: 'bg-danger-soft text-danger ring-danger',
  user_suspended: 'bg-warning-soft text-warning ring-warning',
  report_resolved: 'bg-success-soft text-success ring-success',
  note_hidden: 'bg-warning-soft text-warning ring-warning',
  note_restored: 'bg-brand-50 text-brand-700 ring-brand-200',
}

export default function NotificationItem({
  compact = false,
  itemRef,
  notification,
  onSelect,
  tabIndex,
}) {
  const meta = notificationMeta(notification?.type)
  const target = notificationTarget(notification)
  const unread = !notification?.read
  const title = notificationTitle(notification)
  const body = notificationBody(notification)
  const createdAt = notification?.created_at
  const label = `${title}${unread ? ', unread' : ''}`
  const accentClass =
    ACCENT_CLASSES[notification?.type] ?? 'bg-surface-subtle text-fg-secondary ring-line'

  const itemClass = `nx-list-item flex w-full gap-3 text-left text-fg transition focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card ${
    compact ? 'p-3 text-sm' : 'p-4 text-base'
  } ${
    unread
      ? 'border-brand-500 bg-brand-50 hover:bg-brand-100'
      : 'bg-surface-card hover:bg-surface-subtle'
  }`

  const content = (
    <>
      <span
        className={`grid ${compact ? 'h-9 w-9' : 'h-11 w-11'} shrink-0 place-items-center rounded-full ring-1 ring-inset ${accentClass}`}
      >
        <NotificationIcon
          className={compact ? 'h-4 w-4' : 'h-5 w-5'}
          name={meta.icon}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span
            className={`${compact ? 'text-sm' : 'text-base'} break-words font-semibold text-fg`}
          >
            {title}
          </span>
          {unread && (
            <span
              aria-hidden="true"
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500"
            />
          )}
        </span>
        {body && (
          <span
            className={`mt-1 block line-clamp-2 whitespace-pre-wrap break-words ${compact ? 'text-xs' : 'text-sm'} leading-5 text-fg-secondary`}
          >
            {body}
          </span>
        )}
        <time
          className="mt-1.5 block text-xs text-fg-muted"
          dateTime={isValidDateValue(createdAt) ? String(createdAt) : undefined}
          title={fullDateTime(createdAt)}
        >
          {relativeTime(createdAt)}
        </time>
      </span>
    </>
  )

  if (target) {
    return (
      <Link
        aria-label={label}
        className={itemClass}
        onClick={() => onSelect?.(notification)}
        ref={itemRef}
        tabIndex={tabIndex}
        to={target}
      >
        {content}
      </Link>
    )
  }

  return (
    <button
      aria-label={label}
      className={itemClass}
      onClick={() => onSelect?.(notification)}
      ref={itemRef}
      tabIndex={tabIndex}
      type="button"
    >
      {content}
    </button>
  )
}

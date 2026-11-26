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

  const itemClass = `flex w-full gap-3 rounded-xl border-l-2 px-3 py-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 ${
    compact ? 'text-sm' : 'text-base'
  } ${
    unread
      ? 'border-indigo-600 bg-indigo-50/70 hover:bg-indigo-100/70'
      : 'border-transparent bg-white hover:bg-slate-50'
  }`

  const content = (
    <>
      <span
        className={`grid ${compact ? 'h-8 w-8' : 'h-11 w-11'} shrink-0 place-items-center rounded-full ring-1 ring-inset ${meta.accent}`}
      >
        <NotificationIcon
          className={compact ? 'h-4 w-4' : 'h-5 w-5'}
          name={meta.icon}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span
            className={`${compact ? 'text-sm' : 'text-base'} font-semibold text-slate-950`}
          >
            {title}
          </span>
          {unread && (
            <span
              aria-hidden="true"
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-600"
            />
          )}
        </span>
        {body && (
          <span
            className={`mt-1 block line-clamp-2 whitespace-pre-wrap break-words ${compact ? 'text-xs' : 'text-sm'} leading-5 text-slate-600`}
          >
            {body}
          </span>
        )}
        <time
          className="mt-1.5 block text-xs text-slate-500"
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

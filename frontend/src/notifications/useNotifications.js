import { useContext } from 'react'
import { NotificationsContext } from './NotificationsContext'

export function useNotifications() {
  const context = useContext(NotificationsContext)

  if (context === null) {
    throw new Error('useNotifications must be used inside a NotificationsProvider.')
  }

  return context
}

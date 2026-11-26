import { useCallback } from 'react'
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications'
import { isObjectId } from '../utils/notes'
import { useNotifications } from './useNotifications'

export function useNotificationActions() {
  const {
    unreadCount,
    setUnreadCount,
    changeUnreadCount,
    refreshUnreadCount,
  } = useNotifications()

  const markRead = useCallback(
    async (notification) => {
      if (!isObjectId(notification?.id) || notification?.read) {
        return false
      }

      changeUnreadCount(-1)

      try {
        await markNotificationRead(notification.id)
        return true
      } catch (error) {
        changeUnreadCount(1)
        throw error
      } finally {
        void refreshUnreadCount()
      }
    },
    [changeUnreadCount, refreshUnreadCount],
  )

  const markAllRead = useCallback(async () => {
    const previousCount = unreadCount
    setUnreadCount(0)

    try {
      const response = await markAllNotificationsRead()

      return Number(response?.updated) || 0
    } catch (error) {
      setUnreadCount(previousCount)
      throw error
    } finally {
      void refreshUnreadCount()
    }
  }, [unreadCount, setUnreadCount, refreshUnreadCount])

  return { markRead, markAllRead }
}

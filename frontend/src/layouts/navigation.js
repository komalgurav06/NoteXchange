export const studentLinks = [
  { to: '/notes', label: 'Notes', end: true },
  { to: '/notes/new', label: 'Upload' },
  { to: '/requests', label: 'Requests', end: true },
  { to: '/leaderboard', label: 'Leaderboard', end: true },
]

export const adminLinks = [
  { to: '/admin/registrations', label: 'Registrations' },
  { to: '/admin/subjects', label: 'Subjects' },
  { to: '/notes', label: 'Notes', end: true },
  { to: '/requests', label: 'Requests', end: true },
  { to: '/leaderboard', label: 'Leaderboard', end: true },
]

export const userMenuLinks = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/my-notes', label: 'My notes' },
  { to: '/my-progress', label: 'My progress' },
  { to: '/notifications', label: 'Notifications' },
]

export function navClass({ isActive }) {
  return `nx-btn min-h-10 px-3 py-2 text-[15px] ${
    isActive
      ? 'bg-brand-50 text-brand-700'
      : 'text-fg-secondary hover:bg-surface-subtle hover:text-fg'
  }`
}

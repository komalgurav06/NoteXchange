export const studentLinks = [
  { to: '/notes', label: 'Notes', end: true },
  { to: '/notes/new', label: 'Upload' },
  { to: '/my-notes', label: 'My notes' },
  { to: '/requests', label: 'Requests', end: true },
  { to: '/leaderboard', label: 'Leaderboard', end: true },
  { to: '/my-progress', label: 'My progress', end: true },
  { to: '/notifications', label: 'Notifications', end: true },
]

export const adminLinks = [
  { to: '/admin/registrations', label: 'Registrations' },
  { to: '/admin/subjects', label: 'Subjects' },
  { to: '/notes', label: 'Notes', end: true },
  { to: '/requests', label: 'Requests', end: true },
  { to: '/leaderboard', label: 'Leaderboard', end: true },
  { to: '/my-progress', label: 'My progress', end: true },
  { to: '/notifications', label: 'Notifications', end: true },
]

export function navClass({ isActive }) {
  return `rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
    isActive
      ? 'bg-indigo-50 text-indigo-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
  }`
}

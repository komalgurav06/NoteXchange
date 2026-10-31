export function landingPathFor(user) {
  return user?.role === 'super_admin' ? '/admin/registrations' : '/dashboard'
}

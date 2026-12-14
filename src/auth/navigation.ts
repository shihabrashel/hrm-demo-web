import type { NavigationGuard } from 'vue-router'
import { session } from './session'
import { pendingLogin } from './pendingLogin'
import { homeForRoles } from './auth'

export const requireOtpChallenge: NavigationGuard = () => {
  if (session.value) return homeForRoles(session.value.roles) ?? '/access-denied'
  if (!pendingLogin.active()) return '/login'
}

export const requirePageAccess: NavigationGuard = (to) => {
  const requiredRole = to.meta.role
  if (typeof requiredRole !== 'string') return
  if (!session.value) return '/login'
  if (!session.value.roles.includes(requiredRole)) return '/access-denied'
}

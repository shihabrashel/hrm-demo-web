import type { NavigationGuard } from 'vue-router'
import { session } from './session'

export const requirePageAccess: NavigationGuard = (to) => {
  const requiredRole = to.meta.role
  if (typeof requiredRole !== 'string') return
  if (!session.value) return '/login'
  if (!session.value.roles.includes(requiredRole)) return '/access-denied'
}

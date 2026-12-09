import { http, HttpError } from '@/api/http'
import { session, type LoginResponse } from './session'

export { session } from './session'

export function homeForRoles(roles: string[]): string | null {
  if (roles.includes('HR_ADMIN')) return '/hr-admin'
  if (roles.includes('EMPLOYEE')) return '/employee'
  return null
}

export async function login(username: string, password: string): Promise<string> {
  let result: LoginResponse
  try {
    result = await http.post<LoginResponse>('/auth/login', { userName: username, password }, { authenticated: false })
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) throw new Error('Invalid username or password.')
    throw error
  }
  const home = homeForRoles(result.roles)
  if (!home) throw new Error('Your account does not have access to this application.')
  session.value = result
  return home
}

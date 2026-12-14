import { http, HttpError } from '@/api/http'
import { session, type LoginResponse } from './session'
import { pendingLogin } from './pendingLogin'

export { session } from './session'

export function homeForRoles(roles: string[]): string | null {
  if (roles.includes('HR_ADMIN')) return '/hr-admin'
  if (roles.includes('EMPLOYEE')) return '/employee'
  return null
}

export interface LoginChallenge {
  challengeId: string
  expiresInSeconds: number
}

export async function login(username: string, password: string, signal?: AbortSignal): Promise<LoginChallenge> {
  let challenge: LoginChallenge
  try {
    challenge = await http.post<LoginChallenge>('/auth/login', { userName: username, password }, { authenticated: false, signal })
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) throw new Error('Invalid username or password.')
    if (error instanceof HttpError && error.status === 503) throw new Error('Unable to send the sign-in code. Please try again.')
    throw error
  }
  signal?.throwIfAborted()
  if (!challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge.challengeId) ||
      !Number.isFinite(challenge.expiresInSeconds) || challenge.expiresInSeconds <= 0) {
    throw new Error('Unable to start verification. Please sign in again.')
  }
  // Password validation alone must never establish an authenticated session.
  session.value = null
  pendingLogin.begin(challenge, username)
  return challenge
}

export async function verifyOtp(challengeId: string, code: string, signal?: AbortSignal): Promise<string> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(challengeId) || !/^[0-9]{6}$/.test(code)) {
    throw new Error('Enter the six-digit code from your email.')
  }
  let result: LoginResponse
  try {
    result = await http.post<LoginResponse>('/auth/verify-otp', { challengeId, code }, { authenticated: false, signal })
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) {
      throw new Error('Invalid or expired code. Check your email and try again, or sign in again to request a new code.')
    }
    throw error
  }
  signal?.throwIfAborted()
  if (!result?.accessToken || !result.refreshToken || !Array.isArray(result.roles)) {
    throw new Error('Unable to complete sign-in. Please sign in again.')
  }
  const home = homeForRoles(result.roles)
  if (!home) throw new Error('Your account does not have access to this application.')
  session.value = result
  pendingLogin.clear()
  return home
}

export async function logout(): Promise<void> {
  pendingLogin.clear()
  const current = session.value
  if (!current) return
  // Logout uses the refresh token directly, even if the access token has expired.
  await http.post<void>('/auth/logout', { refreshToken: current.refreshToken }, { authenticated: false })
  if (session.value === current) session.value = null
}

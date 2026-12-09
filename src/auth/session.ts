import { shallowRef, watch } from 'vue'

export interface LoginResponse {
  userId: number
  username: string
  roles: string[]
  accessToken: string
  refreshToken: string
}

type SessionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const storageKey = 'hrm.session'

function isSession(value: unknown): value is LoginResponse {
  if (!value || typeof value !== 'object') return false
  const user = value as Partial<LoginResponse>
  return typeof user.userId === 'number' && Number.isFinite(user.userId) &&
    typeof user.username === 'string' && Array.isArray(user.roles) &&
    user.roles.every(role => typeof role === 'string') &&
    typeof user.accessToken === 'string' && user.accessToken.length > 0 &&
    typeof user.refreshToken === 'string' && user.refreshToken.length > 0
}

/** Restore synchronously so the first route guard sees the signed-in user. */
export function createSessionStore(storage?: SessionStorage) {
  let restored: LoginResponse | null = null
  try {
    const saved = storage?.getItem(storageKey)
    if (saved) {
      const parsed: unknown = JSON.parse(saved)
      if (isSession(parsed)) restored = parsed
    }
  } catch {
    // Unavailable storage or malformed data must not prevent the app from starting.
  }
  const state = shallowRef<LoginResponse | null>(restored)
  watch(state, current => {
    try {
      if (current) storage?.setItem(storageKey, JSON.stringify(current))
      else storage?.removeItem(storageKey)
    } catch {
      // Continue with the in-memory session when the browser blocks storage.
    }
  }, { immediate: true, flush: 'sync' })
  return state
}

function browserSessionStorage(): SessionStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.sessionStorage
  } catch {
    return undefined
  }
}

// Tab-scoped persistence survives refresh/direct URLs and clears on sign-out.
export const session = createSessionStore(browserSessionStorage())

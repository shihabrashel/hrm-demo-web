import { shallowRef } from 'vue'

export interface PendingLogin { challengeId: string; username: string; expiresAt: number }
type ChallengeStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const key = 'hrm.pending-login'

export function createPendingLoginStore(storage?: ChallengeStorage, now = Date.now) {
  const current = shallowRef<PendingLogin | null>(null)
  function clear() {
    current.value = null
    try { storage?.removeItem(key) } catch { /* Storage can be disabled. */ }
  }
  try {
    const value: unknown = JSON.parse(storage?.getItem(key) ?? 'null')
    if (value && typeof value === 'object' && 'challengeId' in value && 'username' in value && 'expiresAt' in value &&
        typeof value.challengeId === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value.challengeId) &&
        typeof value.username === 'string' && typeof value.expiresAt === 'number' &&
        Number.isFinite(value.expiresAt) && value.expiresAt > now()) {
      current.value = { challengeId: value.challengeId, username: value.username, expiresAt: value.expiresAt }
    } else clear()
  } catch { clear() }
  function begin(challenge: { challengeId: string; expiresInSeconds: number }, username: string) {
    current.value = { challengeId: challenge.challengeId, username, expiresAt: now() + challenge.expiresInSeconds * 1000 }
    // Persist only challenge metadata, never the password, OTP code, or JWTs.
    try { storage?.setItem(key, JSON.stringify(current.value)) } catch { /* Keep this attempt in memory. */ }
  }
  function active() {
    if (current.value && current.value.expiresAt <= now()) clear()
    return current.value
  }
  return { current, begin, active, clear }
}
function browserStorage() {
  try { return typeof window === 'undefined' ? undefined : window.sessionStorage } catch { return undefined }
}
export const pendingLogin = createPendingLoginStore(browserStorage())

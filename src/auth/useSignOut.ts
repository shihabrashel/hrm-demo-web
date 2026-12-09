import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { logout, session } from './auth'

export function useSignOut() {
  const router = useRouter()
  const signingOut = ref(false)
  const signOutError = ref('')
  async function signOut() {
    if (signingOut.value) return
    signingOut.value = true
    signOutError.value = ''
    try {
      await logout()
      if (!session.value) await router.replace('/login')
    } catch {
      signOutError.value = 'Unable to sign out. Please try again.'
    } finally { signingOut.value = false }
  }
  return { signOut, signingOut, signOutError }
}

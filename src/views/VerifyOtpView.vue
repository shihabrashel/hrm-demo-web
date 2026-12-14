<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AuthLayout from '@/layouts/AuthLayout.vue'
import { verifyOtp } from '@/auth/auth'
import { pendingLogin } from '@/auth/pendingLogin'

const router = useRouter()
const challenge = pendingLogin.current
const code = ref('')
const codeInput = ref<HTMLInputElement>()
const submitting = ref(false)
const errorMessage = ref('')
const now = ref(Date.now())
const request = new AbortController()
const secondsRemaining = computed(() => Math.max(0, Math.ceil(((challenge.value?.expiresAt ?? 0) - now.value) / 1000)))
const expired = computed(() => secondsRemaining.value === 0)
const remainingLabel = computed(() => `${Math.floor(secondsRemaining.value / 60)}:${String(secondsRemaining.value % 60).padStart(2, '0')}`)
let timer: ReturnType<typeof setInterval> | undefined
async function submitCode() {
  if (submitting.value || !challenge.value) return
  now.value = Date.now()
  errorMessage.value = ''
  if (expired.value) { errorMessage.value = 'Your code has expired. Sign in again to request a new code.'; return }
  submitting.value = true
  try {
    const home = await verifyOtp(challenge.value.challengeId, code.value.trim(), request.signal)
    code.value = ''
    await router.replace(home)
  } catch (error) {
    if (!request.signal.aborted) {
      errorMessage.value = error instanceof Error ? error.message : 'Unable to verify your code.'
      submitting.value = false
      await nextTick()
      codeInput.value?.focus()
      codeInput.value?.select()
    }
  } finally { submitting.value = false }
}
async function restart() {
  if (submitting.value) return
  pendingLogin.clear()
  code.value = ''
  await router.replace('/login')
}
onMounted(() => {
  timer = setInterval(() => { now.value = Date.now() }, 1000)
  codeInput.value?.focus()
})
onBeforeUnmount(() => {
  request.abort()
  if (timer) clearInterval(timer)
  code.value = ''
})
</script>

<template>
  <AuthLayout>
    <p class="eyebrow form-eyebrow">VERIFY YOUR SIGN-IN</p>
    <h2>Check your email</h2>
    <p class="form-description">Enter the six-digit sign-in code sent to your registered email address.</p>
    <form @submit.prevent="submitCode" :aria-busy="submitting">
      <div class="verification-note"><span class="verification-icon" aria-hidden="true">✉</span><div><strong>One more step, {{ challenge?.username }}</strong><span>Check your inbox and spam folder for your sign-in code.</span></div></div>
      <div class="field"><label for="otp-code">Verification code</label><input id="otp-code" ref="codeInput" v-model="code" class="otp-input" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" minlength="6" maxlength="6" placeholder="000000" :disabled="submitting || expired" aria-describedby="otp-status" required /></div>
      <p id="otp-status" class="otp-status" :class="{ 'otp-expired': expired }">{{ expired ? 'This code has expired. Sign in again to request a new one.' : `Code expires in ${remainingLabel}` }}</p>
      <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>
      <button class="submit-button" type="submit" :disabled="submitting || expired"><span>{{ submitting ? 'Verifying…' : 'Verify and sign in' }}</span><span aria-hidden="true">→</span></button>
      <button class="back-button" type="button" :disabled="submitting" @click="restart">{{ expired ? 'Sign in again for a new code' : '← Back to sign in' }}</button>
      <p class="code-help">Need a new code? Go back and enter your password again.</p>
    </form>
    <p class="help-text">Need access? Contact your HR administrator.</p>
  </AuthLayout>
</template>

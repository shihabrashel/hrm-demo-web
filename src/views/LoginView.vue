<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthLayout from '@/layouts/AuthLayout.vue'
import { login } from '@/auth/auth'
import { pendingLogin } from '@/auth/pendingLogin'

const router = useRouter()
const route = useRoute()
const username = ref(pendingLogin.active()?.username ?? '')
const password = ref('')
const errorMessage = ref(route.query.reason === 'otp-expired' ? 'Your verification session has expired. Sign in again to request a new code.' : '')
const submitting = ref(false)
const showPassword = ref(false)
const request = new AbortController()
async function submit() {
  if (submitting.value) return
  errorMessage.value = ''
  submitting.value = true
  try {
    await login(username.value.trim(), password.value, request.signal)
    password.value = ''
    await router.push('/verify-otp')
  } catch (error) {
    if (!request.signal.aborted) errorMessage.value = error instanceof Error ? error.message : 'Unable to sign in.'
  } finally { submitting.value = false }
}
onBeforeUnmount(() => { request.abort(); password.value = '' })
</script>

<template>
  <AuthLayout>
    <p class="eyebrow form-eyebrow">YOUR WORKSPACE AWAITS</p>
    <h2>Welcome back</h2>
    <p class="form-description">Sign in to your account to get started.</p>
          <form @submit.prevent="submit" :aria-busy="submitting">
            <div class="field">
              <label for="username">Username</label>
              <input
                id="username"
                v-model="username"
                name="username"
                autocomplete="username"
                placeholder="Enter your username"
                :disabled="submitting"
                required
              />
            </div>
            <div class="field">
              <label for="password">Password</label>
              <div class="password-field">
                <input
                  id="password"
                  v-model="password"
                  name="password"
                  :type="showPassword ? 'text' : 'password'"
                  autocomplete="current-password"
                  placeholder="Enter your password"
                  :disabled="submitting"
                  required
                />
                <button
                  class="password-toggle"
                  type="button"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  :aria-pressed="showPassword"
                  @click="showPassword = !showPassword"
                >
                  {{ showPassword ? "Hide" : "Show" }}
                </button>
              </div>
            </div>
            <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>
            <button class="submit-button" type="submit" :disabled="submitting">
              <span>{{ submitting ? "Sending code…" : "Continue" }}</span
              ><span aria-hidden="true">→</span>
            </button>
          </form>

    <p class="help-text">Need access? Contact your HR administrator.</p>
  </AuthLayout>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { login } from "../auth/auth";

const router = useRouter();
const username = ref("");
const password = ref("");
const errorMessage = ref("");
const submitting = ref(false);
const showPassword = ref(false);

async function submit() {
  if (submitting.value) return;
  errorMessage.value = "";
  submitting.value = true;
  try {
    const home = await login(username.value.trim(), password.value);
    password.value = "";
    await router.replace(home);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Unable to sign in.";
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-shell" aria-label="Sign in to HRM">
      <aside class="intro">
        <div class="brand">
          <span class="brand-mark" aria-hidden="true">h.</span> HRM
          <span class="brand-label">WORKSPACE</span>
        </div>
        <div class="intro-copy">
          <p class="eyebrow">PEOPLE FIRST. EVERY DAY.</p>
          <h1>A better place<br />to work together.</h1>
          <p>
            Your people, your team, your everyday work.<br class="desktop-break" />
            All connected in one workspace.
          </p>
          <div class="workspace-art" aria-hidden="true">
            <div class="art-ring"></div>
            <div class="art-card">
              <span class="art-icon">✓</span>
              <div><strong>People at the heart</strong><span>Make every workday count.</span></div>
            </div>
            <span class="art-dot dot-one"></span><span class="art-dot dot-two"></span>
          </div>
        </div>
        <p class="intro-footer">Human resource management, made simple.</p>
      </aside>

      <div class="form-panel">
        <div class="form-content">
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
              <span>{{ submitting ? "Signing in…" : "Sign in" }}</span
              ><span aria-hidden="true">→</span>
            </button>
          </form>
          <p class="help-text">Need access? Contact your HR administrator.</p>
        </div>
        <p class="form-footer">Your team. Your workspace. One HRM.</p>
      </div>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 40px 24px;
}
.login-shell {
  width: 100%;
  max-width: 1060px;
  min-height: 660px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: white;
  border: 1px solid #e2e9e8;
  border-radius: 24px;
  overflow: hidden;
  box-shadow: 0 20px 70px #1b3b3410;
}
.intro {
  background: #123e36;
  color: #fff;
  padding: 40px;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.6px;
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: #d5ecad;
  color: #123e36;
  text-align: center;
  font-size: 28px;
  line-height: 33px;
}
.brand-label {
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 2px;
  color: #b3cbc4;
  border-left: 1px solid #ffffff35;
  margin-left: 4px;
  padding-left: 14px;
}
.intro-copy {
  margin-top: 70px;
}
.eyebrow {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 2px;
  color: #c4dfa8;
  margin: 0 0 16px;
}
h1 {
  font-size: clamp(30px, 3.5vw, 42px);
  line-height: 1.18;
  letter-spacing: -1.5px;
  margin: 0 0 22px;
  font-weight: 600;
}
.intro-copy > p:not(.eyebrow) {
  font-size: 14px;
  line-height: 1.8;
  color: #bfd2cb;
}
.workspace-art {
  height: 150px;
  position: relative;
  margin-top: 26px;
  display: grid;
  align-items: center;
}
.art-ring {
  position: absolute;
  width: 240px;
  height: 240px;
  border-radius: 50%;
  border: 1px solid #ffffff15;
  right: -25px;
  top: -20px;
  box-shadow:
    0 0 0 28px #ffffff04,
    0 0 0 56px #ffffff03;
}
.art-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  width: fit-content;
  padding: 18px 24px 18px 18px;
  background: #ffffff0d;
  border: 1px solid #ffffff20;
  border-radius: 14px;
  transform: rotate(-4deg);
}
.art-icon {
  background: #d5ecad;
  color: #174437;
  border-radius: 50%;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  font-size: 20px;
}
.art-card strong {
  display: block;
  font-size: 13px;
  font-weight: 500;
}
.art-card div > span {
  display: block;
  font-size: 11px;
  color: #bfd2cb;
}
.art-dot {
  position: absolute;
  border-radius: 50%;
  background: #d5ecad;
}
.dot-one {
  width: 10px;
  height: 10px;
  right: 35px;
  top: 10px;
}
.dot-two {
  width: 5px;
  height: 5px;
  left: 40px;
  bottom: 6px;
}
.intro-footer {
  margin: auto 0 0;
  padding-top: 32px;
  color: #9cbbb0;
  font-size: 11px;
}
.form-panel {
  padding: 60px 56px 28px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.form-content {
  margin: auto 0;
  padding: 24px 0;
}
.form-eyebrow {
  color: #618174;
  font-size: 9px;
}
h2 {
  font-size: 30px;
  letter-spacing: -1px;
  line-height: 1.3;
  margin: 0 0 10px;
  font-weight: 650;
}
.form-description {
  color: #78857f;
  font-size: 13px;
  margin: 0 0 32px;
}
.field {
  margin-bottom: 20px;
}
label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 8px;
}
input {
  width: 100%;
  height: 48px;
  border: 1px solid #dce3e0;
  border-radius: 8px;
  padding: 0 14px;
  color: #182b35;
  background: #fff;
  font-size: 13px;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}
input::placeholder {
  color: #98a29d;
}
input:focus {
  outline: none;
  border-color: #39765e;
  box-shadow: 0 0 0 3px #39765e18;
}
.password-field {
  position: relative;
}
.password-field input {
  padding-right: 64px;
}
.password-toggle {
  position: absolute;
  right: 8px;
  top: 8px;
  height: 32px;
  padding: 0 8px;
  background: transparent;
  border: 0;
  color: #527064;
  font-size: 11px;
  cursor: pointer;
}
button:focus-visible {
  outline: 3px solid #8cbca6;
  outline-offset: 3px;
}
.submit-button {
  width: 100%;
  height: 48px;
  border: 0;
  border-radius: 8px;
  padding: 0 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #174e3e;
  color: white;
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
  margin-top: 28px;
  transition: background 0.2s;
}
.submit-button:hover {
  background: #103c2f;
}
.submit-button:disabled {
  opacity: 0.65;
  cursor: wait;
}
.error-message {
  background: #fff2f0;
  color: #a33228;
  border: 1px solid #f2d2cd;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.help-text {
  color: #849088;
  text-align: center;
  font-size: 11px;
  margin-top: 24px;
}
.form-footer {
  color: #9ca69f;
  text-align: center;
  font-size: 10px;
  margin: 32px 0 0;
}
@media (max-width: 760px) {
  .login-page {
    padding: 20px;
  }
  .login-shell {
    max-width: 460px;
    grid-template-columns: 1fr;
    min-height: auto;
    border-radius: 18px;
  }
  .intro {
    padding: 28px;
  }
  .intro-copy {
    margin-top: 32px;
  }
  h1 {
    font-size: 30px;
  }
  .intro-copy > p:not(.eyebrow),
  .workspace-art,
  .intro-footer {
    display: none;
  }
  .form-panel {
    padding: 28px;
  }
  .form-content {
    padding: 4px 0;
  }
  .form-footer {
    margin-top: 24px;
  }
}
@media (prefers-reduced-motion: reduce) {
  input,
  .submit-button {
    transition: none;
  }
}
</style>

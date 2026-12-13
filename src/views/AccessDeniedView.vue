<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { useSignOut } from "@/auth/useSignOut";
import { homeForRoles, session } from "@/auth/auth";

const { signOut, signingOut, signOutError } = useSignOut();
const home = computed(() => (session.value ? homeForRoles(session.value.roles) : null));
</script>

<template>
  <main class="access-denied">
    <section class="message" aria-labelledby="access-title">
      <span class="icon" aria-hidden="true"
        ><svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M12 3 3 7v5c0 5 9 9 9 9s9-4 9-9V7l-9-4Z" />
          <path d="m9 9 6 6m0-6-6 6" /></svg
      ></span>
      <p class="eyebrow">403 · ACCESS DENIED</p>
      <h1 id="access-title">You are not permitted to access this page.</h1>
      <p class="description">
        Your account does not have the required permissions. Contact your HR administrator if you
        need access.
      </p>
      <div class="actions">
        <RouterLink v-if="home" :to="home" class="primary"
          >Go to my workspace <span aria-hidden="true">→</span></RouterLink
        ><button
          v-if="session"
          type="button"
          class="secondary"
          :disabled="signingOut"
          @click="signOut"
        >
          Sign out</button
        ><RouterLink v-else to="/login" class="primary">Sign in</RouterLink>
      </div>
      <p v-if="signOutError" role="alert" style="color: #a33228">{{ signOutError }}</p>
      <p class="footer">HRM · People first. Every day.</p>
    </section>
  </main>
</template>

<style scoped>
.access-denied {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: #f4f7f5;
}
.message {
  width: 100%;
  max-width: 560px;
  padding: 48px 40px 28px;
  background: white;
  border: 1px solid #e0e8e2;
  border-radius: 22px;
  text-align: center;
  box-shadow: 0 20px 70px #1b3b340a;
}
.icon {
  display: inline-grid;
  place-items: center;
  width: 72px;
  height: 72px;
  background: #edf3e5;
  color: #527451;
  border-radius: 22px;
  margin-bottom: 24px;
}
svg {
  width: 36px;
  height: 36px;
}
.eyebrow {
  font-size: 10px;
  letter-spacing: 2px;
  font-weight: 700;
  color: #799172;
  margin: 0 0 14px;
}
h1 {
  color: #203e30;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: -0.8px;
  line-height: 1.3;
  margin: 0 0 18px;
}
.description {
  color: #829083;
  font-size: 13px;
  line-height: 1.8;
  margin: 0;
}
.actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 30px;
}
.primary,
.secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 11px 18px;
  border-radius: 8px;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid #dce5df;
}
.primary {
  color: white;
  background: #174e3e;
  border-color: #174e3e;
}
.primary:hover {
  background: #103d30;
}
.secondary {
  color: #53725c;
  background: white;
}
.secondary:hover {
  background: #f1f6ed;
}
a:focus-visible,
button:focus-visible {
  outline: 3px solid #95b981;
  outline-offset: 4px;
}
.footer {
  font-size: 10px;
  color: #a0aa9c;
  margin: 40px 0 0;
}
@media (max-width: 480px) {
  .message {
    padding: 36px 24px 24px;
  }
  h1 {
    font-size: 24px;
  }
  .actions {
    flex-direction: column;
  }
}
</style>

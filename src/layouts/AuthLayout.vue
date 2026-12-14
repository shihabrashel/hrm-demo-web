<script setup lang="ts">
import "@/assets/auth.css"
</script>

<template>
  <main class="auth-layout login-page">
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
          <slot />
        </div>
        <p class="form-footer">Your team. Your workspace. One HRM.</p>
      </div>
    </section>
  </main>
</template>

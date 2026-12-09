<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { useSignOut } from '@/auth/useSignOut'
import MenuTree from '@/components/MenuTree.vue'
import { fetchMenus, type MenuItem } from '@/api/menus'
import { session } from '@/auth/auth'

const menus = ref<MenuItem[]>([])
const loading = ref(false)
const error = ref('')
const sidebarOpen = ref(false)
const route = useRoute()
const { signOut, signingOut, signOutError } = useSignOut()
const controller = new AbortController()
async function loadMenus() {
  if (loading.value || !session.value?.roles.includes('HR_ADMIN')) return
  loading.value = true
  error.value = ''
  try {
    menus.value = await fetchMenus(controller.signal)
  } catch (failure) {
    if (!controller.signal.aborted) error.value = failure instanceof Error ? failure.message : 'Unable to load the menu.'
  } finally {
    loading.value = false
  }
}
onMounted(loadMenus)
onBeforeUnmount(() => controller.abort())
</script>

<template>
  <div class="admin-layout">
    <aside class="sidebar" :class="{ open: sidebarOpen }">
      <RouterLink to="/hr-admin" class="brand"><span>h.</span> HRM <small>WORKSPACE</small></RouterLink>
      <p class="nav-label">WORKSPACE</p>
      <nav aria-label="Main navigation" @click="sidebarOpen = false">
        <RouterLink class="overview-link" to="/hr-admin">Overview</RouterLink>
        <p v-if="loading" class="menu-status" role="status">Loading menu…</p>
        <div v-else-if="error" class="menu-status" role="alert"><p>{{ error }}</p><button type="button" @click="loadMenus">Try again</button></div>
        <MenuTree v-else :items="menus" />
        <p v-if="!loading && !error && !menus.length" class="menu-status">No menu items available.</p>
      </nav>
      <div class="sidebar-footer"><span>HR administrator</span><button type="button" :disabled="signingOut" @click="signOut">Sign out</button></div>
    </aside>
    <div class="workspace">
      <header class="topbar"><button class="mobile-toggle" type="button" :aria-expanded="sidebarOpen" aria-label="Toggle navigation" @click="sidebarOpen = !sidebarOpen">☰</button><span>{{ route.meta.title ?? 'Workspace' }}</span><span class="role-badge">HR Admin</span></header>
      <main class="page-content"><p v-if="signOutError" role="alert" style="color: #a33228">{{ signOutError }}</p><RouterView /></main>
    </div>
  </div>
</template>

<style scoped>
.admin-layout { min-height: 100vh; display: flex; }
.sidebar { width: 260px; flex-shrink: 0; background: #123e36; color: white; padding: 30px 20px; display: flex; flex-direction: column; }
.brand { display: flex; align-items: center; gap: 10px; color: white; text-decoration: none; font-size: 23px; font-weight: 700; }
.brand > span { background: #d5ecad; color: #123e36; border-radius: 9px; width: 34px; text-align: center; }
.brand small { font-size: 8px; letter-spacing: 1.5px; color: #b3cbc4; margin-left: 4px; }
.nav-label { font-size: 10px; color: #8caea0; letter-spacing: 2px; margin: 48px 14px 14px; }
.overview-link { display: block; padding: 12px 14px; border-radius: 8px; margin-bottom: 12px; color: #bdd0c8; text-decoration: none; font-size: 14px; }
.overview-link.router-link-exact-active { background: #ffffff16; color: white; }
.menu-status { font-size: 13px; padding: 0 14px; color: #d4e1db; }
.menu-status button, .sidebar-footer button { background: transparent; border: 1px solid #ffffff40; border-radius: 6px; color: white; padding: 7px 12px; cursor: pointer; }
.sidebar-footer { margin-top: auto; padding-top: 48px; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; font-size: 12px; color: #a9c4b7; }
.workspace { flex: 1; min-width: 0; }
.topbar { min-height: 80px; background: white; border-bottom: 1px solid #e2e9e5; padding: 20px 40px; display: flex; align-items: center; gap: 16px; font-size: 14px; font-weight: 600; }
.role-badge { margin-left: auto; color: #37634e; background: #edf4eb; padding: 5px 12px; border-radius: 20px; font-size: 11px; }
.page-content { padding: 40px; max-width: 1400px; margin: auto; }
.mobile-toggle { display: none; }
@media (max-width: 760px) {
  .admin-layout { flex-direction: column; }
  .sidebar { display: none; width: 100%; }
  .sidebar.open { display: flex; }
  .nav-label { margin-top: 24px; }
  .sidebar-footer { padding-top: 24px; }
  .mobile-toggle { display: block; border: 1px solid #dce3e0; background: white; border-radius: 5px; padding: 5px 10px; cursor: pointer; }
  .topbar { padding: 16px 20px; }
  .page-content { padding: 24px 20px; }
}
</style>

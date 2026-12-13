<script setup lang="ts">
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import type { MenuItem } from "@/api/menus";

const props = defineProps<{ items: MenuItem[] }>();
const collapsed = ref(new Set<number>());
const sortedItems = computed(() =>
  [...props.items].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
);
const icons: Record<string, string> = {
  "file-text": "M14 2H6v20h14V8l-6-6Zm0 0v6h6M9 12h8M9 16h8",
  "scroll-text": "M8 3h12v14a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-2h12v2a3 3 0 0 0 6 0M8 3v12M11 7h6M11 11h6",
  "logs": "M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1",
  "list": "M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1",
  "history": "M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l3 2",
  building: "M4 21V3h16v18M9 21v-4h6v4M8 7h1m6 0h1M8 11h1m6 0h1",
  users:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8-7.87a4 4 0 0 1 0 7.75",
  user: "M20 21v-2a7 7 0 0 0-14 0v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  "calendar-days":
    "M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2m2 10h2m4 0h2m-8 4h2m4 0h2",
};
function toggle(id: number) {
  const next = new Set(collapsed.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  collapsed.value = next;
}
function internalPath(url: string | null): string | null {
  return url?.startsWith("/") && !url.startsWith("//") ? url : null;
}
</script>

<template>
  <ul class="menu-list">
    <li v-for="item in sortedItems" :key="item.id">
      <div class="menu-row">
        <RouterLink
          v-if="internalPath(item.navigateUrl)"
          :to="internalPath(item.navigateUrl)!"
          class="menu-link"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path :d="icons[item.icon ?? ''] ?? 'M4 4h16v16H4z'" />
          </svg>
          <span>{{ item.name }}</span>
        </RouterLink>
        <button
          v-else-if="item.children.length"
          class="menu-link group-label"
          type="button"
          :aria-expanded="!collapsed.has(item.id)"
          @click="toggle(item.id)"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            aria-hidden="true"
          >
            <path :d="icons[item.icon ?? ''] ?? 'M4 4h16v16H4z'" />
          </svg>
          <span>{{ item.name }}</span
          ><span class="chevron" aria-hidden="true">{{ collapsed.has(item.id) ? "›" : "⌄" }}</span>
        </button>
        <span v-else class="menu-link">{{ item.name }}</span>
        <button
          v-if="internalPath(item.navigateUrl) && item.children.length"
          class="toggle"
          type="button"
          :aria-label="`Toggle ${item.name} submenu`"
          :aria-expanded="!collapsed.has(item.id)"
          @click="toggle(item.id)"
        >
          ⌄
        </button>
      </div>
      <MenuTree
        v-if="item.children.length && !collapsed.has(item.id)"
        :items="item.children"
        class="submenu"
      />
    </li>
  </ul>
</template>

<style scoped>
.menu-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.menu-row {
  display: flex;
  margin: 4px 0;
}
.menu-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  width: 100%;
  color: #bdd0c8;
  text-decoration: none;
  border: 0;
  background: none;
  border-radius: 8px;
  font-size: 14px;
  text-align: left;
}
button.menu-link,
a.menu-link,
.toggle {
  cursor: pointer;
}
.menu-link:hover {
  background: #ffffff0d;
  color: white;
}
.menu-link.router-link-active {
  background: #d5ecad;
  color: #153f34;
  font-weight: 600;
}
svg {
  width: 19px;
  height: 19px;
  flex-shrink: 0;
}
.chevron {
  margin-left: auto;
}
.submenu {
  padding-left: 20px;
}
.toggle {
  background: none;
  border: 0;
  color: #bdd0c8;
}
button:focus-visible,
a:focus-visible {
  outline: 2px solid #d5ecad;
  outline-offset: 2px;
}
</style>

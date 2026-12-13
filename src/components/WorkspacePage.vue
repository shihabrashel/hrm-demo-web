<script setup lang="ts">
defineProps<{ title: string; description: string; emptyTitle: string; emptyDescription: string }>();
</script>

<template>
  <section>
    <p class="eyebrow">WORKSPACE</p>
    <h1>{{ title }}</h1>
    <p class="description">{{ description }}</p>
    <div class="empty-state">
      <span class="empty-icon" aria-hidden="true">▤</span>
      <h2>{{ emptyTitle }}</h2>
      <p>{{ emptyDescription }}</p>
    </div>
  </section>
</template>

<style scoped>
.eyebrow {
  font-size: 10px;
  letter-spacing: 2px;
  color: #618174;
  font-weight: 700;
  margin: 0 0 10px;
}
h1 {
  font-size: 30px;
  font-weight: 650;
  letter-spacing: -1px;
  margin: 0 0 8px;
}
.description {
  color: #78857f;
  font-size: 14px;
  margin: 0 0 32px;
}
.empty-state {
  background: white;
  border: 1px solid #e2e9e5;
  border-radius: 16px;
  padding: 64px 24px;
  text-align: center;
}
.empty-icon {
  display: inline-grid;
  place-items: center;
  width: 56px;
  height: 56px;
  color: #52735e;
  background: #edf4eb;
  border-radius: 14px;
  font-size: 28px;
}
h2 {
  font-size: 18px;
  font-weight: 600;
  margin: 20px 0 8px;
}
.empty-state p {
  color: #78857f;
  font-size: 13px;
  max-width: 420px;
  margin: auto;
}
</style>

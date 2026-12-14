<script setup lang="ts">
defineProps<{ pageIndex: number; count: number; loading: boolean; error: string; hasNext: boolean; hasPrevious: boolean }>()
const emit = defineEmits<{ previous: []; next: [] }>()
</script>
<template><div class="pagination"><div><span v-if="!loading && !error">{{ count }} {{ count === 1 ? 'record' : 'records' }} on this page</span><span v-else>Page {{ pageIndex + 1 }}</span><small v-if="!loading && !error && !hasNext">{{ count ? 'End of available records' : '' }}</small></div><nav aria-label="Log pagination"><button class="secondary" type="button" :disabled="loading || !hasPrevious" @click="emit('previous')">← Newer</button><span class="page-number" aria-current="page">{{ pageIndex + 1 }}</span><button class="secondary" type="button" :disabled="loading || !hasNext" @click="emit('next')">Older →</button></nav></div></template>

<style scoped>
.pagination { padding: 18px 24px; display: flex; align-items: center; justify-content: space-between; gap: 18px; }
.pagination > div > span { font-size: 11px; color: #89967d; }
.pagination small { font-size: 9px; }
.pagination nav { display: flex; align-items: center; gap: 10px; }
.page-number { min-width: 28px; text-align: center; font-size: 12px; color: #688159; }
.secondary { border-radius: 8px; padding: 10px 15px; font: inherit; font-size: 12px; font-weight: 600; border: 1px solid #dce5df; background: white; color: #4d695a; cursor: pointer; white-space: nowrap; }.secondary:disabled { opacity: .45; cursor: default; }.secondary:focus-visible { outline: 3px solid #95b981; outline-offset: 3px; }@media(max-width:760px) { .pagination { flex-wrap:wrap; padding:18px 16px; }.pagination nav { width:100%; justify-content:space-between; } }
</style>

<script setup lang="ts" generic="T extends { id: number }">
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue'
import type { LogPage, LogQuery } from '@/api/logs'
import { useCursorLogs } from '@/composables/useCursorLogs'
import CursorPagination from '@/components/CursorPagination.vue'
import { timezone } from './format'
import '@/assets/logs.css'

const props = defineProps<{
  title: string
  description: string
  eyebrow: string
  contextTitle: string
  contextDescription: string
  tableTitle: string
  detailsTitle: string
  fetchPage: (query: LogQuery, signal: AbortSignal) => Promise<LogPage<T>>
  filters: Omit<LogQuery, 'size' | 'beforeId'>
  validateFilters?: () => string
}>()
const emit = defineEmits<{ clear: [] }>()
const pageSize = ref(20)
const filterError = ref('')
const detailsDialog = ref<HTMLDialogElement>()
const selected = shallowRef<T | null>(null)
const { items, query, pageIndex, loading, error, hasNext, hasPrevious, load, reset, next, previous } = useCursorLogs<T, LogQuery>(
  (filters, beforeId, signal) => props.fetchPage({ ...filters, beforeId }, signal), { size: 20 },
)
const hasFilters = computed(() => !!query.value.level || !!query.value.entityId)
async function showDetails(row: T) {
  selected.value = row
  await nextTick()
  detailsDialog.value?.showModal()
}
function applyFilters() {
  filterError.value = props.validateFilters?.() ?? ''
  if (!filterError.value) void reset({ ...props.filters, size: pageSize.value })
}
async function clearFilters() {
  emit('clear')
  await nextTick()
  applyFilters()
}
function refresh() { void reset() }
onMounted(applyFilters)
</script>

<template>
  <section class="logs-page">
    <div class="page-heading"><div><p class="eyebrow">{{ eyebrow }}</p><h1>{{ title }}</h1><p class="subtitle">{{ description }}</p></div><button class="secondary" type="button" :disabled="loading" @click="refresh">↻ Refresh latest</button></div>
    <div class="log-context"><span class="context-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 3h8l4 4v14H4V3h4Zm6 0v6h6M8 13h8M8 17h5" /></svg></span><div><strong>{{ contextTitle }}</strong><p>{{ contextDescription }}</p></div><span class="readonly-tag">READ ONLY</span></div>
    <div class="directory">
      <div class="directory-heading"><div><h2>{{ tableTitle }}</h2><p>Newest IDs first · Times shown in {{ timezone }}</p></div><span class="page-tag">Page {{ pageIndex + 1 }}</span></div>
      <form class="filters" @submit.prevent="applyFilters"><slot name="filters" :error="filterError" /><label for="log-page-size">Rows per page<select id="log-page-size" v-model.number="pageSize"><option :value="10">10</option><option :value="20">20</option><option :value="50">50</option><option :value="100">100</option></select></label><div class="filter-actions"><button class="primary" type="submit">Apply filters</button><button class="clear-button" type="button" @click="clearFilters">Clear</button></div></form>
      <p v-if="filterError" id="filter-error" class="filter-error" role="alert">{{ filterError }}</p>
      <div v-if="loading" class="empty" role="status"><span class="loading-dots" aria-hidden="true">···</span><h3>Loading logs</h3><p>Getting the latest records for this page.</p></div>
      <div v-else-if="error" class="empty" role="alert"><h3>Unable to load logs</h3><p>{{ error }}</p><button class="secondary" type="button" @click="load">Try again</button></div>
      <div v-else-if="!items.length" class="empty"><span class="empty-icon" aria-hidden="true">▤</span><h3>No logs found</h3><p>{{ hasFilters ? 'Try clearing your filters to see more records.' : 'There are no records on this page.' }}</p><button v-if="hasFilters" class="secondary" type="button" @click="clearFilters">Clear filters</button></div>
      <div v-else class="table-wrap"><slot :items="items" :open-details="showDetails" /></div>
      <CursorPagination :page-index="pageIndex" :count="items.length" :loading="loading" :error="error" :has-next="hasNext" :has-previous="hasPrevious" @previous="previous" @next="next" />
    </div>
    <dialog ref="detailsDialog" aria-labelledby="log-details-title"><div class="dialog-heading"><div><p class="eyebrow">LOG RECORD #{{ selected?.id }}</p><h2 id="log-details-title">{{ detailsTitle }}</h2></div><button class="close-button" type="button" aria-label="Close details" @click="detailsDialog?.close()">×</button></div><slot v-if="selected" name="details" :record="selected" /><div class="dialog-footer"><button class="secondary" type="button" @click="detailsDialog?.close()">Close</button></div></dialog>
  </section>
</template>

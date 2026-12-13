<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { logsApi, type ApplicationLog, type AuditLog, type LogLevel } from '@/api/logs'
import { useCursorLogs } from '@/composables/useCursorLogs'

const props = defineProps<{ kind: 'application' | 'EMPLOYEE' | 'USER' }>()
type Row = ApplicationLog | AuditLog
type Filters = { size: number; level?: LogLevel; entityId?: number }
const isApplication = computed(() => props.kind === 'application')
const title = computed(() => isApplication.value ? 'Application log' : props.kind === 'EMPLOYEE' ? 'Employee audit log' : 'User audit log')
const description = computed(() => isApplication.value ? 'Explore application events, warnings, and errors.' : `Track changes to ${props.kind === 'EMPLOYEE' ? 'employee records' : 'user accounts'} and see who made them.`)
const draftLevel = ref('')
const draftEntityId = ref('')
const pageSize = ref(20)
const filterError = ref('')
const detailsDialog = ref<HTMLDialogElement>()
const selected = ref<Row | null>(null)
const { items, query, pageIndex, loading, error, hasNext, hasPrevious, load, reset, next, previous } = useCursorLogs<Row, Filters>(
  (filters, beforeId, signal) => props.kind === 'application'
    ? logsApi.application({ ...filters, beforeId }, signal)
    : logsApi.audit(props.kind, { ...filters, beforeId }, signal),
  { size: 20 },
)
const applicationRows = computed(() => items.value as ApplicationLog[])
const auditRows = computed(() => items.value as AuditLog[])
const selectedApplication = computed(() => selected.value && 'loggedAt' in selected.value ? selected.value : null)
const selectedAudit = computed(() => selected.value && 'changedAt' in selected.value ? selected.value : null)
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
const dateFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}
function formatJson(value: unknown): string { return JSON.stringify(value, null, 2) ?? 'No changes recorded.' }
function changeSummary(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'View change details'
  const fields = Object.keys(value)
  return fields.length ? fields.slice(0, 3).join(', ') + (fields.length > 3 ? ` +${fields.length - 3} more` : '') : 'No changes recorded'
}
function badgeClass(value: string) { return value.toLowerCase().replace(/[^a-z-]/g, '') }
async function showDetails(row: Row) {
  selected.value = row
  await nextTick()
  detailsDialog.value?.showModal()
}
function applyFilters() {
  filterError.value = ''
  const filters: Filters = { size: pageSize.value }
  if (isApplication.value && draftLevel.value) filters.level = draftLevel.value as LogLevel
  if (!isApplication.value && draftEntityId.value.trim()) {
    const idText = draftEntityId.value.trim()
    const id = Number(idText)
    if (!/^\d+$/.test(idText) || !Number.isSafeInteger(id) || id < 1) {
      filterError.value = 'Enter a positive whole-number ID.'
      return
    }
    filters.entityId = id
  }
  void reset(filters)
}
function clearFilters() {
  draftLevel.value = ''
  draftEntityId.value = ''
  applyFilters()
}
function refresh() { void reset() }
watch(() => props.kind, () => {
  draftLevel.value = ''
  draftEntityId.value = ''
  filterError.value = ''
  selected.value = null
  detailsDialog.value?.close()
  void reset({ size: pageSize.value })
}, { immediate: true })
</script>

<template>
  <section class="logs-page">
    <div class="page-heading"><div><p class="eyebrow">{{ isApplication ? 'SYSTEM ACTIVITY' : 'CHANGE HISTORY' }}</p><h1>{{ title }}</h1><p class="subtitle">{{ description }}</p></div><button class="secondary" type="button" :disabled="loading" @click="refresh"><span aria-hidden="true">↻</span> Refresh latest</button></div>
    <div class="log-context"><span class="context-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 3h8l4 4v14H4V3h4Zm6 0v6h6M8 13h8M8 17h5" /></svg></span><div><strong>{{ isApplication ? 'A clearer view of your application' : 'Every change tells a story' }}</strong><p>{{ isApplication ? 'Inspect events and open a record to read its complete message.' : 'Open a record to inspect its captured changes, actor, and source.' }}</p></div><span class="readonly-tag">READ ONLY</span></div>
    <div class="directory">
      <div class="directory-heading"><div><h2>{{ isApplication ? 'Application events' : 'Audit trail' }}</h2><p>Newest IDs first · Times shown in {{ timezone }}</p></div><span class="page-tag">Page {{ pageIndex + 1 }}</span></div>
      <form class="filters" @submit.prevent="applyFilters">
        <label v-if="isApplication" for="log-level">Severity<select id="log-level" v-model="draftLevel"><option value="">All levels</option><option value="INFO">Info</option><option value="WARN">Warning</option><option value="ERROR">Error</option><option value="CRITICAL">Critical</option></select></label>
        <label v-else for="log-entity">{{ kind === 'EMPLOYEE' ? 'Employee ID' : 'User ID' }}<input id="log-entity" v-model="draftEntityId" type="text" inputmode="numeric" placeholder="All records" :aria-invalid="!!filterError" :aria-describedby="filterError ? 'filter-error' : undefined" /></label>
        <label for="log-page-size">Rows per page<select id="log-page-size" v-model.number="pageSize"><option :value="10">10</option><option :value="20">20</option><option :value="50">50</option><option :value="100">100</option></select></label>
        <div class="filter-actions"><button class="primary" type="submit">Apply filters</button><button class="clear-button" type="button" @click="clearFilters">Clear</button></div>
      </form>
      <p v-if="filterError" id="filter-error" class="filter-error" role="alert">{{ filterError }}</p>
      <div v-if="loading" class="empty" role="status"><span class="loading-dots" aria-hidden="true">···</span><h3>Loading logs</h3><p>Getting the latest records for this page.</p></div>
      <div v-else-if="error" class="empty" role="alert"><h3>Unable to load logs</h3><p>{{ error }}</p><button class="secondary" type="button" @click="load">Try again</button></div>
      <div v-else-if="!items.length" class="empty"><span class="empty-icon" aria-hidden="true">▤</span><h3>No logs found</h3><p>{{ query.level || query.entityId ? 'Try clearing your filters to see more records.' : 'There are no records on this page.' }}</p><button v-if="query.level || query.entityId" class="secondary" type="button" @click="clearFilters">Clear filters</button></div>
      <div v-else class="table-wrap"><table v-if="isApplication"><caption class="sr-only">Application log records</caption><thead><tr><th scope="col">Time / ID</th><th scope="col">Severity</th><th scope="col">Event</th><th scope="col">Message</th><th scope="col">User</th><th scope="col"><span class="sr-only">Details</span></th></tr></thead><tbody><tr v-for="row in applicationRows" :key="row.id"><td class="time-cell"><time :datetime="row.loggedAt">{{ formatDate(row.loggedAt) }}</time><small>#{{ row.id }}</small></td><td><span class="badge" :class="badgeClass(row.level)">{{ row.level }}</span></td><td><code>{{ row.eventCode }}</code></td><td><span class="message-preview">{{ row.message }}</span></td><td class="nowrap">{{ row.userId === null ? 'System' : `#${row.userId}` }}</td><td><button class="detail-button" type="button" :aria-label="`View application log ${row.id}`" @click="showDetails(row)">Details <span aria-hidden="true">↗</span></button></td></tr></tbody></table>
      <table v-else><caption class="sr-only">{{ title }} records</caption><thead><tr><th scope="col">Time / ID</th><th scope="col">Action</th><th scope="col">{{ kind === 'EMPLOYEE' ? 'Employee' : 'User' }}</th><th scope="col">Changed by</th><th scope="col">Changes / source</th><th scope="col"><span class="sr-only">Details</span></th></tr></thead><tbody><tr v-for="row in auditRows" :key="row.id"><td class="time-cell"><time :datetime="row.changedAt">{{ formatDate(row.changedAt) }}</time><small>#{{ row.id }}</small></td><td><span class="badge" :class="badgeClass(row.action)">{{ row.action }}</span></td><td>#{{ row.entityId }}</td><td><span>{{ row.changedByUsername ?? (row.changedBy === null ? 'System' : `User #${row.changedBy}`) }}</span><small v-if="row.changedByUsername && row.changedBy !== null">ID: {{ row.changedBy }}</small></td><td><span class="change-preview">{{ changeSummary(row.changes) }}</span><small>{{ row.changeSource ?? 'Source not recorded' }}</small></td><td><button class="detail-button" type="button" :aria-label="`View audit log ${row.id}`" @click="showDetails(row)">Details <span aria-hidden="true">↗</span></button></td></tr></tbody></table></div>
      <div class="pagination"><div><span v-if="!loading && !error">{{ items.length }} {{ items.length === 1 ? 'record' : 'records' }} on this page</span><span v-else>Page {{ pageIndex + 1 }}</span><small v-if="!loading && !error && !hasNext">{{ items.length ? 'End of available records' : '' }}</small></div><nav aria-label="Log pagination"><button class="secondary" type="button" :disabled="loading || !hasPrevious" @click="previous">← Newer</button><span class="page-number" aria-current="page">{{ pageIndex + 1 }}</span><button class="secondary" type="button" :disabled="loading || !hasNext" @click="next">Older →</button></nav></div>
    </div>
    <dialog ref="detailsDialog" aria-labelledby="log-details-title"><div class="dialog-heading"><div><p class="eyebrow">LOG RECORD #{{ selected?.id }}</p><h2 id="log-details-title">{{ selectedApplication ? 'Application event' : 'Audit record' }}</h2></div><button class="close-button" type="button" aria-label="Close details" @click="detailsDialog?.close()">×</button></div><template v-if="selectedApplication"><dl class="details"><div><dt>Time · {{ timezone }}</dt><dd><time :datetime="selectedApplication.loggedAt">{{ formatDate(selectedApplication.loggedAt) }}</time></dd></div><div><dt>Severity</dt><dd><span class="badge" :class="badgeClass(selectedApplication.level)">{{ selectedApplication.level }}</span></dd></div><div><dt>Event code</dt><dd>{{ selectedApplication.eventCode }}</dd></div><div><dt>User</dt><dd>{{ selectedApplication.userId === null ? 'System' : `#${selectedApplication.userId}` }}</dd></div></dl><h3 class="payload-title">Full message</h3><pre class="payload">{{ selectedApplication.message }}</pre></template><template v-if="selectedAudit"><dl class="details"><div><dt>Time · {{ timezone }}</dt><dd><time :datetime="selectedAudit.changedAt">{{ formatDate(selectedAudit.changedAt) }}</time></dd></div><div><dt>Action</dt><dd><span class="badge" :class="badgeClass(selectedAudit.action)">{{ selectedAudit.action }}</span></dd></div><div><dt>Entity</dt><dd>{{ selectedAudit.entityType }} #{{ selectedAudit.entityId }}</dd></div><div><dt>Changed by</dt><dd>{{ selectedAudit.changedByUsername ?? (selectedAudit.changedBy === null ? 'System' : `User #${selectedAudit.changedBy}`) }}<span v-if="selectedAudit.changedByUsername && selectedAudit.changedBy !== null"> · #{{ selectedAudit.changedBy }}</span></dd></div><div><dt>Source</dt><dd>{{ selectedAudit.changeSource ?? 'Not recorded' }}</dd></div></dl><h3 class="payload-title">Captured changes</h3><pre class="payload">{{ formatJson(selectedAudit.changes) }}</pre></template><div class="dialog-footer"><button class="secondary" type="button" @click="detailsDialog?.close()">Close</button></div></dialog>
  </section>
</template>

<style scoped>
.page-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 28px; }.eyebrow { color: #688573; font-size: 10px; letter-spacing: 2px; font-weight: 700; margin: 0 0 9px; }h1 { font-size: 32px; line-height: 1.2; letter-spacing: -1px; margin: 0 0 10px; font-weight: 650; }.subtitle { color: #819086; font-size: 13px; margin: 0; }button { cursor: pointer; }button:disabled { opacity: .45; cursor: default; }.primary, .secondary { border-radius: 8px; padding: 10px 15px; font: inherit; font-size: 12px; font-weight: 600; border: 1px solid #dce5df; white-space: nowrap; }.primary { background: #174e3e; color: white; border-color: #174e3e; }.primary:hover { background: #103d30; }.secondary { background: white; color: #4d695a; }.secondary:hover:not(:disabled) { background: #f3f7f0; }.log-context { display: flex; align-items: center; gap: 16px; background: #eaf1e3; border: 1px solid #dfe9d5; border-radius: 14px; padding: 20px 24px; margin-bottom: 24px; }.context-icon { display: grid; place-items: center; width: 42px; height: 42px; color: #638452; background: #f7faf3; border-radius: 12px; flex-shrink: 0; }svg { width: 23px; height: 23px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }.log-context strong { font-size: 13px; font-weight: 600; color: #49683e; }.log-context p { font-size: 11px; color: #819174; margin: 5px 0 0; }.readonly-tag { margin-left: auto; font-size: 8px; letter-spacing: 1.5px; color: #859779; white-space: nowrap; }.directory { border: 1px solid #e1e8e2; border-radius: 14px; background: white; overflow: hidden; }.directory-heading { display: flex; align-items: center; justify-content: space-between; padding: 24px; gap: 16px; }h2 { font-size: 17px; font-weight: 600; margin: 0; letter-spacing: -.3px; }.directory-heading p { margin: 4px 0 0; font-size: 11px; color: #8a978d; }.page-tag { font-size: 10px; color: #7e9177; background: #f2f6ed; border-radius: 20px; padding: 5px 12px; }.filters { display: flex; gap: 16px; padding: 0 24px 24px; align-items: end; flex-wrap: wrap; }.filters label { display: flex; flex-direction: column; gap: 7px; font-size: 11px; color: #72866f; }.filters input, .filters select { height: 40px; border: 1px solid #dfe6dd; border-radius: 7px; padding: 0 12px; background: white; color: #385338; font: inherit; font-size: 12px; min-width: 140px; }.filters input { max-width: 220px; }.filter-actions { display: flex; gap: 14px; align-items: center; }.clear-button { border: 0; background: transparent; color: #87967f; font-size: 11px; padding: 10px; }.filter-error { color: #a04a40; background: #fff2ee; border-radius: 8px; margin: 0 24px 20px; padding: 10px 14px; font-size: 12px; }.table-wrap { overflow-x: auto; }table { width: 100%; border-collapse: collapse; text-align: left; font-size: 12px; }th { color: #87957e; background: #f8faf6; font-size: 9px; letter-spacing: 1px; text-transform: uppercase; font-weight: 600; border-block: 1px solid #edf1e9; padding: 13px 20px; white-space: nowrap; }td { padding: 17px 20px; border-bottom: 1px solid #eef2eb; vertical-align: top; color: #586c50; }tbody tr:hover { background: #fcfdfb; }.time-cell { min-width: 170px; font-size: 11px; }.time-cell time { color: #405738; }small { display: block; margin-top: 5px; font-size: 10px; color: #99a38f; }.badge { display: inline-block; color: #57794b; background: #edf5e7; border-radius: 6px; padding: 4px 8px; font-size: 9px; font-weight: 600; white-space: nowrap; }.badge.info { color: #52788c; background: #edf4f8; }.badge.warn { color: #a17b2d; background: #fff6df; }.badge.error, .badge.deleted { color: #ad6256; background: #fff0eb; }.badge.critical { color: #9c3d4a; background: #fbe6ea; }.badge.updated { color: #647da2; background: #edf2fb; }code { font-size: 10px; color: #738469; overflow-wrap: anywhere; }.message-preview, .change-preview { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; min-width: 180px; max-width: 350px; line-height: 1.8; font-size: 11px; }.nowrap { white-space: nowrap; }.detail-button { border: 0; background: transparent; color: #648252; font-size: 10px; padding: 3px 0; white-space: nowrap; }.detail-button:hover { text-decoration: underline; }.empty { padding: 54px 24px; text-align: center; border-top: 1px solid #edf1e9; }.empty h3 { font-size: 16px; font-weight: 600; color: #4c6742; margin: 16px 0 8px; }.empty p { font-size: 12px; color: #8a9880; max-width: 460px; margin: 0 auto 20px; }.empty-icon { display: inline-grid; place-items: center; width: 52px; height: 52px; border-radius: 14px; background: #f1f6eb; color: #87a273; font-size: 27px; }.loading-dots { font-size: 32px; color: #8ca275; }.pagination { padding: 18px 24px; display: flex; align-items: center; justify-content: space-between; gap: 18px; }.pagination > div > span { font-size: 11px; color: #89967d; }.pagination small { font-size: 9px; }.pagination nav { display: flex; align-items: center; gap: 10px; }.page-number { min-width: 28px; text-align: center; font-size: 12px; color: #688159; }dialog { border: 1px solid #dfe7d9; border-radius: 18px; width: min(760px, calc(100vw - 32px)); max-height: calc(100dvh - 48px); padding: 28px; overflow-y: auto; color: #385030; box-shadow: 0 24px 100px #14332130; }dialog::backdrop { background: #132b2366; backdrop-filter: blur(3px); }.dialog-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 24px; }.dialog-heading h2 { font-size: 22px; }.close-button { border: 0; border-radius: 8px; background: #f3f7ee; width: 32px; height: 32px; color: #819474; font-size: 22px; }.details { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }dt { color: #8b9c7f; font-size: 10px; }dd { margin: 6px 0 0; font-size: 12px; overflow-wrap: anywhere; }.payload-title { font-size: 12px; margin: 26px 0 10px; font-weight: 600; }.payload { background: #f6f8f3; border: 1px solid #e9eee3; border-radius: 10px; padding: 18px; color: #5f7453; white-space: pre-wrap; overflow-wrap: anywhere; font: 11px/1.9 ui-monospace, SFMono-Regular, Consolas, monospace; max-height: 380px; overflow-y: auto; }.dialog-footer { display: flex; justify-content: flex-end; margin-top: 20px; }button:focus-visible, input:focus-visible, select:focus-visible { outline: 3px solid #95b981; outline-offset: 3px; }.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }@media (max-width: 760px) { .page-heading { align-items: flex-start; flex-wrap: wrap; }h1 { font-size: 28px; }.log-context { padding: 18px; }.readonly-tag { display: none; }.directory-heading { padding: 20px 16px; }.filters { padding: 0 16px 20px; gap: 14px; }.pagination { flex-wrap: wrap; padding: 18px 16px; }.pagination nav { width: 100%; justify-content: space-between; }dialog { padding: 22px; }.details { grid-template-columns: 1fr; }th, td { padding-inline: 16px; } }
</style>

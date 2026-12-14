<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { logsApi, type AuditEntityType, type LogQuery } from '@/api/logs'
import LogBrowser from '@/components/log-viewers/LogBrowser.vue'
import AuditLogTable from '@/components/log-viewers/AuditLogTable.vue'
import AuditLogDetails from '@/components/log-viewers/AuditLogDetails.vue'
const props = defineProps<{ entityType: AuditEntityType }>()
const entityId = ref('')
const filters = computed(() => ({ entityId: entityId.value.trim() ? Number(entityId.value.trim()) : undefined }))
const title = computed(() => props.entityType === 'EMPLOYEE' ? 'Employee audit log' : 'User audit log')
const description = computed(() => `Track changes to ${props.entityType === 'EMPLOYEE' ? 'employee records' : 'user accounts'} and see who made them.`)
function fetchPage(query: LogQuery, signal: AbortSignal) { return logsApi.audit(props.entityType, query, signal) }
function validateFilters() {
  const value = entityId.value.trim()
  return value && (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1) ? 'Enter a positive whole-number ID.' : ''
}
watch(() => props.entityType, () => { entityId.value = '' }, { flush: 'sync' })
</script>
<template>
  <LogBrowser :key="entityType" :title="title" :description="description" eyebrow="CHANGE HISTORY" context-title="Every change tells a story" context-description="Open a record to inspect its captured changes, actor, and source." table-title="Audit trail" details-title="Audit record" :filters="filters" :fetch-page="fetchPage" :validate-filters="validateFilters" @clear="entityId = ''">
    <template #filters="{ error }"><label for="log-entity">{{ entityType === 'EMPLOYEE' ? 'Employee ID' : 'User ID' }}<input id="log-entity" v-model="entityId" type="text" inputmode="numeric" placeholder="All records" :aria-invalid="!!error" :aria-describedby="error ? 'filter-error' : undefined" /></label></template>
    <template #default="{ items, openDetails }"><AuditLogTable :items="items" :entity-type="entityType" @select="openDetails" /></template>
    <template #details="{ record }"><AuditLogDetails :record="record" /></template>
  </LogBrowser>
</template>

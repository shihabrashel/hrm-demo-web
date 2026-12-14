<script setup lang="ts">
import { computed, ref } from 'vue'
import { logsApi, type LogLevel } from '@/api/logs'
import LogBrowser from '@/components/log-viewers/LogBrowser.vue'
import ApplicationLogTable from '@/components/log-viewers/ApplicationLogTable.vue'
import ApplicationLogDetails from '@/components/log-viewers/ApplicationLogDetails.vue'
const level = ref<LogLevel | ''>('')
const filters = computed(() => ({ level: level.value || undefined }))
</script>
<template>
  <LogBrowser title="Application log" description="Explore application events, warnings, and errors." eyebrow="SYSTEM ACTIVITY" context-title="A clearer view of your application" context-description="Inspect events and open a record to read its complete message." table-title="Application events" details-title="Application event" :filters="filters" :fetch-page="logsApi.application" @clear="level = ''">
    <template #filters><label for="log-level">Severity<select id="log-level" v-model="level"><option value="">All levels</option><option value="INFO">Info</option><option value="WARN">Warning</option><option value="ERROR">Error</option><option value="CRITICAL">Critical</option></select></label></template>
    <template #default="{ items, openDetails }"><ApplicationLogTable :items="items" @select="openDetails" /></template>
    <template #details="{ record }"><ApplicationLogDetails :record="record" /></template>
  </LogBrowser>
</template>

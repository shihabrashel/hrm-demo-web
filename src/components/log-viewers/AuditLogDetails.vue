<script setup lang="ts">
import type { AuditLog } from '@/api/logs'
import { formatDate, badgeClass, formatJson, timezone } from './format'
defineProps<{ record: AuditLog }>()
</script>
<template><dl class="details"><div><dt>Time · {{ timezone }}</dt><dd><time :datetime="record.changedAt">{{ formatDate(record.changedAt) }}</time></dd></div><div><dt>Action</dt><dd><span class="badge" :class="badgeClass(record.action)">{{ record.action }}</span></dd></div><div><dt>Entity</dt><dd>{{ record.entityType }} #{{ record.entityId }}</dd></div><div><dt>Changed by</dt><dd>{{ record.changedByUsername ?? (record.changedBy === null ? 'System' : `User #${record.changedBy}`) }}<span v-if="record.changedByUsername && record.changedBy !== null"> · #{{ record.changedBy }}</span></dd></div><div><dt>Source</dt><dd>{{ record.changeSource ?? 'Not recorded' }}</dd></div></dl><h3 class="payload-title">Captured changes</h3><pre class="payload">{{ formatJson(record.changes) }}</pre></template>

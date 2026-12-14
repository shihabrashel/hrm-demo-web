<script setup lang="ts">
import type { ApplicationLog } from '@/api/logs'
import { formatDate, badgeClass, timezone } from './format'
defineProps<{ record: ApplicationLog }>()
</script>
<template><dl class="details"><div><dt>Time · {{ timezone }}</dt><dd><time :datetime="record.loggedAt">{{ formatDate(record.loggedAt) }}</time></dd></div><div><dt>Severity</dt><dd><span class="badge" :class="badgeClass(record.level)">{{ record.level }}</span></dd></div><div><dt>Event code</dt><dd>{{ record.eventCode }}</dd></div><div><dt>User</dt><dd>{{ record.userId === null ? 'System' : `#${record.userId}` }}</dd></div></dl><h3 class="payload-title">Full message</h3><pre class="payload">{{ record.message }}</pre></template>

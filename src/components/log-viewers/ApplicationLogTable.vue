<script setup lang="ts">
import type { ApplicationLog } from '@/api/logs'
import { formatDate, badgeClass } from './format'
defineProps<{ items: ApplicationLog[] }>()
const emit = defineEmits<{ select: [row: ApplicationLog] }>()
</script>
<template><table><caption class="sr-only">Application log records</caption><thead><tr><th scope="col">Time / ID</th><th scope="col">Severity</th><th scope="col">Event</th><th scope="col">Message</th><th scope="col">User</th><th scope="col"><span class="sr-only">Details</span></th></tr></thead><tbody><tr v-for="row in items" :key="row.id"><td class="time-cell"><time :datetime="row.loggedAt">{{ formatDate(row.loggedAt) }}</time><small>#{{ row.id }}</small></td><td><span class="badge" :class="badgeClass(row.level)">{{ row.level }}</span></td><td><code>{{ row.eventCode }}</code></td><td><span class="message-preview">{{ row.message }}</span></td><td class="nowrap">{{ row.userId === null ? 'System' : `#${row.userId}` }}</td><td><button class="detail-button" type="button" :aria-label="`View application log ${row.id}`" @click="emit('select', row)">Details <span aria-hidden="true">↗</span></button></td></tr></tbody></table></template>

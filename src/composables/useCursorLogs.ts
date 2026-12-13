import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import type { LogPage } from '@/api/logs'

/** Keep visited cursors, since this API intentionally does not return a total count. */
export function useCursorLogs<T, Q>(fetchPage: (query: Q, cursor: number | undefined, signal: AbortSignal) => Promise<LogPage<T>>, initialQuery: Q) {
  const items = shallowRef<T[]>([])
  const query = shallowRef(initialQuery)
  const cursors = ref<(number | undefined)[]>([undefined])
  const pageIndex = ref(0)
  const nextBeforeId = ref<number | null>(null)
  const loading = ref(false)
  const error = ref('')
  let request: AbortController | undefined
  const hasPrevious = computed(() => pageIndex.value > 0)
  const hasNext = computed(() => nextBeforeId.value !== null && !error.value)

  async function load() {
    request?.abort()
    const current = new AbortController()
    request = current
    loading.value = true
    error.value = ''
    items.value = []
    nextBeforeId.value = null
    try {
      const result = await fetchPage(query.value, cursors.value[pageIndex.value], current.signal)
      if (current.signal.aborted || request !== current) return
      items.value = result.items
      nextBeforeId.value = result.nextBeforeId
    } catch (failure) {
      if (!current.signal.aborted && request === current) {
        error.value = failure instanceof Error ? failure.message : 'Unable to load logs. Please try again.'
      }
    } finally {
      if (request === current) loading.value = false
    }
  }
  function reset(nextQuery: Q = query.value) {
    query.value = nextQuery
    cursors.value = [undefined]
    pageIndex.value = 0
    return load()
  }
  function next() {
    if (loading.value || !hasNext.value) return
    cursors.value = [...cursors.value.slice(0, pageIndex.value + 1), nextBeforeId.value!]
    pageIndex.value++
    return load()
  }
  function previous() {
    if (loading.value || !hasPrevious.value) return
    pageIndex.value--
    return load()
  }
  onScopeDispose(() => request?.abort())
  return { items, query, pageIndex, nextBeforeId, loading, error, hasPrevious, hasNext, load, reset, next, previous }
}

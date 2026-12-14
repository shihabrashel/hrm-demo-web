export const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
const dateFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
export function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}
export function formatJson(value: unknown): string { return JSON.stringify(value, null, 2) ?? 'No changes recorded.' }
export function changeSummary(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return 'View change details'
  const fields = Object.keys(value)
  return fields.length ? fields.slice(0, 3).join(', ') + (fields.length > 3 ? ` +${fields.length - 3} more` : '') : 'No changes recorded'
}
export function badgeClass(value: string) { return value.toLowerCase().replace(/[^a-z-]/g, '') }

import { http } from './http'

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'CRITICAL'
export type AuditEntityType = 'EMPLOYEE' | 'USER'
export interface LogPage<T> { items: T[]; nextBeforeId: number | null }
export interface ApplicationLog {
  id: number
  loggedAt: string
  level: LogLevel
  eventCode: string
  message: string
  userId: number | null
}
export interface AuditLog {
  id: number
  entityType: AuditEntityType
  entityId: number
  action: string
  changes: unknown
  changedBy: number | null
  changedByUsername: string | null
  changeSource: string | null
  changedAt: string
}
export interface LogQuery { size: number; beforeId?: number; level?: LogLevel; entityId?: number }
function queryString(query: LogQuery, entityType?: AuditEntityType) {
  const params = new URLSearchParams()
  params.set('size', String(query.size))
  if (query.beforeId !== undefined) params.set('beforeId', String(query.beforeId))
  if (entityType) params.set('entityType', entityType)
  if (query.level) params.set('level', query.level)
  if (query.entityId !== undefined) params.set('entityId', String(query.entityId))
  return params.toString()
}
export const logsApi = {
  application: (query: LogQuery, signal?: AbortSignal) => http.get<LogPage<ApplicationLog>>(`/logs/application?${queryString(query)}`, { signal }),
  audit: (entityType: AuditEntityType, query: LogQuery, signal?: AbortSignal) => http.get<LogPage<AuditLog>>(`/logs/audit?${queryString(query, entityType)}`, { signal }),
}

import { http } from './http'

export interface UserAccount {
  id: number
  employeeId: number
  username: string
  active: boolean
}
export interface CreateUser {
  employeeId: number
  email: string
  username: string
  password: string
}
export interface UpdateUser {
  isActive: boolean
  password?: string
}
export const usersApi = {
  list: (signal?: AbortSignal) => http.get<UserAccount[]>('/users', { signal }),
  get: (id: number, signal?: AbortSignal) => http.get<UserAccount>(`/users/${id}`, { signal }),
  create: (data: CreateUser) => http.post<UserAccount>('/users', data),
  update: (id: number, data: UpdateUser) => http.put<UserAccount>(`/users/${id}`, data),
  delete: (id: number) => http.delete<void>(`/users/${id}`),
}

export function validateUserPassword(password: string, optional = false): string {
  if (optional && password === '') return ''
  if (!password.trim()) return 'Password is required and cannot contain only spaces.'
  if (password.length < 8) return 'Use at least 8 characters for the password.'
  if (new TextEncoder().encode(password).length > 72) return 'Password must be at most 72 bytes. Non-English characters can use more than one byte.'
  return ''
}

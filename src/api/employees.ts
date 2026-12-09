import { http } from './http'

export interface Employee {
  id: number
  employeeCode: string
  fullName: string
  active: boolean
}
export interface CreateEmployee {
  employeeCode: string
  fullName: string
}
export interface UpdateEmployee extends CreateEmployee {
  isActive: boolean
}
export const employeesApi = {
  list: (signal?: AbortSignal) => http.get<Employee[]>('/employees', { signal }),
  get: (id: number, signal?: AbortSignal) => http.get<Employee>(`/employees/${id}`, { signal }),
  create: (data: CreateEmployee) => http.post<Employee>('/employees', data),
  update: (id: number, data: UpdateEmployee) => http.put<Employee>(`/employees/${id}`, data),
  delete: (id: number) => http.delete<void>(`/employees/${id}`),
}

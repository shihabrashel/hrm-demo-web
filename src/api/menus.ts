import { http } from './http'

export interface MenuItem {
  id: number
  code: string
  name: string
  navigateUrl: string | null
  icon: string | null
  sortOrder: number
  children: MenuItem[]
}

export function fetchMenus(signal?: AbortSignal): Promise<MenuItem[]> {
  return http.get<MenuItem[]>('/menus', { signal })
}

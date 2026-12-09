import { apiUrl } from './config'

export interface MenuItem {
  id: number
  code: string
  name: string
  navigateUrl: string | null
  icon: string | null
  sortOrder: number
  children: MenuItem[]
}

export async function fetchMenus(accessToken: string, signal?: AbortSignal): Promise<MenuItem[]> {
  const response = await fetch(apiUrl('/menus'), {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    signal,
  })
  if (response.status === 401) throw new Error('Your session has expired. Please sign in again.')
  if (response.status === 403) throw new Error('You do not have permission to view this menu.')
  if (!response.ok) throw new Error('Unable to load the menu. Please try again.')
  return response.json()
}

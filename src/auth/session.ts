import { shallowRef } from 'vue'

export interface LoginResponse {
  userId: number
  username: string
  roles: string[]
  accessToken: string
  refreshToken: string
}

export const session = shallowRef<LoginResponse | null>(null)

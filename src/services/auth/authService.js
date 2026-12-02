import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

const authConfig = {
  headers: { 'X-Moldy-Auth': '1' },
  withCredentials: true,
}

export async function login({ email, password }) {
  return unwrap(await apiClient.post('/api/v1/auth/login', { email, password }, authConfig))
}

export async function refreshSession() {
  return unwrap(await apiClient.post('/api/v1/auth/refresh', undefined, authConfig))
}

export async function logout() {
  unwrap(await apiClient.post('/api/v1/auth/logout', undefined, authConfig))
}

export async function getMe({ signal, accessToken } = {}) {
  return unwrap(
    await apiClient.get('/api/v1/users/me', {
      signal,
      ...(accessToken && {
        headers: { Authorization: `Bearer ${accessToken}` },
        skipAuthRefresh: true,
      }),
    }),
  )
}

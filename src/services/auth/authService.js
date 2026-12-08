import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'
import { announceSessionChange, withSessionLock } from '@/lib/tokenStorage'

const authConfig = {
  headers: { 'X-Moldy-Auth': 'admin' },
  withCredentials: true,
}

export async function login({ email, password }) {
  return withSessionLock(async () => {
    const session = unwrap(
      await apiClient.post('/api/v1/auth/login', { email, password }, authConfig),
    )
    announceSessionChange()
    return session
  })
}

export async function refreshSession() {
  return withSessionLock(async () =>
    unwrap(await apiClient.post('/api/v1/auth/refresh', undefined, authConfig)),
  )
}

export async function logout() {
  return withSessionLock(async () => {
    try {
      unwrap(await apiClient.post('/api/v1/auth/logout', undefined, authConfig))
    } finally {
      announceSessionChange()
    }
  })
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

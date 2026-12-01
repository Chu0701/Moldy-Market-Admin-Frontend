import { queryClient } from '@/app/providers/queryClient'
import { clearAccessToken, getAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { getMe, login, logout, refreshSession } from '@/services/auth/authService'

export const meQueryKey = ['users', 'me']

let pendingRefresh
let pendingLogout
let lastRotation

export function isAdmin(profile) {
  return Array.isArray(profile?.roles) && profile.roles.includes('ADMIN')
}

function readSubject(accessToken) {
  try {
    const payload = accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).sub
  } catch {
    return undefined
  }
}

function clearSession() {
  lastRotation = undefined
  clearAccessToken()
  queryClient.clear()
}

export function signOut() {
  if (pendingLogout) return pendingLogout

  clearSession()
  pendingLogout = Promise.resolve(pendingRefresh)
    .catch(() => undefined)
    .then(logout)
    .catch(() => undefined)
    .finally(() => {
      pendingLogout = undefined
    })

  return pendingLogout
}

export async function signIn(credentials) {
  await pendingLogout
  const session = await login(credentials)

  try {
    if (!session?.accessToken) throw new Error('Login response is missing an access token')

    const profile = await getMe({ accessToken: session.accessToken })

    if (!isAdmin(profile)) {
      throw new ApiError({
        status: 403,
        code: 'FE_ADMIN_REQUIRED',
        message: 'Administrator role is required',
      })
    }

    queryClient.clear()
    queryClient.setQueryData(meQueryKey, profile)
    setAccessToken(session.accessToken)
  } catch (error) {
    await signOut()
    throw error
  }
}

async function rotateToken(previousToken) {
  try {
    const session = await refreshSession()
    if (getAccessToken() !== previousToken) return

    const subject = readSubject(previousToken)
    if (!subject || session?.userId !== subject || !session.accessToken) {
      clearSession()
      return
    }

    const profile = await getMe({ accessToken: session.accessToken })
    if (getAccessToken() !== previousToken) return

    if (profile?.id !== subject || !isAdmin(profile)) {
      clearSession()
      return
    }

    lastRotation = { from: previousToken, to: session.accessToken }
    queryClient.setQueryData(meQueryKey, profile)
    setAccessToken(session.accessToken)
    return session.accessToken
  } catch (error) {
    if ([401, 403].includes(error?.status) && getAccessToken() === previousToken) {
      clearSession()
    }
    throw error
  }
}

export function installAdminRefreshInterceptor() {
  const id = apiClient.interceptors.response.use(undefined, async (error) => {
    const config = error?.response?.config
    const currentToken = getAccessToken()

    if (
      error?.status !== 401 ||
      !config ||
      !currentToken ||
      config.skipAuthRefresh ||
      config.url?.startsWith('/api/v1/auth/')
    ) {
      throw error
    }

    const authorization = config.headers.get('Authorization')
    const usedCurrentToken = authorization === `Bearer ${currentToken}`

    if (config.authRetried) {
      if (usedCurrentToken) clearSession()
      throw error
    }

    let nextToken = currentToken

    if (usedCurrentToken) {
      pendingRefresh ??= rotateToken(currentToken).finally(() => {
        pendingRefresh = undefined
      })
      nextToken = await pendingRefresh
    } else if (
      lastRotation?.to !== currentToken ||
      authorization !== `Bearer ${lastRotation.from}`
    ) {
      throw error
    }

    if (!nextToken || getAccessToken() !== nextToken || config.signal?.aborted) throw error

    config.headers.set('Authorization', `Bearer ${nextToken}`)
    return apiClient.request({ ...config, authRetried: true })
  })

  return () => apiClient.interceptors.response.eject(id)
}

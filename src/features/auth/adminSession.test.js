import { AxiosError } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { queryClient } from '@/app/providers/queryClient'
import {
  installAdminRefreshInterceptor,
  meQueryKey,
  restoreAdminSession,
  signIn,
  signOut,
} from './adminSession'
import { clearAccessToken, getAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'

const userId = '4541f5f1-2f55-426d-afa3-9114e38f68fb'
const otherId = '5541f5f1-2f55-426d-afa3-9114e38f68fb'
const token = (id, version) => `header.${btoa(JSON.stringify({ sub: id, version }))}.signature`
const expiredToken = token(userId, 1)
const newToken = token(userId, 2)
const admin = { id: userId, roles: ['ADMIN'] }

function ok(config, data) {
  return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
}

function fail(config, status, code) {
  throw new AxiosError('Request failed', undefined, config, undefined, {
    status,
    data: { success: false, code },
    config,
  })
}

let originalAdapter
let eject
beforeEach(() => {
  originalAdapter = apiClient.defaults.adapter
  eject = installAdminRefreshInterceptor()
})

afterEach(() => {
  eject()
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
  queryClient.clear()
})

describe('Admin session', () => {
  it('restores only an admin session from the cookie without persisting the access token', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url.endsWith('/refresh')) {
        expect(config.withCredentials).toBe(true)
        expect(config.headers.get('X-Moldy-Auth')).toBe('admin')
        return ok(config, { userId, accessToken: newToken })
      }
      return ok(config, admin)
    }

    await restoreAdminSession()
    expect(getAccessToken()).toBe(newToken)
    expect(localStorage.getItem('moldy-market:admin:access-token')).toBeNull()
    expect(queryClient.getQueryData(meQueryKey)).toEqual(admin)
  })

  it('stores only the access token after Backend confirms the ADMIN role', async () => {
    apiClient.defaults.adapter = async (config) => {
      if (config.url.endsWith('/login')) {
        expect(config.withCredentials).toBe(true)
        expect(config.headers.get('X-Moldy-Auth')).toBe('admin')
        expect(JSON.parse(config.data)).toEqual({
          email: 'admin@example.test',
          password: 'fixture',
        })
        return ok(config, { userId, accessToken: newToken })
      }

      expect(config.url).toBe('/api/v1/users/me')
      expect(getAccessToken()).toBeNull()
      expect(config.headers.get('Authorization')).toBe(`Bearer ${newToken}`)
      return ok(config, admin)
    }

    await signIn({ email: 'admin@example.test', password: 'fixture' })
    expect(getAccessToken()).toBe(newToken)
    expect(queryClient.getQueryData(meQueryKey)).toEqual(admin)
  })

  it('revokes the cookie session when the profile lacks ADMIN', async () => {
    const logout = vi.fn()
    apiClient.defaults.adapter = async (config) => {
      if (config.url.endsWith('/login')) return ok(config, { userId, accessToken: newToken })
      if (config.url.endsWith('/users/me')) return ok(config, { id: userId, roles: ['USER'] })

      expect(config.url).toBe('/api/v1/auth/logout')
      expect(config.withCredentials).toBe(true)
      expect(config.headers.get('X-Moldy-Auth')).toBe('admin')
      expect(config.data).toBeUndefined()
      logout()
      return ok(config, null)
    }

    await expect(signIn({ email: 'user@example.test', password: 'fixture' })).rejects.toMatchObject(
      {
        code: 'FE_ADMIN_REQUIRED',
      },
    )
    expect(logout).toHaveBeenCalledOnce()
    expect(getAccessToken()).toBeNull()
    expect(queryClient.getQueryData(meQueryKey)).toBeUndefined()
  })

  it('refreshes concurrent 401 responses once and retries with the new token', async () => {
    const refresh = vi.fn()
    apiClient.defaults.adapter = async (config) => {
      if (config.url.endsWith('/refresh')) {
        expect(config.withCredentials).toBe(true)
        expect(config.headers.get('X-Moldy-Auth')).toBe('admin')
        expect(config.data).toBeUndefined()
        refresh()
        return ok(config, { userId, accessToken: newToken })
      }
      if (config.skipAuthRefresh) return ok(config, admin)
      if (config.headers.get('Authorization') === `Bearer ${newToken}`) return ok(config, [])

      return fail(config, 401, 'COMMON_003')
    }
    setAccessToken(expiredToken)

    await Promise.all([apiClient.get('/api/v1/disputes'), apiClient.get('/api/v1/vouchers')])
    expect(refresh).toHaveBeenCalledOnce()
    expect(getAccessToken()).toBe(newToken)
  })

  it('does not retry another account’s request after refreshing a shared cookie', async () => {
    const request = vi.fn()
    apiClient.defaults.adapter = async (config) => {
      if (config.url.endsWith('/refresh')) {
        return ok(config, { userId: otherId, accessToken: token(otherId, 1) })
      }
      request()
      return fail(config, 401, 'COMMON_003')
    }
    setAccessToken(expiredToken)

    await expect(apiClient.get('/api/v1/disputes')).rejects.toMatchObject({ status: 401 })
    expect(request).toHaveBeenCalledOnce()
    expect(getAccessToken()).toBeNull()
  })

  it('clears local state immediately and waits for an in-flight refresh before logout', async () => {
    const refreshStarted = Promise.withResolvers()
    const releaseRefresh = Promise.withResolvers()
    const logout = vi.fn()
    apiClient.defaults.adapter = async (config) => {
      if (config.url.endsWith('/refresh')) {
        refreshStarted.resolve()
        await releaseRefresh.promise
        return ok(config, { userId, accessToken: newToken })
      }
      if (config.url.endsWith('/logout')) {
        logout()
        return ok(config, null)
      }
      return fail(config, 401, 'COMMON_003')
    }
    setAccessToken(expiredToken)
    queryClient.setQueryData(meQueryKey, admin)

    const request = apiClient.get('/api/v1/disputes')
    const rejected = expect(request).rejects.toMatchObject({ status: 401 })
    await refreshStarted.promise
    const logoutPending = signOut()
    expect(getAccessToken()).toBeNull()
    expect(queryClient.getQueryData(meQueryKey)).toBeUndefined()
    expect(logout).not.toHaveBeenCalled()
    releaseRefresh.resolve()
    await Promise.all([rejected, logoutPending])
    expect(logout).toHaveBeenCalledOnce()
    expect(getAccessToken()).toBeNull()
  })
})

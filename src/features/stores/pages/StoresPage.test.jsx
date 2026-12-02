import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter
const activeStore = {
  id: 'b571c666-b709-4f90-8b6e-8588bf0bbb5d',
  ownerId: '2a2b348e-a526-4bad-819b-0bbe03ec2462',
  name: 'Moldy Camera',
  status: 'ACTIVE',
  createdAt: '2026-11-27T10:00:00Z',
}
const blockedStore = {
  id: '9e26d279-67c3-46b9-8f4e-77d6d58f3e9b',
  ownerId: '5e12b38a-c090-4a91-b601-c21ef9c73112',
  name: 'Retro Film Shop',
  status: 'BLOCKED',
  createdAt: '2026-11-28T10:00:00Z',
}

function installAdapter(permissions = ['USER_STORE_MANAGE']) {
  const requests = vi.fn(async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin-id', roles: ['ADMIN'], permissions }
    } else if (config.url === '/api/v1/stores') {
      const { page, size, status, keyword } = config.params
      const all = [activeStore, blockedStore].filter((store) => {
        if (status && store.status !== status) return false
        if (keyword && !store.name.toLowerCase().includes(keyword.toLowerCase())) return false
        return true
      })
      data = { content: all, page, size, hasNext: false, totalElements: all.length }
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  })
  apiClient.defaults.adapter = requests
  return requests
}

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('filters stores by status and debounced keyword, preserves query on detail link, and clears filters', async () => {
  const requests = installAdapter()
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/stores' })

  expect(await screen.findByRole('link', { name: activeStore.name })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: blockedStore.name })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Xóa bộ lọc' })).not.toBeInTheDocument()

  await user.selectOptions(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'BLOCKED')
  expect(await screen.findByRole('link', { name: blockedStore.name })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: activeStore.name })).not.toBeInTheDocument()

  await user.type(screen.getByRole('searchbox', { name: 'Tìm theo tên gian hàng...' }), 'Retro')
  await waitFor(
    () => {
      const storeCalls = requests.mock.calls
        .map(([config]) => config)
        .filter((config) => config.url === '/api/v1/stores')
        .map((config) => config.params)
      expect(storeCalls).toContainEqual({
        page: 1,
        size: 20,
        sort: 'createdAt,desc',
        status: 'BLOCKED',
        keyword: 'Retro',
      })
    },
    { timeout: 2000 },
  )

  const detailLink = await screen.findByRole('link', { name: blockedStore.name })
  expect(detailLink).toHaveAttribute(
    'href',
    `/stores/${blockedStore.id}?status=BLOCKED&keyword=Retro`,
  )

  await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
  expect(await screen.findByRole('link', { name: activeStore.name })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' })).toHaveValue('')
  expect(screen.getByRole('searchbox', { name: 'Tìm theo tên gian hàng...' })).toHaveValue('')
  expect(screen.queryByRole('button', { name: 'Xóa bộ lọc' })).not.toBeInTheDocument()
})

it('blocks store listing requests when lacking USER_STORE_MANAGE permission', async () => {
  const requests = installAdapter([])
  renderWithProviders(<AppRoutes />, { route: '/stores' })

  expect(await screen.findByText('Không đủ quyền truy cập')).toBeInTheDocument()
  expect(new Set(requests.mock.calls.map(([config]) => config.url))).toEqual(
    new Set(['/api/v1/users/me']),
  )
})

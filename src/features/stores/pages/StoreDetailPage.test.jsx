import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter
const storeId = 'b571c666-b709-4f90-8b6e-8588bf0bbb5d'
const store = {
  id: storeId,
  ownerId: '2a2b348e-a526-4bad-819b-0bbe03ec2462',
  name: 'Moldy Camera',
  status: 'ACTIVE',
  createdAt: '2026-11-27T10:00:00Z',
  pickupAddress: 'Test pickup address',
}

function response(config, data) {
  return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
}

function installStoreAdapter({ permissions = ['USER_STORE_MANAGE'] } = {}) {
  let savedStore = store
  const updateStatus = vi.fn()
  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/v1/users/me') {
      return response(config, { id: 'admin-id', roles: ['ADMIN'], permissions })
    }

    if (config.url === '/api/v1/stores') {
      expect(config.params).toMatchObject({ page: 2, size: 10 })
      return response(config, {
        content: [savedStore],
        page: 2,
        size: 10,
        hasNext: false,
        totalElements: null,
      })
    }

    if (config.url === '/api/v1/stores/admin/' + storeId) {
      return response(config, savedStore)
    }

    if (config.url === '/api/v1/stores/' + storeId + '/status') {
      expect(config.method).toBe('put')
      const { status } = JSON.parse(config.data)
      updateStatus(status)
      savedStore = { ...savedStore, status }
      return response(config, savedStore)
    }

    throw new Error('Unexpected request: ' + config.url)
  }

  return updateStatus
}

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('opens a store from page 2, cancels changes, then blocks and unblocks it', async () => {
  const updateStatus = installStoreAdapter()
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/stores?page=2&size=10' })

  const storeLink = await screen.findByRole('link', { name: store.name })
  expect(storeLink).toHaveAttribute('href', '/stores/' + storeId + '?page=2&size=10')
  await user.click(storeLink)
  expect(await screen.findByRole('heading', { name: store.name })).toBeInTheDocument()
  expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Chặn gian hàng' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }))
  expect(updateStatus).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Chặn gian hàng' }))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Chặn gian hàng' }),
  )
  expect(await screen.findByText('Đã chặn')).toBeInTheDocument()
  expect(updateStatus).toHaveBeenNthCalledWith(1, 'BLOCKED')

  await user.click(screen.getByRole('button', { name: 'Mở chặn gian hàng' }))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Mở chặn gian hàng' }),
  )
  expect(await screen.findByText('Đang hoạt động')).toBeInTheDocument()
  expect(updateStatus).toHaveBeenNthCalledWith(2, 'ACTIVE')

  const back = screen.getByRole('link', { name: 'Về danh sách gian hàng' })
  expect(back).toHaveAttribute('href', '/stores?page=2&size=10')
  await user.click(back)
  expect(await screen.findByText('Trang 2')).toBeInTheDocument()
})

it('does not request private store detail when the admin lacks permission', async () => {
  const request = vi.fn(async (config) =>
    response(config, { id: 'admin-id', roles: ['ADMIN'], permissions: [] }),
  )
  apiClient.defaults.adapter = request

  renderWithProviders(<AppRoutes />, { route: '/stores/' + storeId })

  expect(await screen.findByText('Không đủ quyền truy cập')).toBeInTheDocument()
  expect(new Set(request.mock.calls.map(([config]) => config.url))).toEqual(
    new Set(['/api/v1/users/me']),
  )
})

it('keeps the dialog and current status when the Backend rejects the update', async () => {
  installStoreAdapter()
  const storeAdapter = apiClient.defaults.adapter
  apiClient.defaults.adapter = (config) => {
    if (!config.url.endsWith('/status')) return storeAdapter(config)

    throw new AxiosError('Forbidden', undefined, config, undefined, {
      status: 403,
      config,
      data: { success: false, code: 'COMMON_004' },
    })
  }
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/stores/' + storeId })

  await user.click(await screen.findByRole('button', { name: 'Chặn gian hàng' }))
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Chặn gian hàng' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Bạn không có quyền thực hiện thao tác này.',
  )
  await waitFor(() => expect(screen.getByText('Đang hoạt động')).toBeInTheDocument())
})

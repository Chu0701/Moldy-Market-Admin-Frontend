import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const adapter = apiClient.defaults.adapter
const ordersPath = '/api/v1/admin/orders'
const disputesPath = '/api/v1/disputes/admin'
const withdrawalsPath = '/api/v1/withdrawals/admin'
const operations = 'ADMIN_PORTAL_ACCESS'
const disputesPermission = 'DISPUTE_ADJUDICATE'
const title = {
  confirmed: 'Đơn chờ bắt đầu giao',
  shipping: 'Đơn đang giao',
  disputes: 'Khiếu nại chờ xử lý',
  withdrawals: 'Yêu cầu rút tiền chờ duyệt',
}

function installAdapter({ permissions = [operations, disputesPermission], failOnce = false } = {}) {
  const requests = []
  let shippingAttempts = 0
  setAccessToken('dashboard-test-token')
  apiClient.defaults.adapter = async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer dashboard-test-token')
    requests.push(config.url)
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'dashboard-admin', roles: ['ADMIN'], permissions }
    } else if (config.url === ordersPath) {
      expect(config.params).toMatchObject({ page: 1, size: 1 })
      const { status } = config.params
      expect(['CONFIRMED', 'SHIPPING']).toContain(status)
      if (status === 'SHIPPING' && ++shippingAttempts === 1 && failOnce) {
        throw new ApiError({ status: 500, code: 'SERVER_ERROR', message: 'Test error' })
      }
      data =
        status === 'CONFIRMED'
          ? { content: [{ id: 'only-first-row' }], totalElements: 24 }
          : { content: [], totalElements: 0 }
    } else if (config.url === disputesPath) {
      data = ['OPEN', 'PENDING_APPROVAL', 'APPROVED', 'CANCELLED'].map((status) => ({ status }))
    } else if (config.url === withdrawalsPath) {
      data = ['REQUESTED', 'REQUESTED', 'REQUESTED', 'PROCESSING'].map((status) => ({ status }))
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
  return requests
}

async function card(name) {
  const link = await screen.findByRole('link', { name })
  return within(link.closest('article'))
}

afterEach(() => {
  apiClient.defaults.adapter = adapter
  clearAccessToken()
})

it('shows real totals, reviewable statuses and the correct destinations', async () => {
  installAdapter()
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  for (const [name, count, href] of [
    [title.confirmed, '24', '/orders?status=CONFIRMED'],
    [title.shipping, '0', '/orders?status=SHIPPING'],
    [title.disputes, '2', '/disputes'],
    [title.withdrawals, '3', '/withdrawals'],
  ]) {
    const metric = await card(name)
    expect(await metric.findByText(count)).toBeInTheDocument()
    expect(metric.getByRole('link', { name })).toHaveAttribute('href', href)
  }
})

it('retries only the failed counter and displays zero after recovery', async () => {
  const user = userEvent.setup()
  const requests = installAdapter({ failOnce: true })
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  const shipping = await card(title.shipping)

  expect(await shipping.findByText('Không tải được số liệu.')).toBeInTheDocument()
  expect(shipping.queryByText('0')).not.toBeInTheDocument()
  expect(await (await card(title.confirmed)).findByText('24')).toBeInTheDocument()
  await user.click(shipping.getByRole('button', { name: 'Thử lại: Đơn đang giao' }))
  expect(await shipping.findByText('0')).toBeInTheDocument()
  expect(requests.filter((path) => path === ordersPath)).toHaveLength(3)
  expect(requests.filter((path) => path === withdrawalsPath)).toHaveLength(1)
})

it('only requests counters allowed by the admin profile', async () => {
  const requests = installAdapter({ permissions: [disputesPermission] })
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  expect(await (await card(title.disputes)).findByText('2')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: title.confirmed })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: title.withdrawals })).not.toBeInTheDocument()
  expect(requests).toEqual(['/api/v1/users/me', disputesPath])
})

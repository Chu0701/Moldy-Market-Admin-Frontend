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
const appraisersPath = '/api/v1/admin/appraisers'
const disputesPath = '/api/v1/disputes/admin'
const withdrawalsPath = '/api/v1/withdrawals/admin'
const reportsPath = '/api/v1/admin/product-reports'
const operations = 'ADMIN_PORTAL_ACCESS'
const appraiserPermission = 'APPRAISER_APPROVE'
const disputesPermission = 'DISPUTE_ADJUDICATE'
const title = {
  confirmed: 'Đơn chờ bắt đầu giao',
  shipping: 'Đơn đang giao',
  appraisers: 'Hồ sơ thẩm định chờ duyệt',
  disputes: 'Khiếu nại chờ xử lý',
  withdrawals: 'Yêu cầu rút tiền chờ duyệt',
}

function installAdapter({
  permissions = [operations, appraiserPermission, disputesPermission],
  failShippingOnce = false,
  failAppraisersOnce = false,
  pendingAppraisersTotal = 4,
} = {}) {
  const requests = []
  let shippingAttempts = 0
  let appraiserAttempts = 0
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
      if (status === 'SHIPPING' && ++shippingAttempts === 1 && failShippingOnce) {
        throw new ApiError({ status: 500, code: 'SERVER_ERROR', message: 'Test error' })
      }
      data =
        status === 'CONFIRMED'
          ? { content: [{ id: 'only-first-row' }], totalElements: 24 }
          : { content: [], totalElements: 0 }
    } else if (config.url === appraisersPath) {
      expect(config.params.get('page')).toBe('1')
      expect(config.params.get('size')).toBe('1')
      expect(config.params.get('status')).toBe('PENDING')
      if (++appraiserAttempts === 1 && failAppraisersOnce) {
        throw new ApiError({ status: 500, code: 'SERVER_ERROR', message: 'Test error' })
      }
      data = { content: [], totalElements: pendingAppraisersTotal }
    } else if (config.url === disputesPath) {
      data = ['OPEN', 'PENDING_APPROVAL', 'APPROVED', 'CANCELLED'].map((status) => ({ status }))
    } else if (config.url === withdrawalsPath) {
      data = ['REQUESTED', 'REQUESTED', 'REQUESTED', 'PROCESSING'].map((status) => ({ status }))
    } else if (config.url === reportsPath) {
      expect(config.params).toMatchObject({ page: 1, size: 1, status: 'PENDING' })
      data = { content: [{ id: 'report' }], totalElements: 8 }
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

it('shows real totals, pending appraisers, reviewable statuses and filtered queue links', async () => {
  installAdapter()
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  for (const [name, count, href] of [
    [title.confirmed, '24', '/orders?status=CONFIRMED'],
    [title.shipping, '0', '/orders?status=SHIPPING'],
    [title.appraisers, '4', '/appraisers?status=PENDING'],
    [title.disputes, '2', '/disputes?status=PENDING'],
    [title.withdrawals, '3', '/withdrawals?status=REQUESTED'],
  ]) {
    const metric = await card(name)
    expect(await metric.findByText(count)).toBeInTheDocument()
    expect(metric.getByRole('link', { name })).toHaveAttribute('href', href)
  }
})

it('retries only the failed counter and displays zero after recovery', async () => {
  const user = userEvent.setup()
  const requests = installAdapter({
    failShippingOnce: true,
    failAppraisersOnce: true,
    pendingAppraisersTotal: 0,
  })
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  const shipping = await card(title.shipping)
  const appraisers = await card(title.appraisers)

  expect(await shipping.findByText('Không tải được số liệu.')).toBeInTheDocument()
  expect(shipping.queryByText('0')).not.toBeInTheDocument()
  expect(await appraisers.findByText('Không tải được số liệu.')).toBeInTheDocument()
  expect(await (await card(title.confirmed)).findByText('24')).toBeInTheDocument()

  await user.click(shipping.getByRole('button', { name: 'Thử lại: Đơn đang giao' }))
  expect(await shipping.findByText('0')).toBeInTheDocument()

  await user.click(appraisers.getByRole('button', { name: 'Thử lại: Hồ sơ thẩm định chờ duyệt' }))
  expect(await appraisers.findByText('0')).toBeInTheDocument()

  expect(requests.filter((path) => path === ordersPath)).toHaveLength(3)
  expect(requests.filter((path) => path === appraisersPath)).toHaveLength(2)
  expect(requests.filter((path) => path === withdrawalsPath)).toHaveLength(1)
})

it('only requests counters allowed by the admin profile', async () => {
  const requests = installAdapter({ permissions: [disputesPermission] })
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  expect(await (await card(title.disputes)).findByText('2')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: title.confirmed })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: title.appraisers })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: title.withdrawals })).not.toBeInTheDocument()
  expect(requests).toEqual(['/api/v1/users/me', disputesPath])
})

it('links the live listing report count to the pending queue', async () => {
  const requests = installAdapter({ permissions: ['PRODUCT_MODERATE'] })
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  const name = 'Báo cáo bài đăng chờ xử lý'
  const metric = await card(name)
  expect(await metric.findByText('8')).toBeInTheDocument()
  expect(metric.getByRole('link', { name })).toHaveAttribute(
    'href',
    '/product-reports?status=PENDING',
  )
  expect(requests).toEqual(['/api/v1/users/me', reportsPath])
})

it('shows only the pending appraisers card when Admin only has APPRAISER_APPROVE', async () => {
  const requests = installAdapter({ permissions: [appraiserPermission] })
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })
  const metric = await card(title.appraisers)
  expect(await metric.findByText('4')).toBeInTheDocument()
  expect(metric.getByRole('link', { name: title.appraisers })).toHaveAttribute(
    'href',
    '/appraisers?status=PENDING',
  )
  expect(screen.queryByRole('link', { name: title.disputes })).not.toBeInTheDocument()
  expect(requests).toEqual(['/api/v1/users/me', appraisersPath])
})

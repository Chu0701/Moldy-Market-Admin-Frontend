import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter
const analyticsPath = '/api/v1/admin/analytics/overview'

const sampleOverview = {
  range: { from: '2026-11-02', to: '2026-12-01' },
  summary: {
    gmv: 3530000,
    completedRevenue: 2000000,
    platformFeeRevenue: 100000,
    averageOrderValue: 2000000,
    totalOrders: 3,
    completedOrders: 1,
    cancelledOrders: 1,
    disputedOrRefundedOrders: 0,
    activeUsers: 42,
    newUsersInRange: 5,
    activeStores: 9,
    activeProducts: 63,
  },
  finance: {
    escrowHeldAmount: 3000000,
    escrowHeldCount: 2,
    escrowDisputedAmount: 750000,
    escrowDisputedCount: 1,
    escrowCapturedAmount: 7800000,
    walletPayoutAmount: 7600000,
    pendingBankTransferAmount: 300000,
    pendingBankTransferCount: 2,
    completedBankTransferAmount: 200000,
    escrowReleasedAmount: 500000,
    pendingWithdrawalAmount: 2000000,
    pendingWithdrawalCount: 3,
    completedWithdrawalAmount: 5500000,
  },
  dailyTrend: [
    {
      date: '2026-11-30',
      gmv: 1500000,
      completedRevenue: 0,
      orderCount: 1,
      completedOrderCount: 0,
    },
    {
      date: '2026-12-01',
      gmv: 2030000,
      completedRevenue: 2000000,
      orderCount: 2,
      completedOrderCount: 1,
    },
  ],
  orderStatusBreakdown: [
    { status: 'COMPLETED', count: 1, amount: 2030000 },
    { status: 'CONFIRMED', count: 1, amount: 1500000 },
  ],
  paymentMethodBreakdown: [
    { method: 'ONLINE_BANKING', count: 1, amount: 2030000 },
    { method: 'COD', count: 1, amount: 1500000 },
  ],
  topCategories: [
    {
      categoryId: '11111111-1111-4111-8111-111111111111',
      categoryName: 'Máy ảnh',
      orderCount: 1,
      revenue: 2000000,
    },
  ],
  topStores: [
    {
      storeId: '22222222-2222-4222-8222-222222222222',
      storeName: 'Vintage Cam',
      orderCount: 1,
      revenue: 2000000,
    },
  ],
}

function installAdapter({ permissions = ['ANALYTICS_SYSTEM_VIEW'], failOnce = false } = {}) {
  const calls = []
  let attempts = 0
  setAccessToken('analytics-test-token')
  apiClient.defaults.adapter = async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'analytics-admin', roles: ['ADMIN'], permissions }
    } else if (config.url === analyticsPath) {
      calls.push(config.params)
      if (++attempts === 1 && failOnce) {
        throw new ApiError({ status: 500, code: 'INTERNAL_SERVER_ERROR', message: 'fail' })
      }
      data = sampleOverview
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
  return calls
}

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('renders KPIs, finance balances, daily chart, breakdowns, rankings, and switches date range', async () => {
  const calls = installAdapter()
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })

  expect(
    await screen.findByRole('heading', { name: 'Thống kê kinh doanh & dòng tiền toàn sàn' }),
  ).toBeInTheDocument()
  expect(await screen.findByText('3.530.000 ₫')).toBeInTheDocument()
  expect(screen.getByText('7.800.000 ₫')).toBeInTheDocument()
  expect(screen.getByText('300.000 ₫')).toBeInTheDocument()
  expect(screen.getByText('200.000 ₫')).toBeInTheDocument()
  expect(screen.getByText(/Đã cộng ví người bán.*7.600.000/)).toBeInTheDocument()
  expect(screen.getByText('3.000.000 ₫')).toBeInTheDocument()
  expect(screen.getByText('Chuyển khoản (SePay)')).toBeInTheDocument()
  expect(screen.getByText('Máy ảnh')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Vintage Cam' })).toHaveAttribute(
    'href',
    '/stores/22222222-2222-4222-8222-222222222222',
  )
  expect(screen.getByRole('img', { name: /Biểu đồ xu hướng theo ngày/i })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: '7 ngày' }))
  expect(calls).toHaveLength(2)
  expect(calls[1].from).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(calls[1].to).toMatch(/^\d{4}-\d{2}-\d{2}$/)

  await user.click(screen.getByRole('button', { name: 'Số đơn' }))
  expect(screen.getByRole('button', { name: 'Số đơn' })).toHaveAttribute('aria-pressed', 'true')
})

it('shows ErrorState on analytics failure and recovers on retry', async () => {
  installAdapter({ failOnce: true })
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })

  expect(await screen.findByText('Không tải được dữ liệu thống kê toàn sàn')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByText('3.530.000 ₫')).toBeInTheDocument()
})

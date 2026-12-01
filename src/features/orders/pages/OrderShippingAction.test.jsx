import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const adapter = apiClient.defaults.adapter
const orderId = 'f0f15b07-03f2-4cc6-a02f-ca71c4b84305'
const queryKey = ['admin', 'orders', 'admin-id', 'list']
const detailEndpoint = '/api/v1/admin/orders/' + orderId
const shippingEndpoint = '/api/v1/orders/admin/' + orderId + '/start-shipping'
const deliveryEndpoint = '/api/v1/orders/admin/' + orderId + '/mark-delivered'
const codEndpoint = '/api/v1/orders/admin/' + orderId + '/cod-collected'
const fixture = {
  id: orderId,
  orderCode: 'ORD-SHIPPING',
  status: 'CONFIRMED',
  totalAmount: 100_000,
  createdAt: '2026-11-29T10:00:00Z',
  paymentMethod: 'COD',
  paymentStatus: 'PENDING',
  items: [],
}

function installOrderAdapter(
  initialOrder,
  changeOrder,
  actionEndpoint = shippingEndpoint,
  stateError = 'INVALID_ORDER_STATE',
) {
  let order = initialOrder
  const patch = vi.fn()
  const load = vi.fn()

  apiClient.defaults.adapter = async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin-id', roles: ['ADMIN'], permissions: ['ADMIN_PORTAL_ACCESS'] }
    } else if (config.url === detailEndpoint) {
      load()
      data = order
    } else if (config.url === actionEndpoint) {
      patch()
      expect(config.method).toBe(actionEndpoint === codEndpoint ? 'post' : 'patch')
      expect(config.headers.get('Authorization')).toBe('Bearer test-admin-token')
      expect(config.data).toBeUndefined()
      order = changeOrder(order)
      if (order.status === 'CANCELLED') {
        throw new ApiError({ status: 400, code: stateError, message: 'Invalid state' })
      }
      // The mutation payload is not the detail DTO.
      data = { id: order.id, status: order.status }
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }

  return { patch, load }
}

async function openConfirmation(user, action = 'Bắt đầu giao') {
  await user.click(await screen.findByRole('button', { name: action }))
  return within(screen.getByRole('dialog'))
}

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  apiClient.defaults.adapter = adapter
  clearAccessToken()
})

it('lets Admin cancel confirmation without changing the order', async () => {
  const user = userEvent.setup()
  const { patch } = installOrderAdapter(fixture)
  renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })

  const dialog = await openConfirmation(user)
  expect(dialog.getByText(/ORD-SHIPPING/)).toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Hủy' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(patch).not.toHaveBeenCalled()
})

it('starts shipping, reloads detail and invalidates the cached list', async () => {
  const user = userEvent.setup()
  const { patch, load } = installOrderAdapter(fixture, (current) => ({
    ...current,
    status: 'SHIPPING',
    shippedAt: '2026-11-29T11:00:00Z',
  }))
  const { queryClient } = renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })
  queryClient.setQueryData([...queryKey, { page: 1 }], { content: [fixture] })

  const dialog = await openConfirmation(user)
  await user.click(dialog.getByRole('button', { name: 'Bắt đầu giao' }))
  expect(await screen.findByText('Đang giao')).toBeInTheDocument()
  expect(await screen.findByText('Đã cập nhật đơn sang Đang giao.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Bắt đầu giao' })).not.toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(2)
  expect(patch).toHaveBeenCalledTimes(1)
  expect(queryClient.getQueryState([...queryKey, { page: 1 }]).isInvalidated).toBe(true)
})

it('reloads and explains a stale state without retrying the mutation', async () => {
  const user = userEvent.setup()
  const { patch, load } = installOrderAdapter(fixture, (current) => ({
    ...current,
    status: 'CANCELLED',
    cancelledAt: '2026-11-29T11:00:00Z',
  }))
  renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })

  const dialog = await openConfirmation(user)
  await user.click(dialog.getByRole('button', { name: 'Bắt đầu giao' }))
  expect(await screen.findByText('Đã hủy')).toBeInTheDocument()
  expect(
    await screen.findByText('Trạng thái đơn đã đổi. Kiểm tra lại thông tin đơn.'),
  ).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(2)
  expect(patch).toHaveBeenCalledTimes(1)
})

it.each([{ status: 'PENDING_CONFIRMED' }, { paymentMethod: null, paymentStatus: null }])(
  'omits the action for an ineligible order %j',
  async (overrides) => {
    const { patch, load } = installOrderAdapter({ ...fixture, ...overrides })
    renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })

    await screen.findByRole('heading', { name: fixture.orderCode })
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('button', { name: 'Bắt đầu giao' })).not.toBeInTheDocument()
    expect(patch).not.toHaveBeenCalled()
  },
)

it.each([
  ['COD', 'PENDING', 'DELIVERED', 'Đã giao'],
  ['ONLINE_BANKING', 'SUCCESSFUL', 'COMPLETED', 'Hoàn tất'],
])(
  'marks a %s order as delivered using the state returned by the API',
  async (method, paymentStatus, nextStatus, nextLabel) => {
    const user = userEvent.setup()
    const { patch, load } = installOrderAdapter(
      { ...fixture, status: 'SHIPPING', paymentMethod: method, paymentStatus },
      (current) => ({
        ...current,
        status: nextStatus,
        deliveredAt: '2026-11-29T12:00:00Z',
        completedAt: method === 'ONLINE_BANKING' ? '2026-11-29T12:00:00Z' : null,
      }),
      deliveryEndpoint,
    )
    renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })

    const dialog = await openConfirmation(user, 'Đánh dấu đã giao')
    expect(dialog.getByText(/ORD-SHIPPING/)).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Đánh dấu đã giao' }))

    expect(await screen.findByText(nextLabel)).toBeInTheDocument()
    expect(await screen.findByText('Đã ghi nhận giao hàng.')).toBeInTheDocument()
    expect(screen.getByText('Giao thành công')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đánh dấu đã giao' })).not.toBeInTheDocument()
    expect(patch).toHaveBeenCalledTimes(1)
    expect(load).toHaveBeenCalledTimes(2)
  },
)

const codOrder = { ...fixture, status: 'DELIVERED', paidAt: null }

it('shows the order amount and confirms COD through the POST endpoint', async () => {
  const user = userEvent.setup()
  const { patch: submit, load } = installOrderAdapter(
    codOrder,
    (current) => ({
      ...current,
      status: 'COMPLETED',
      paymentStatus: 'SUCCESSFUL',
      paidAt: '2026-11-29T12:00:00Z',
    }),
    codEndpoint,
  )
  const { queryClient } = renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })
  queryClient.setQueryData([...queryKey, { page: 1 }], { content: [codOrder] })

  const dialog = await openConfirmation(user, 'Xác nhận đã thu COD')
  expect(dialog.getByText(/100\.000\s*₫.*ORD-SHIPPING/)).toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Xác nhận đã thu COD' }))

  expect(await screen.findByText('Thanh toán thành công')).toBeInTheDocument()
  expect(await screen.findByText('Đã ghi nhận thu COD.')).toBeInTheDocument()
  expect(screen.getByText('Hoàn tất')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Xác nhận đã thu COD' })).not.toBeInTheDocument()
  expect(submit).toHaveBeenCalledTimes(1)
  expect(load).toHaveBeenCalledTimes(2)
  expect(queryClient.getQueryState([...queryKey, { page: 1 }]).isInvalidated).toBe(true)
})

it.each([
  { status: 'SHIPPING' },
  { paymentMethod: 'ONLINE_BANKING' },
  { paymentStatus: 'SUCCESSFUL' },
  { paidAt: '2026-11-29T12:00:00Z' },
])('leaves COD hidden for an ineligible order %j', async (overrides) => {
  const { patch: submit } = installOrderAdapter({ ...codOrder, ...overrides })
  renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })

  await screen.findByRole('heading', { name: fixture.orderCode })
  expect(screen.queryByRole('button', { name: 'Xác nhận đã thu COD' })).not.toBeInTheDocument()
  expect(submit).not.toHaveBeenCalled()
})

it('reloads the order when the API says it is no longer delivered', async () => {
  const user = userEvent.setup()
  const { patch: submit, load } = installOrderAdapter(
    codOrder,
    (current) => ({ ...current, status: 'CANCELLED', paymentStatus: 'FAILED' }),
    codEndpoint,
    'ORDER_NOT_DELIVERED',
  )
  renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })
  const dialog = await openConfirmation(user, 'Xác nhận đã thu COD')
  await user.click(dialog.getByRole('button', { name: 'Xác nhận đã thu COD' }))

  expect(await screen.findByText('Đã hủy')).toBeInTheDocument()
  expect(
    await screen.findByText('Trạng thái đơn đã đổi. Kiểm tra lại thông tin đơn.'),
  ).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(load).toHaveBeenCalledTimes(2)
  expect(submit).toHaveBeenCalledTimes(1)
})

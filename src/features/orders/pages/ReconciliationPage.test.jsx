import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const original = apiClient.defaults.adapter
const orderId = 'f0f15b07-03f2-4cc6-a02f-ca71c4b84305'
const payerId = 'c5812646-8693-4ca1-822a-919758c11e08'
const root = '/api/v1/admin/payment-transactions'
const admin = { id: 'admin-id', roles: ['ADMIN'], permissions: ['ADMIN_PORTAL_ACCESS'] }
const ok = (config, data) => ({
  status: 200,
  config,
  data: { success: true, code: 'SUCCESS', data },
})
beforeEach(() => setAccessToken('test-admin-token'))
afterEach(() => {
  apiClient.defaults.adapter = original
  clearAccessToken()
})

it.each([true, false])(
  'checks the recipient, confirms and refreshes a pending transaction, linked=%s',
  async (linked) => {
    const user = userEvent.setup()
    const refund = vi.fn()
    const tx = {
      id: 'tx-1',
      externalId: 'bank-ref',
      receivedAt: '2026-12-25T00:00:00Z',
      transferType: 'IN',
      transferAmount: 120000,
      matchStatus: linked ? 'LATE' : 'UNMATCHED',
      payerId: linked ? payerId : null,
    }
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/api/v1/users/me') return ok(config, admin)
      if (config.url === root) {
        expect(config.params).toMatchObject({ pendingReconciliationOnly: true, page: 1 })
        return ok(config, { content: refund.mock.calls.length ? [] : [tx], hasNext: false })
      }
      expect(config.method).toBe('post')
      expect(config.url).toBe(root + '/tx-1/refund')
      refund(JSON.parse(config.data))
      return ok(config, { ...tx, matchStatus: 'REFUNDED' })
    }
    renderWithProviders(<AppRoutes />, { route: '/orders/reconciliation' })
    await user.click(await screen.findByRole('button', { name: 'Hoàn giao dịch' }))
    const dialog = within(screen.getByRole('dialog'))
    const confirm = dialog.getByRole('button', { name: 'Xác nhận hoàn vào ví' })
    await user.type(dialog.getByLabelText('Lý do xử lý'), 'checked')
    expect(confirm).toBeDisabled()
    if (linked) {
      expect(dialog.queryByLabelText(/UUID/)).not.toBeInTheDocument()
      expect(dialog.getByText(new RegExp(payerId))).toBeInTheDocument()
    } else {
      expect(dialog.getByRole('checkbox')).toBeDisabled()
      await user.type(dialog.getByLabelText(/UUID/), payerId)
    }
    await user.click(dialog.getByRole('checkbox'))
    await user.click(confirm)
    await waitFor(() =>
      expect(refund).toHaveBeenCalledExactlyOnceWith({ buyerId: payerId, note: 'checked' }),
    )
    expect(await screen.findByText(/Không còn giao dịch/)).toBeInTheDocument()
  },
  20000,
)

it.each([true, false])(
  'cancels by order ID and reloads the server result, paid=%s',
  async (paid) => {
    const user = userEvent.setup()
    const cancel = vi.fn()
    const order = {
      id: orderId,
      orderCode: 'ORDER-01',
      totalAmount: 100000,
      items: [],
      status: 'CONFIRMED',
      paymentMethod: paid ? 'ONLINE_BANKING' : 'COD',
      paymentStatus: paid ? 'SUCCESSFUL' : 'PENDING',
      paidAt: paid ? '2026-12-25T00:00:00Z' : null,
    }
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/api/v1/users/me') return ok(config, admin)
      if (config.url === '/api/v1/admin/orders/' + orderId) return ok(config, { ...order })
      expect(config.url).toBe('/api/v1/orders/admin/' + orderId + '/cancel')
      expect(config.method).toBe('post')
      cancel(JSON.parse(config.data))
      Object.assign(order, {
        status: paid ? 'REFUNDED' : 'CANCELLED',
        cancelReason: 'checked',
        cancelledBy: 'ADMIN',
        refundStatus: paid ? 'REFUNDED' : 'NOT_APPLICABLE',
        refundedAmount: paid ? 100000 : null,
      })
      return ok(config, { id: orderId })
    }
    renderWithProviders(<AppRoutes />, { route: '/orders/' + orderId })
    const name = paid ? 'Hủy và hoàn tiền' : 'Hủy đơn COD'
    await user.click(await screen.findByRole('button', { name }))
    const dialog = within(screen.getByRole('dialog'))
    const confirm = dialog.getByRole('button', { name })
    expect(confirm).toBeDisabled()
    await user.type(dialog.getByLabelText('Lý do xử lý'), ' checked ')
    expect(confirm).toBeEnabled()
    await user.click(confirm)
    expect(await screen.findByText('checked')).toBeInTheDocument()
    expect(cancel).toHaveBeenCalledExactlyOnceWith({ reason: 'checked' })
    if (paid) expect(screen.getByText(/Đã hoàn tiền · 100.000/)).toBeInTheDocument()
  },
  20000,
)

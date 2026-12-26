import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'
import { AdminSettlementDetailPage } from './AdminSettlementDetailPage'

vi.mock('@/services/api/client', () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }))

function detail(claimed, claimedByMe) {
  return {
    data: {
      success: true,
      code: 'SUCCESS',
      data: {
        storeSettlement: true,
        settlement: {
          orderId: 'test-order',
          orderCode: 'ORDER00001',
          sellerId: 'seller',
          state: 'PENDING_BANK_TRANSFER',
          bankAccountNumber: claimedByMe ? '0123456789' : '****6789',
          bankName: 'Test',
          accountHolderName: 'Seller',
          buyerPaidAmount: 100000,
          sellerPayoutAmount: 100000,
          claimed,
          claimedByMe,
        },
      },
    },
  }
}

function openSettlement() {
  return renderWithProviders(<AdminSettlementDetailPage />, {
    route: '/settlements/test-order',
    path: '/settlements/:orderId',
  })
}

it('requires an explicit claim before revealing bank instructions or accepting evidence', async () => {
  vi.mocked(apiClient.get)
    .mockResolvedValueOnce(detail(false, false))
    .mockResolvedValue(detail(true, true))
  vi.mocked(apiClient.post).mockResolvedValue({ data: { success: true } })
  const user = userEvent.setup()
  const { container } = openSettlement()
  expect(await screen.findByText('****6789')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Tài khoản không hợp lệ' })).toBeNull()
  expect(container.querySelector('input[type=file]')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Nhận xử lý' }))
  expect(await screen.findByText('0123456789')).toBeVisible()
  expect(apiClient.post).toHaveBeenCalledWith('/api/v1/admin/orders/test-order/settlement/claim')
  expect(container.querySelector('input[type=file]')).not.toBeNull()
})

it('blocks a second admin after a competing claim', async () => {
  vi.mocked(apiClient.get)
    .mockResolvedValueOnce(detail(false, false))
    .mockResolvedValue(detail(true, false))
  vi.mocked(apiClient.post).mockRejectedValueOnce({ status: 409 })
  const user = userEvent.setup()
  const { container } = openSettlement()
  await user.click(await screen.findByRole('button', { name: 'Nhận xử lý' }))
  expect(await screen.findByText(/đã có người xử lý/)).toBeVisible()
  expect(screen.queryByText('0123456789')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Tài khoản không hợp lệ' })).toBeNull()
  expect(container.querySelector('input[type=file]')).toBeNull()
})

it('requires a reason and a fresh no-transfer confirmation to credit the owner', async () => {
  const done = detail(true, false)
  done.data.data.settlement.state = 'BANK_ACCOUNT_INVALID'
  done.data.data.invalidBankReason = 'Không khớp tên'
  vi.mocked(apiClient.get).mockResolvedValueOnce(detail(true, true)).mockResolvedValue(done)
  vi.mocked(apiClient.post).mockResolvedValue({
    data: { success: true, code: 'SUCCESS', data: null },
  })
  const user = userEvent.setup()
  const { container } = openSettlement()
  await user.click(await screen.findByRole('button', { name: 'Tài khoản không hợp lệ' }))
  const submit = screen.getByRole('button', { name: 'Cộng vào ví chủ shop' })
  const check = screen.getByRole('checkbox')
  await user.click(check)
  expect(submit).toBeDisabled()
  await user.type(screen.getByLabelText(/Lý do gửi/), ' Không khớp tên ')
  expect(check).not.toBeChecked()
  expect(submit).toBeDisabled()
  await user.click(check)
  await user.click(submit)
  expect(apiClient.post).toHaveBeenCalledWith(
    '/api/v1/admin/orders/test-order/settlement/invalid-account',
    { reason: 'Không khớp tên', confirmedNotTransferred: true },
  )
  expect(await screen.findByText('Đã cộng vào ví chủ shop')).toBeVisible()
  expect(screen.getByText('Không khớp tên')).toBeVisible()
  expect(container.querySelector('input[type=file]')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Tài khoản không hợp lệ' })).toBeNull()
})

it('does not offer the shop fallback for a personal sale', async () => {
  const personal = detail(true, true)
  personal.data.data.storeSettlement = false
  vi.mocked(apiClient.get).mockResolvedValue(personal)
  openSettlement()
  expect(await screen.findByText('0123456789')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Tài khoản không hợp lệ' })).toBeNull()
})

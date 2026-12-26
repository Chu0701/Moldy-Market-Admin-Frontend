import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminWithdrawalsPage } from '@/features/withdrawals/pages/AdminWithdrawalsPage'
import * as csvExport from '@/lib/csvExport'
import { ApiError } from '@/services/api/ApiError'
import * as withdrawalService from '@/services/withdrawals/adminWithdrawalService'
import { renderWithProviders } from '@/test/testUtils'

vi.mock('@/services/withdrawals/adminWithdrawalService', () => ({
  getAdminWithdrawals: vi.fn(),
  getWithdrawalDetail: vi.fn(),
  claimWithdrawal: vi.fn(),
  approveWithdrawal: vi.fn(),
  completeWithdrawal: vi.fn(),
  rejectWithdrawal: vi.fn(),
  failWithdrawal: vi.fn(),
}))

function LocationControls() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <div>
      <output data-testid="location-search">{location.search}</output>
      <button type="button" onClick={() => navigate(-1)}>
        history-back
      </button>
    </div>
  )
}

const sampleWithdrawals = [
  {
    id: 101,
    walletId: 7,
    amount: 500000,
    bankName: 'Vietcombank',
    maskedBankAccountNumber: '****1234',
    bankAccountHolder: 'NGUYEN VAN A',
    status: 'REQUESTED',
    requestedAt: '2026-11-24T09:00:00Z',
  },
  {
    id: 102,
    walletId: 8,
    amount: 900000,
    bankName: 'Techcombank',
    maskedBankAccountNumber: '****5678',
    bankAccountHolder: 'TRAN THI B',
    status: 'PROCESSING',
    requestedAt: '2026-11-24T08:00:00Z',
  },
]

describe('AdminWithdrawalsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays state-specific actions and requires reason when rejecting', async () => {
    vi.mocked(withdrawalService.getAdminWithdrawals).mockResolvedValue(sampleWithdrawals)
    vi.mocked(withdrawalService.rejectWithdrawal).mockResolvedValue({
      id: 101,
      status: 'REJECTED',
    })

    const user = userEvent.setup()
    renderWithProviders(<AdminWithdrawalsPage />)

    expect(await screen.findByText('Vietcombank')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Duyệt' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hoàn tất' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Từ chối' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()

    // Submitting without reason should show validation error
    await user.click(screen.getAllByRole('button', { name: 'Từ chối' }).at(-1))
    expect(await screen.findByText('Vui lòng nhập lý do.')).toBeInTheDocument()
    expect(withdrawalService.rejectWithdrawal).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText('Lý do'), 'Sai tên chủ tài khoản')
    await user.click(screen.getAllByRole('button', { name: 'Từ chối' }).at(-1))

    await waitFor(() => {
      expect(withdrawalService.rejectWithdrawal).toHaveBeenCalledWith(101, {
        reason: 'Sai tên chủ tài khoản',
      })
    })
  })

  it('reveals the account and the two transfer actions only to the claimant', async () => {
    const withdrawal = sampleWithdrawals.find((row) => row.status === 'PROCESSING')
    vi.mocked(withdrawalService.getAdminWithdrawals).mockResolvedValue([withdrawal])
    vi.mocked(withdrawalService.getWithdrawalDetail)
      .mockResolvedValueOnce({ withdrawal, claimed: false, claimedByMe: false })
      .mockResolvedValue({
        withdrawal,
        claimed: true,
        claimedByMe: true,
        bankAccountNumber: '0012345678',
      })
    const user = userEvent.setup()
    renderWithProviders(<AdminWithdrawalsPage />)
    await user.click(await screen.findByRole('button', { name: 'Xem lệnh chuyển' }))
    expect(screen.queryByText('0012345678')).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Nhận xử lý' }))
    expect(await screen.findByText('0012345678')).toBeVisible()
    expect(withdrawalService.claimWithdrawal).toHaveBeenCalledWith(withdrawal.id)
    expect(screen.getByRole('button', { name: 'Hoàn tất' })).toBeVisible()
  })

  it('opens directly on REQUESTED tab from URL query, syncs tab switches, and supports Back', async () => {
    vi.mocked(withdrawalService.getAdminWithdrawals).mockResolvedValue(sampleWithdrawals)

    const user = userEvent.setup()
    renderWithProviders(
      <>
        <AdminWithdrawalsPage />
        <LocationControls />
      </>,
      { route: '/withdrawals?status=REQUESTED' },
    )

    expect(await screen.findByText('Vietcombank')).toBeInTheDocument()
    expect(screen.queryByText('Techcombank')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Chờ duyệt/i })).toHaveAttribute('aria-selected', 'true')

    await user.click(screen.getByRole('tab', { name: /Đang chuyển/i }))
    expect(screen.getByTestId('location-search')).toHaveTextContent('?status=PROCESSING')
    expect(screen.getByText('Techcombank')).toBeInTheDocument()
    expect(screen.queryByText('Vietcombank')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'history-back' }))
    expect(screen.getByTestId('location-search')).toHaveTextContent('?status=REQUESTED')
    expect(screen.getByRole('tab', { name: /Chờ duyệt/i })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Vietcombank')).toBeInTheDocument()
    expect(screen.queryByText('Techcombank')).not.toBeInTheDocument()
  })

  it('falls back to ALL tab when URL status query is invalid', async () => {
    vi.mocked(withdrawalService.getAdminWithdrawals).mockResolvedValue(sampleWithdrawals)

    renderWithProviders(<AdminWithdrawalsPage />, { route: '/withdrawals?status=INVALID' })

    expect(await screen.findByText('Vietcombank')).toBeInTheDocument()
    expect(screen.getByText('Techcombank')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Tất cả/i })).toHaveAttribute('aria-selected', 'true')
  })

  it('shows ForbiddenState on 403 response', async () => {
    vi.mocked(withdrawalService.getAdminWithdrawals).mockRejectedValue(
      new ApiError({ status: 403, code: 'COMMON_004', message: 'Forbidden' }),
    )

    renderWithProviders(<AdminWithdrawalsPage />)
    expect(await screen.findByText('Không đủ quyền truy cập')).toBeInTheDocument()
  })

  it('exports only filtered withdrawals to CSV and disables export when filtered list is empty', async () => {
    vi.mocked(withdrawalService.getAdminWithdrawals).mockResolvedValue(sampleWithdrawals)
    const downloadSpy = vi.spyOn(csvExport, 'downloadCsv').mockReturnValue('withdrawals-mock.csv')
    const user = userEvent.setup()

    renderWithProviders(<AdminWithdrawalsPage />, { route: '/withdrawals?status=REQUESTED' })

    expect(await screen.findByText('Vietcombank')).toBeInTheDocument()
    const exportButton = screen.getByRole('button', { name: 'Xuất CSV' })
    expect(exportButton).toBeEnabled()

    await user.click(exportButton)
    expect(downloadSpy).toHaveBeenCalledOnce()
    const payload = downloadSpy.mock.calls[0][0]
    expect(payload.filenamePrefix).toBe('withdrawals')
    expect(payload.rows).toHaveLength(1)
    expect(payload.rows[0].id).toBe(101)
    const amountColumn = payload.columns.find((col) => col.value(payload.rows[0]) === 500000)
    expect(amountColumn).toBeDefined()

    await user.click(screen.getByRole('tab', { name: /Hoàn tất/i }))
    expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled()
    downloadSpy.mockRestore()
  })
})

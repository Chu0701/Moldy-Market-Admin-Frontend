import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminDisputesPage } from '@/features/disputes/pages/AdminDisputesPage'
import * as csvExport from '@/lib/csvExport'
import { ApiError } from '@/services/api/ApiError'
import * as disputeService from '@/services/disputes/adminDisputeService'
import { renderWithProviders } from '@/test/testUtils'

vi.mock('@/services/disputes/adminDisputeService', async () => {
  const actual = await vi.importActual('@/services/disputes/adminDisputeService')
  return {
    ...actual,
    getAdminDisputes: vi.fn(),
  }
})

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

const sampleDisputes = [
  {
    id: 'disp-1',
    orderId: 'ord-1',
    orderCode: 'ORD-1001',
    firstItemTitle: 'Fujifilm X-T30',
    totalAmount: 14500000,
    reason: 'DAMAGED',
    status: 'OPEN',
    createdAt: '2026-11-24T10:00:00Z',
  },
  {
    id: 'disp-2',
    orderId: 'ord-2',
    orderCode: 'ORD-1002',
    firstItemTitle: 'Mechanical Keyboard',
    totalAmount: 1200000,
    reason: 'WRONG_ITEM',
    status: 'APPROVED',
    createdAt: '2026-11-23T10:00:00Z',
  },
  {
    id: 'disp-3',
    orderId: 'ord-3',
    orderCode: 'ORD-1003',
    firstItemTitle: 'Leica M6',
    totalAmount: 55000000,
    reason: 'NOT_AS_DESCRIBED',
    status: 'PENDING_APPROVAL',
    createdAt: '2026-11-25T10:00:00Z',
  },
]

describe('AdminDisputesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders disputes, syncs status tab with URL, and restores previous tab on Back', async () => {
    vi.mocked(disputeService.getAdminDisputes).mockResolvedValue(sampleDisputes)

    const user = userEvent.setup()
    renderWithProviders(
      <>
        <AdminDisputesPage />
        <LocationControls />
      </>,
      { route: '/disputes' },
    )

    expect(await screen.findByText('ORD-1001')).toBeInTheDocument()
    expect(screen.getByText('ORD-1002')).toBeInTheDocument()
    expect(screen.getByText('ORD-1003')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Chờ xử lý/i }))

    expect(screen.getByTestId('location-search')).toHaveTextContent('?status=PENDING')
    expect(screen.getByText('ORD-1001')).toBeInTheDocument()
    expect(screen.getByText('ORD-1003')).toBeInTheDocument()
    expect(screen.queryByText('ORD-1002')).not.toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Xử lý/i })[0]).toHaveAttribute(
      'href',
      '/disputes/disp-3?status=PENDING',
    )

    await user.click(screen.getByRole('tab', { name: /Đã duyệt/i }))
    expect(screen.getByTestId('location-search')).toHaveTextContent('?status=APPROVED')
    expect(screen.getByText('ORD-1002')).toBeInTheDocument()
    expect(screen.queryByText('ORD-1001')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'history-back' }))
    expect(screen.getByTestId('location-search')).toHaveTextContent('?status=PENDING')
    expect(screen.getByRole('tab', { name: /Chờ xử lý/i })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('ORD-1001')).toBeInTheDocument()
    expect(screen.getByText('ORD-1003')).toBeInTheDocument()
  })

  it('opens directly on PENDING tab from URL query including OPEN and PENDING_APPROVAL', async () => {
    vi.mocked(disputeService.getAdminDisputes).mockResolvedValue(sampleDisputes)

    renderWithProviders(<AdminDisputesPage />, { route: '/disputes?status=PENDING' })

    expect(await screen.findByText('ORD-1001')).toBeInTheDocument()
    expect(screen.getByText('ORD-1003')).toBeInTheDocument()
    expect(screen.queryByText('ORD-1002')).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Chờ xử lý/i })).toHaveAttribute('aria-selected', 'true')
  })

  it('falls back to ALL tab when URL status query is invalid', async () => {
    vi.mocked(disputeService.getAdminDisputes).mockResolvedValue(sampleDisputes)

    renderWithProviders(<AdminDisputesPage />, { route: '/disputes?status=UNKNOWN_VALUE' })

    expect(await screen.findByText('ORD-1001')).toBeInTheDocument()
    expect(screen.getByText('ORD-1002')).toBeInTheDocument()
    expect(screen.getByText('ORD-1003')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Tất cả/i })).toHaveAttribute('aria-selected', 'true')
  })

  it('renders ForbiddenState on 403 without leaking raw error', async () => {
    vi.mocked(disputeService.getAdminDisputes).mockRejectedValue(
      new ApiError({ status: 403, code: 'COMMON_004', message: 'Forbidden raw msg' }),
    )

    renderWithProviders(<AdminDisputesPage />)

    expect(await screen.findByText('Không đủ quyền truy cập')).toBeInTheDocument()
    expect(screen.queryByText('Forbidden raw msg')).not.toBeInTheDocument()
  })

  it('renders ErrorState with mapped message on failure', async () => {
    vi.mocked(disputeService.getAdminDisputes).mockRejectedValue(
      new ApiError({ status: 500, code: 'FE_NETWORK_ERROR', message: 'raw server error' }),
    )

    renderWithProviders(<AdminDisputesPage />)

    expect(await screen.findByText('Không thể tải danh sách khiếu nại')).toBeInTheDocument()
    expect(screen.queryByText('raw server error')).not.toBeInTheDocument()
  })

  it('exports only filtered disputes to CSV and disables export when filtered list is empty', async () => {
    vi.mocked(disputeService.getAdminDisputes).mockResolvedValue(sampleDisputes)
    const downloadSpy = vi.spyOn(csvExport, 'downloadCsv').mockReturnValue('disputes-mock.csv')
    const user = userEvent.setup()

    renderWithProviders(<AdminDisputesPage />, { route: '/disputes?status=APPROVED' })

    expect(await screen.findByText('ORD-1002')).toBeInTheDocument()
    const exportButton = screen.getByRole('button', { name: 'Xuất CSV' })
    expect(exportButton).toBeEnabled()

    await user.click(exportButton)
    expect(downloadSpy).toHaveBeenCalledOnce()
    const payload = downloadSpy.mock.calls[0][0]
    expect(payload.filenamePrefix).toBe('disputes')
    expect(payload.rows).toHaveLength(1)
    expect(payload.rows[0].id).toBe('disp-2')
    const amountColumn = payload.columns.find((col) => col.value(payload.rows[0]) === 1200000)
    expect(amountColumn).toBeDefined()

    await user.click(screen.getByRole('tab', { name: /Đã hủy/i }))
    expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled()
    downloadSpy.mockRestore()
  })
})

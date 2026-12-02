import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import * as csvExport from '@/lib/csvExport'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter
const endpoint = '/api/v1/admin/orders'

function installAdapter(loadOrders, permissions = ['ADMIN_PORTAL_ACCESS'], loadDetail) {
  apiClient.defaults.adapter = async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer test-admin-token')

    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin', roles: ['ADMIN'], permissions }
    } else if (config.url === endpoint) {
      data = loadOrders(config.params)
    } else if (config.url === endpoint + '/' + detailId && loadDetail) {
      data = loadDetail()
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }

    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
}

function order(orderCode, status) {
  return {
    id: orderCode,
    orderCode,
    status,
    totalAmount: 250_000,
    createdAt: '2026-11-29T10:00:00Z',
  }
}

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  vi.restoreAllMocks()
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('passes the page to the Backend and resets to page 1 when status changes', async () => {
  const user = userEvent.setup()
  const requests = []
  installAdapter((params) => {
    requests.push(params)
    expect(params.size).toBe(20)
    const { page, status } = params
    const row = status ? order('ORD-SHIPPING', 'SHIPPING') : order('ORD-PAGE-' + page, 'CONFIRMED')
    return { content: [row], page, size: 20, totalElements: 21, hasNext: page === 1 && !status }
  })

  renderWithProviders(<AppRoutes />, { route: '/orders?page=1' })
  expect(await screen.findByText('ORD-PAGE-1')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(await screen.findByText('ORD-PAGE-2')).toBeInTheDocument()
  expect(screen.getByText('Trang 2')).toBeInTheDocument()

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }),
    'SHIPPING',
  )
  expect(await screen.findByText('ORD-SHIPPING')).toBeInTheDocument()
  expect(screen.queryByText('Trang 2')).not.toBeInTheDocument()
  expect(requests).toEqual([
    { page: 1, size: 20 },
    { page: 2, size: 20 },
    { page: 1, size: 20, status: 'SHIPPING' },
  ])
})

it('shows an empty state when the Backend has no matching orders', async () => {
  installAdapter((params) => {
    expect(params.status).toBe('SHIPPING')
    return { content: [], page: 1, size: 20, totalElements: 0, hasNext: false }
  })

  renderWithProviders(<AppRoutes />, { route: '/orders?status=SHIPPING' })
  expect(await screen.findByText('Không có đơn hàng phù hợp')).toBeInTheDocument()
})

it('blocks a profile without ADMIN_PORTAL_ACCESS before sending the list request', async () => {
  const requests = []
  installAdapter((params) => requests.push(params), [])

  renderWithProviders(<AppRoutes />, { route: '/orders' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
  expect(requests).toEqual([])
})

it('honors a forbidden response from the Backend', async () => {
  installAdapter(() => {
    throw new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' })
  })

  renderWithProviders(<AppRoutes />, { route: '/orders' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
})

it('lets Admin retry after a Backend error', async () => {
  const user = userEvent.setup()
  let attempts = 0
  installAdapter(() => {
    attempts += 1
    if (attempts === 1) {
      throw new ApiError({ status: 500, code: 'ERROR', message: 'Server error' })
    }
    return { content: [order('ORD-RETRY', 'COMPLETED')], page: 1, size: 20, hasNext: false }
  })

  renderWithProviders(<AppRoutes />, { route: '/orders' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được đơn hàng')
  await user.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByText('ORD-RETRY')).toBeInTheDocument()
})

const detailId = 'f0f15b07-03f2-4cc6-a02f-ca71c4b84305'
const orderSummary = {
  ...order('ORD-DETAIL', 'SHIPPING'),
  id: detailId,
}

it('opens an order and returns to the original filtered page', async () => {
  const user = userEvent.setup()
  const search = '?page=2&status=SHIPPING'
  installAdapter(
    (params) => {
      expect(params).toEqual({ page: 2, size: 20, status: 'SHIPPING' })
      return { content: [orderSummary], page: 2, size: 20, hasNext: false }
    },
    ['ADMIN_PORTAL_ACCESS'],
    () => ({
      ...orderSummary,
      paymentMethod: 'ONLINE_BANKING',
      paymentStatus: 'SUCCESSFUL',
      paidAt: '2026-11-29T10:02:00Z',
      confirmedAt: '2026-11-29T10:05:00Z',
      shippedAt: '2026-11-29T11:00:00Z',
      deliveredAt: null,
      items: [{ id: 1, productName: 'Máy ảnh mẫu', quantity: 2, unitPrice: 125_000 }],
    }),
  )

  renderWithProviders(<AppRoutes />, { route: '/orders' + search })
  const orderLink = await screen.findByRole('link', { name: 'ORD-DETAIL' })
  expect(orderLink).toHaveAttribute('href', '/orders/' + detailId + search)
  await user.click(orderLink)
  expect(await screen.findByRole('heading', { name: 'ORD-DETAIL' })).toBeInTheDocument()
  expect(screen.getByText('Máy ảnh mẫu')).toBeInTheDocument()
  expect(screen.getByText('Thanh toán thành công')).toBeInTheDocument()
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
    expect.stringContaining('Tạo đơn'),
    expect.stringContaining('Thanh toán'),
    expect.stringContaining('Xác nhận đơn'),
    expect.stringContaining('Bắt đầu giao'),
  ])

  const back = screen.getByRole('link', { name: 'Quay lại đơn hàng' })
  expect(back).toHaveAttribute('href', '/orders' + search)
  await user.click(back)
  expect(await screen.findByRole('link', { name: 'ORD-DETAIL' })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' })).toHaveValue('SHIPPING')
  expect(screen.getByText('Trang 2')).toBeInTheDocument()
})

it('shows unavailable payment data for legacy orders', async () => {
  installAdapter(
    () => {
      throw new Error('Unexpected list request')
    },
    ['ADMIN_PORTAL_ACCESS'],
    () => ({ ...orderSummary, paymentMethod: null, paymentStatus: null, items: [] }),
  )

  renderWithProviders(<AppRoutes />, { route: '/orders/' + detailId })
  expect(await screen.findByRole('heading', { name: 'ORD-DETAIL' })).toBeInTheDocument()
  expect(screen.getAllByText('Chưa có dữ liệu')).toHaveLength(2)
  expect(screen.getByText('Đơn hàng chưa có sản phẩm.')).toBeInTheDocument()
})

it('shows an order not found response with a link to the original list', async () => {
  installAdapter(
    () => {
      throw new Error('Unexpected list request')
    },
    ['ADMIN_PORTAL_ACCESS'],
    () => {
      throw new ApiError({ status: 404, code: 'ORDER_NOT_EXISTED', message: 'Order not found' })
    },
  )

  renderWithProviders(<AppRoutes />, { route: '/orders/' + detailId + '?status=SHIPPING' })
  expect(await screen.findByText('Không tìm thấy đơn hàng')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Quay lại đơn hàng' })).toHaveAttribute(
    'href',
    '/orders?status=SHIPPING',
  )
})

it('blocks detail requests when the profile lacks order access', async () => {
  let requests = 0
  installAdapter(
    () => {
      requests += 1
    },
    [],
    () => {
      requests += 1
    },
  )

  renderWithProviders(<AppRoutes />, { route: '/orders/' + detailId })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
  expect(requests).toBe(0)
})

it('filters by debounced keyword and date range, blocks invalid date range, and clears filters', async () => {
  const user = userEvent.setup()
  const requests = []
  installAdapter((params) => {
    requests.push(params)
    return { content: [order('ORD-2026', 'CONFIRMED')], page: 1, size: 20, hasNext: false }
  })

  renderWithProviders(<AppRoutes />, { route: '/orders' })
  expect(await screen.findByText('ORD-2026')).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-11-10' } })
  fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-11-20' } })
  await user.type(screen.getByRole('searchbox', { name: 'Tìm theo mã đơn...' }), 'ORD-2026')

  await waitFor(
    () => {
      expect(requests).toContainEqual({
        page: 1,
        size: 20,
        keyword: 'ORD-2026',
        from: '2026-11-10',
        to: '2026-11-20',
      })
    },
    { timeout: 2000 },
  )

  const countBeforeInvalid = requests.length
  fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-11-25' } })
  expect(
    await screen.findByText('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.'),
  ).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled()
  expect(requests.length).toBe(countBeforeInvalid)

  await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
  expect(await screen.findByText('ORD-2026')).toBeInTheDocument()
  expect(screen.getByLabelText('Từ ngày')).toHaveValue('')
  expect(screen.getByLabelText('Đến ngày')).toHaveValue('')
  expect(screen.getByRole('searchbox', { name: 'Tìm theo mã đơn...' })).toHaveValue('')
})

it('exports multi-page filtered orders with deduplication and displays truncated banner at 50-page cap', async () => {
  const user = userEvent.setup()
  const downloadSpy = vi.spyOn(csvExport, 'downloadCsv').mockReturnValue('orders-mock.csv')
  const exportPages = []

  installAdapter((params) => {
    if (params.size === 20) {
      return { content: [order('ORD-1', 'SHIPPING')], page: 1, size: 20, hasNext: true }
    }
    exportPages.push(params)
    const rows = [order(`ORD-P${params.page}`, 'SHIPPING')]
    if (params.page === 2) {
      rows.push(order('ORD-P1', 'SHIPPING'))
    }
    return {
      content: rows,
      page: params.page,
      size: 100,
      hasNext: true,
    }
  })

  renderWithProviders(<AppRoutes />, { route: '/orders?status=SHIPPING' })
  expect(await screen.findByText('ORD-1')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Xuất CSV' }))

  expect(await screen.findByRole('status')).toHaveTextContent(
    'Chỉ xuất tối đa 5000 đơn hàng đầu tiên.',
  )
  expect(exportPages).toHaveLength(50)
  expect(exportPages[0]).toEqual({ page: 1, size: 100, status: 'SHIPPING' })
  expect(exportPages[49]).toEqual({ page: 50, size: 100, status: 'SHIPPING' })
  expect(downloadSpy).toHaveBeenCalledOnce()
  const payload = downloadSpy.mock.calls[0][0]
  expect(payload.filenamePrefix).toBe('orders')
  expect(payload.rows).toHaveLength(50)
})

it('preserves status selected immediately after typing keyword before debounce fires', async () => {
  const user = userEvent.setup()
  const requests = []
  installAdapter((params) => {
    requests.push(params)
    return { content: [order('ORD-RACE', 'SHIPPING')], page: 1, size: 20, hasNext: false }
  })

  renderWithProviders(<AppRoutes />, { route: '/orders' })
  expect(await screen.findByText('ORD-RACE')).toBeInTheDocument()

  // Type keyword then immediately change status before 400ms debounce timer fires
  fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm theo mã đơn...' }), {
    target: { value: 'ORD-RACE' },
  })
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }),
    'SHIPPING',
  )

  await waitFor(
    () => {
      expect(requests).toContainEqual({
        page: 1,
        size: 20,
        status: 'SHIPPING',
        keyword: 'ORD-RACE',
      })
    },
    { timeout: 2000 },
  )

  expect(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' })).toHaveValue('SHIPPING')
  expect(screen.getByRole('link', { name: 'ORD-RACE' })).toHaveAttribute(
    'href',
    '/orders/ORD-RACE?status=SHIPPING&keyword=ORD-RACE',
  )
})

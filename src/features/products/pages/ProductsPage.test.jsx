import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter
const active = {
  id: '8453536b-bc6f-4a52-9d94-a9f1d8113042',
  title: 'Máy ảnh đang bán',
  status: 'ACTIVE',
  price: 120000,
  createdAt: '2026-11-27T10:00:00Z',
}
const removed = {
  id: '594eccbb-c4ad-47e3-9fab-55ecfacbd989',
  title: 'Máy ảnh đã gỡ',
  status: 'REMOVED',
  price: 100000,
  removalReason: 'Mô tả sản phẩm sai',
  images: [],
  media: [],
}

const storeA = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Cửa hàng Máy Ảnh A',
}

function installAdapter(permissions) {
  const requests = vi.fn(async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin-id', roles: ['ADMIN'], permissions }
    } else if (config.url === '/api/v1/stores') {
      data = { page: 1, size: 100, content: [storeA], hasNext: false }
    } else if (config.url === '/api/v1/products/admin') {
      const { page, size, status } = config.params
      data = {
        page,
        size,
        content: [status === 'REMOVED' ? removed : active],
        hasNext: status !== 'REMOVED' && page === 2,
      }
    } else if (config.url === '/api/v1/products/' + removed.id) {
      data = removed
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  })
  apiClient.defaults.adapter = requests
  return requests
}

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('pages the Admin list, resets page on filter changes, and preserves the filter from detail', async () => {
  const requests = installAdapter(['PRODUCT_MODERATE'])
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/products?page=2&status=ACTIVE' })

  await screen.findByRole('link', { name: active.title })
  expect(screen.getByText('Trang 2')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(await screen.findByText('Trang 3')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled()

  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'REMOVED')
  const link = await screen.findByRole('link', { name: removed.title })
  expect(link).toHaveAttribute('href', '/products/' + removed.id + '?status=REMOVED')
  expect(screen.getByText('Trang 1')).toBeInTheDocument()

  await user.click(link)
  expect(await screen.findByRole('heading', { name: removed.title })).toBeInTheDocument()
  expect(screen.getByText(removed.removalReason)).toBeInTheDocument()
  await user.click(screen.getByRole('link', { name: 'Về danh sách sản phẩm' }))
  expect(await screen.findByRole('link', { name: removed.title })).toBeInTheDocument()
  expect(screen.getByLabelText('Trạng thái')).toHaveValue('REMOVED')

  const listParams = requests.mock.calls
    .map(([config]) => config)
    .filter((config) => config.url === '/api/v1/products/admin')
    .map((config) => config.params)
  expect(listParams).toEqual(
    expect.arrayContaining([
      { page: 2, size: 20, status: 'ACTIVE' },
      { page: 3, size: 20, status: 'ACTIVE' },
      { page: 1, size: 20, status: 'REMOVED' },
    ]),
  )
})

it.each(['/products', '/products/' + removed.id])(
  'blocks requests outside the moderation permission at %s',
  async (route) => {
    const requests = installAdapter([])
    renderWithProviders(<AppRoutes />, { route })

    expect(await screen.findByText('Không đủ quyền truy cập')).toBeInTheDocument()
    expect(new Set(requests.mock.calls.map(([config]) => config.url))).toEqual(
      new Set(['/api/v1/users/me']),
    )
  },
)

it('debounces keyword search, sends keyword to Backend, and clears filters', async () => {
  const requests = installAdapter(['PRODUCT_MODERATE'])
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/products?status=ACTIVE' })

  await screen.findByRole('link', { name: active.title })
  const searchInput = screen.getByRole('searchbox', { name: 'Tìm theo tên sản phẩm...' })
  await user.type(searchInput, 'Leica')

  await waitFor(
    () => {
      const listParams = requests.mock.calls
        .map(([config]) => config)
        .filter((config) => config.url === '/api/v1/products/admin')
        .map((config) => config.params)
      expect(listParams).toContainEqual({
        page: 1,
        size: 20,
        status: 'ACTIVE',
        keyword: 'Leica',
      })
    },
    { timeout: 2000 },
  )

  await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
  expect(screen.getByLabelText('Trạng thái')).toHaveValue('')
  expect(searchInput).toHaveValue('')
  expect(screen.queryByRole('button', { name: 'Xóa bộ lọc' })).not.toBeInTheDocument()

  await waitFor(() => {
    const listParams = requests.mock.calls
      .map(([config]) => config)
      .filter((config) => config.url === '/api/v1/products/admin')
      .map((config) => config.params)
    expect(listParams).toContainEqual({ page: 1, size: 20 })
  })
})

it('preserves status changed during keyword debounce window without clobbering filters', async () => {
  const requests = installAdapter(['PRODUCT_MODERATE'])
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/products' })

  await screen.findByRole('link', { name: active.title })
  fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm theo tên sản phẩm...' }), {
    target: { value: 'Canon' },
  })
  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'REMOVED')

  await waitFor(
    () => {
      const listParams = requests.mock.calls
        .map(([config]) => config)
        .filter((config) => config.url === '/api/v1/products/admin')
        .map((config) => config.params)
      expect(listParams).toContainEqual({
        page: 1,
        size: 20,
        status: 'REMOVED',
        keyword: 'Canon',
      })
    },
    { timeout: 2000 },
  )

  expect(screen.getByLabelText('Trạng thái')).toHaveValue('REMOVED')
  const link = await screen.findByRole('link', { name: removed.title })
  expect(link).toHaveAttribute('href', `/products/${removed.id}?status=REMOVED&keyword=Canon`)
})

it('filters products by storeId and preserves storeId in detail links', async () => {
  const requests = installAdapter(['PRODUCT_MODERATE', 'USER_STORE_MANAGE'])
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/products' })

  await screen.findByRole('link', { name: active.title })
  const storeSelect = await screen.findByLabelText('Gian hàng')
  await screen.findByRole('option', { name: storeA.name })

  await user.selectOptions(storeSelect, storeA.id)

  await waitFor(() => {
    const listParams = requests.mock.calls
      .map(([config]) => config)
      .filter((config) => config.url === '/api/v1/products/admin')
      .map((config) => config.params)
    expect(listParams).toContainEqual({
      page: 1,
      size: 20,
      storeId: storeA.id,
    })
  })

  const link = await screen.findByRole('link', { name: active.title })
  expect(link).toHaveAttribute('href', `/products/${active.id}?storeId=${storeA.id}`)
})

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter

const rootCategoryId = 'f12d870c-aa49-43b6-a608-516b9152271f'
const childCategoryId = 'fc8a79dc-fc93-4ca2-8bdf-15d0753d40f3'
const itemId1 = '11111111-1111-4111-8111-111111111111'
const itemId2 = '22222222-2222-4222-8222-222222222222'

const sampleCategories = [
  {
    id: rootCategoryId,
    name: 'Máy ảnh',
    children: [{ id: childCategoryId, name: 'Máy ảnh phim', children: [] }],
  },
]

function makeItem(overrides = {}) {
  return {
    id: itemId1,
    categoryId: childCategoryId,
    brand: 'Sony',
    modelName: 'WH-1000XM5',
    referencePrice: 8000000,
    currency: 'VND',
    createdAt: '2026-11-29T08:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    updatedBy: '33333333-3333-4333-8333-333333333333',
    ...overrides,
  }
}

function installAdapter({ permissions = ['ADMIN_PORTAL_ACCESS'], loadPage, onWrite } = {}) {
  const listRequests = []
  const requests = vi.fn(async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin-id', roles: ['ADMIN'], permissions }
    } else if (config.method === 'get' && config.url === '/api/v1/categories') {
      data = structuredClone(sampleCategories)
    } else if (config.method === 'get' && config.url === '/api/admin/reference-prices') {
      listRequests.push(config.params.toString())
      expect(config.params.get('size')).toBe('20')
      expect(config.params.getAll('sort')).toEqual(['updatedAt,desc', 'id,desc'])
      data = loadPage(config.params)
    } else if (onWrite) {
      data = await onWrite(config)
      if (config.method === 'delete') return { status: 204, data: '', config }
    } else {
      throw new Error('Unexpected request: ' + config.method + ' ' + config.url)
    }

    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  })

  apiClient.defaults.adapter = requests
  return { requests, listRequests }
}

const nativeDialog = HTMLDialogElement.prototype

beforeAll(() => {
  Object.defineProperties(nativeDialog, {
    showModal: {
      configurable: true,
      value() {
        this.setAttribute('open', '')
      },
    },
    close: {
      configurable: true,
      value() {
        this.removeAttribute('open')
      },
    },
  })
})

afterAll(() => {
  delete nativeDialog.showModal
  delete nativeDialog.close
})

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('opens from the sidebar, maps category names, and paginates Spring Pages', async () => {
  const user = userEvent.setup()
  const { listRequests } = installAdapter({
    loadPage: (params) => {
      const page = Number(params.get('page'))
      return {
        number: page - 1,
        totalPages: 2,
        content: [
          makeItem({
            id: page === 1 ? itemId1 : itemId2,
            modelName: page === 1 ? 'WH-1000XM5' : 'A7 IV',
          }),
        ],
      }
    },
  })

  renderWithProviders(<AppRoutes />, { route: '/reference-prices' })

  expect(await screen.findByRole('heading', { name: 'Giá tham chiếu' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Giá tham chiếu' })).toHaveAttribute(
    'href',
    '/reference-prices',
  )
  const table = await screen.findByRole('table', { name: 'Giá tham chiếu' })
  expect(await within(table).findByText('Máy ảnh / Máy ảnh phim')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'WH-1000XM5' })).toHaveAttribute(
    'href',
    '/reference-prices/' + itemId1,
  )

  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(await screen.findByText('A7 IV')).toBeInTheDocument()
  expect(screen.getByText('Trang 2')).toBeInTheDocument()
  expect(listRequests.map((query) => new URLSearchParams(query).get('page'))).toEqual(['1', '2'])
})

it('renders empty state when Backend returns no reference prices', async () => {
  installAdapter({
    loadPage: () => ({ number: 0, totalPages: 0, content: [] }),
  })

  renderWithProviders(<AppRoutes />, { route: '/reference-prices' })
  expect(await screen.findByText('Chưa có giá tham chiếu')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Trang sau' })).not.toBeInTheDocument()
})

it('hides navigation entry and blocks requests when Admin lacks ADMIN_PORTAL_ACCESS', async () => {
  const { requests } = installAdapter({
    permissions: [],
    loadPage: () => {
      throw new Error('Unexpected list request')
    },
  })

  renderWithProviders(<AppRoutes />, { route: '/reference-prices' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
  expect(screen.queryByRole('link', { name: 'Giá tham chiếu' })).not.toBeInTheDocument()
  expect(new Set(requests.mock.calls.map(([config]) => config.url))).toEqual(
    new Set(['/api/v1/users/me']),
  )
})

it('honors a 403 Forbidden response from Backend', async () => {
  installAdapter({
    loadPage: () => {
      throw new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' })
    },
  })

  renderWithProviders(<AppRoutes />, { route: '/reference-prices' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
})

it('validates form fields and creates a reference price entry', async () => {
  const items = []
  const create = vi.fn((config) => {
    expect(config.method).toBe('post')
    expect(config.url).toBe('/api/admin/reference-prices')
    expect(JSON.parse(config.data)).toEqual({
      categoryId: childCategoryId,
      brand: 'Fujifilm',
      modelName: 'X100VI',
      referencePrice: 42500000,
    })
    const created = makeItem({
      id: itemId2,
      categoryId: childCategoryId,
      brand: 'Fujifilm',
      modelName: 'X100VI',
      referencePrice: 42500000,
    })
    items.push(created)
    return created
  })

  installAdapter({
    loadPage: () => ({ number: 0, totalPages: items.length ? 1 : 0, content: [...items] }),
    onWrite: create,
  })

  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/reference-prices' })

  await user.click(await screen.findByRole('button', { name: 'Thêm giá tham chiếu' }))
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
  expect(await within(dialog).findByText('Vui lòng chọn danh mục.')).toBeInTheDocument()
  expect(create).not.toHaveBeenCalled()

  await user.selectOptions(within(dialog).getByLabelText('Danh mục'), childCategoryId)
  await user.type(within(dialog).getByLabelText('Hãng'), '  Fujifilm  ')
  await user.type(within(dialog).getByLabelText('Mẫu sản phẩm'), '  X100VI  ')
  await user.type(within(dialog).getByLabelText('Giá tham chiếu'), '42500000')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  expect(await screen.findByText('X100VI')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(create).toHaveBeenCalledOnce()
})

it('updates only referencePrice in edit mode, keeps input on error, and sends full PUT payload', async () => {
  const items = [makeItem({ referencePrice: 8000000 })]
  const update = vi.fn((config) => {
    expect(config.method).toBe('put')
    expect(config.url).toBe('/api/admin/reference-prices/' + itemId1)
    const body = JSON.parse(config.data)
    expect(body).toEqual({
      categoryId: childCategoryId,
      brand: 'Sony',
      modelName: 'WH-1000XM5',
      referencePrice: 7500000,
    })

    if (update.mock.calls.length === 1) {
      throw new AxiosError('Conflict', undefined, config, undefined, {
        config,
        status: 409,
        data: { success: false, code: 'CONCURRENT_MODIFICATION' },
      })
    }

    items[0] = { ...items[0], referencePrice: body.referencePrice }
    return items[0]
  })

  installAdapter({
    loadPage: () => ({ number: 0, totalPages: 1, content: [...items] }),
    onWrite: update,
  })

  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/reference-prices' })

  await user.click(await screen.findByRole('button', { name: 'Sửa giá WH-1000XM5' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByLabelText('Danh mục')).not.toBeInTheDocument()
  expect(within(dialog).queryByLabelText('Hãng')).not.toBeInTheDocument()
  expect(within(dialog).queryByLabelText('Mẫu sản phẩm')).not.toBeInTheDocument()

  const priceInput = within(dialog).getByLabelText('Giá tham chiếu')
  expect(priceInput).toHaveValue('8000000')
  await user.clear(priceInput)
  await user.type(priceInput, '7500000')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Dữ liệu vừa thay đổi. Vui lòng tải lại và thử lại.',
  )
  expect(priceInput).toHaveValue('7500000')

  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(update).toHaveBeenCalledTimes(2)
})

it('confirms with model name, skips delete on cancel, and refreshes after 204 delete', async () => {
  const items = [makeItem()]
  const remove = vi.fn((config) => {
    expect(config.method).toBe('delete')
    expect(config.url).toBe('/api/admin/reference-prices/' + itemId1)
    items.length = 0
  })

  installAdapter({
    loadPage: () => ({ number: 0, totalPages: items.length ? 1 : 0, content: [...items] }),
    onWrite: remove,
  })

  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/reference-prices' })

  const trigger = await screen.findByRole('button', { name: 'Xóa WH-1000XM5' })
  await user.click(trigger)
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/WH-1000XM5/)).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }))
  expect(remove).not.toHaveBeenCalled()

  await user.click(trigger)
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa giá tham chiếu' }),
  )
  expect(await screen.findByText('Chưa có giá tham chiếu')).toBeInTheDocument()
  expect(remove).toHaveBeenCalledOnce()
})

it('filters by debounced keyword and categoryId, ignores invalid UUID, and preserves filters', async () => {
  const user = userEvent.setup()
  const { listRequests } = installAdapter({
    loadPage: () => ({ number: 0, totalPages: 1, content: [makeItem()] }),
  })

  renderWithProviders(<AppRoutes />, { route: '/reference-prices?categoryId=not-a-uuid' })
  expect(await screen.findByText('WH-1000XM5')).toBeInTheDocument()
  expect(new URLSearchParams(listRequests[0]).has('categoryId')).toBe(false)

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Lọc theo danh mục' }),
    childCategoryId,
  )
  await user.type(
    screen.getByRole('searchbox', { name: 'Tìm theo hãng hoặc mẫu sản phẩm...' }),
    'Sony',
  )

  await waitFor(
    () => {
      const parsed = listRequests.map((query) => Object.fromEntries(new URLSearchParams(query)))
      expect(parsed).toContainEqual(
        expect.objectContaining({
          page: '1',
          size: '20',
          categoryId: childCategoryId,
          keyword: 'Sony',
        }),
      )
    },
    { timeout: 2000 },
  )

  expect(screen.getByRole('link', { name: 'WH-1000XM5' })).toHaveAttribute(
    'href',
    `/reference-prices/${itemId1}?keyword=Sony&categoryId=${childCategoryId}`,
  )

  await user.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }))
  expect(screen.getByRole('combobox', { name: 'Lọc theo danh mục' })).toHaveValue('')
  expect(screen.getByRole('searchbox', { name: 'Tìm theo hãng hoặc mẫu sản phẩm...' })).toHaveValue(
    '',
  )
})

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter

const categoryId = 'fc8a79dc-fc93-4ca2-8bdf-15d0753d40f3'
const itemId = '11111111-1111-4111-8111-111111111111'
const updaterId = '33333333-3333-4333-8333-333333333333'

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

beforeEach(() => setAccessToken('detail-test-token'))

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('renders reference price detail, preserves list query on Back, edits price, and deletes back to list', async () => {
  let record = {
    id: itemId,
    categoryId,
    brand: 'Sony',
    modelName: 'WH-1000XM5',
    referencePrice: 8000000,
    currency: 'VND',
    createdAt: '2026-11-29T08:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    updatedBy: updaterId,
  }
  const writes = vi.fn((config) => {
    if (config.method === 'put') {
      const body = JSON.parse(config.data)
      record = { ...record, referencePrice: body.referencePrice }
      return record
    }
    if (config.method === 'delete') {
      record = null
      return ''
    }
    throw new Error('Unexpected write: ' + config.method)
  })

  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/v1/users/me') {
      return {
        status: 200,
        data: {
          success: true,
          code: 'SUCCESS',
          data: { id: 'admin-id', roles: ['ADMIN'], permissions: ['ADMIN_PORTAL_ACCESS'] },
        },
        config,
      }
    }
    if (config.url === '/api/v1/categories') {
      return {
        status: 200,
        data: {
          success: true,
          code: 'SUCCESS',
          data: [{ id: categoryId, name: 'Tai nghe', children: [] }],
        },
        config,
      }
    }
    if (config.method === 'get' && config.url === '/api/admin/reference-prices/' + itemId) {
      return {
        status: 200,
        data: { success: true, code: 'SUCCESS', data: structuredClone(record) },
        config,
      }
    }
    if (config.method === 'get' && config.url === '/api/admin/reference-prices') {
      return {
        status: 200,
        data: {
          success: true,
          code: 'SUCCESS',
          data: { number: 1, totalPages: 2, content: [] },
        },
        config,
      }
    }
    if (config.url === '/api/admin/reference-prices/' + itemId) {
      const data = writes(config)
      if (config.method === 'delete') return { status: 204, data: '', config }
      return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
    }
    throw new Error('Unexpected request: ' + config.method + ' ' + config.url)
  }

  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: `/reference-prices/${itemId}?page=2` })

  expect(await screen.findByRole('heading', { name: 'WH-1000XM5' })).toBeInTheDocument()
  expect(screen.getByText('Tai nghe')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Quay lại danh sách' })).toHaveAttribute(
    'href',
    '/reference-prices?page=2',
  )

  await user.click(screen.getByRole('button', { name: 'Cập nhật giá tham chiếu' }))
  const editDialog = screen.getByRole('dialog')
  const priceInput = within(editDialog).getByLabelText('Giá tham chiếu')
  await user.clear(priceInput)
  await user.type(priceInput, '7200000')
  await user.click(within(editDialog).getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  await user.click(screen.getByRole('button', { name: 'Xóa' }))
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa giá tham chiếu' }),
  )
  expect(await screen.findByRole('heading', { name: 'Giá tham chiếu' })).toBeInTheDocument()
  expect(writes).toHaveBeenCalledTimes(2)
})

it('shows not-found state without querying Backend for a non-UUID path', async () => {
  const requests = vi.fn(async (config) => {
    if (config.url === '/api/v1/users/me') {
      return {
        status: 200,
        data: {
          success: true,
          code: 'SUCCESS',
          data: { id: 'admin-id', roles: ['ADMIN'], permissions: ['ADMIN_PORTAL_ACCESS'] },
        },
        config,
      }
    }
    throw new Error('Unexpected request: ' + config.url)
  })
  apiClient.defaults.adapter = requests

  renderWithProviders(<AppRoutes />, { route: '/reference-prices/not-a-uuid' })
  expect(await screen.findByText('Không tìm thấy giá tham chiếu')).toBeInTheDocument()
  expect(requests).toHaveBeenCalledTimes(1)
})

it('shows ForbiddenState when Backend returns 403 on detail', async () => {
  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/v1/users/me') {
      return {
        status: 200,
        data: {
          success: true,
          code: 'SUCCESS',
          data: { id: 'admin-id', roles: ['ADMIN'], permissions: ['ADMIN_PORTAL_ACCESS'] },
        },
        config,
      }
    }
    if (config.url === '/api/v1/categories') {
      return { status: 200, data: { success: true, code: 'SUCCESS', data: [] }, config }
    }
    throw new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' })
  }

  renderWithProviders(<AppRoutes />, { route: '/reference-prices/' + itemId })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
})

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const productId = '8453536b-bc6f-4a52-9d94-a9f1d8113042'
const detailPath = '/api/v1/products/' + productId
const active = { id: productId, title: 'Máy ảnh', status: 'ACTIVE', media: [], images: [] }
const listKey = ['admin', 'products', 'admin-id', 'list', { page: 1, status: 'ACTIVE' }]
const originalAdapter = apiClient.defaults.adapter

function installAdapter({ remove, getProduct = () => active }) {
  apiClient.defaults.adapter = async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin-id', roles: ['ADMIN'], permissions: ['PRODUCT_MODERATE'] }
    } else if (config.url === detailPath && config.method === 'get') {
      data = getProduct()
    } else if (config.url === detailPath + '/remove' && config.method === 'put') {
      data = await remove(config)
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
}

function conflict(config, code) {
  throw new AxiosError('Conflict', undefined, config, undefined, {
    status: 409,
    config,
    data: { success: false, code },
  })
}

async function openRemoval(user) {
  await user.click(await screen.findByRole('button', { name: 'Gỡ sản phẩm' }))
  return within(screen.getByRole('dialog'))
}

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('cancels without a request, requires a reason, and updates detail after confirmed removal', async () => {
  const remove = vi.fn((config) => {
    expect(JSON.parse(config.data)).toEqual({ reason: 'Mô tả sai' })
    return { ...active, status: 'REMOVED', removalReason: 'Mô tả sai' }
  })
  installAdapter({ remove })
  const user = userEvent.setup()
  const { queryClient } = renderWithProviders(<AppRoutes />, { route: '/products/' + productId })
  queryClient.setQueryData(listKey, { content: [active], hasNext: false })

  let dialog = await openRemoval(user)
  await user.click(dialog.getByRole('button', { name: 'Hủy' }))
  expect(remove).not.toHaveBeenCalled()

  dialog = await openRemoval(user)
  await user.click(dialog.getByRole('button', { name: 'Gỡ sản phẩm' }))
  expect(await dialog.findByText('Vui lòng nhập lý do gỡ.')).toBeInTheDocument()
  expect(remove).not.toHaveBeenCalled()

  await user.type(dialog.getByLabelText('Lý do gỡ'), '  Mô tả sai  ')
  await user.click(dialog.getByRole('button', { name: 'Gỡ sản phẩm' }))

  expect(await screen.findByText('Đã gỡ')).toBeInTheDocument()
  expect(screen.getByText('Mô tả sai')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(remove).toHaveBeenCalledOnce()
  expect(queryClient.getQueryState(listKey).isInvalidated).toBe(true)
})

it('keeps the reason and active state when the Backend rejects a reserved product', async () => {
  const remove = vi.fn((config) => conflict(config, 'PRODUCT_RESERVED'))
  installAdapter({ remove })
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/products/' + productId })

  const dialog = await openRemoval(user)
  const reason = dialog.getByLabelText('Lý do gỡ')
  await user.type(reason, 'Mô tả sai')
  await user.click(dialog.getByRole('button', { name: 'Gỡ sản phẩm' }))

  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'Sản phẩm đang được giữ chỗ cho một lượt thanh toán.',
  )
  expect(reason).toHaveValue('Mô tả sai')
  expect(screen.getByText('Đang bán')).toBeInTheDocument()
  expect(remove).toHaveBeenCalledOnce()
})

it('refreshes a changed product after a status conflict and prevents another removal attempt', async () => {
  let current = active
  const remove = vi.fn((config) => {
    current = { ...active, status: 'SOLD' }
    return conflict(config, 'PRODUCT_STATUS_LOCKED')
  })
  installAdapter({ remove, getProduct: () => current })
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/products/' + productId })

  const dialog = await openRemoval(user)
  await user.type(dialog.getByLabelText('Lý do gỡ'), 'Mô tả sai')
  await user.click(dialog.getByRole('button', { name: 'Gỡ sản phẩm' }))

  expect(await dialog.findByRole('alert')).toHaveTextContent(
    'Trạng thái sản phẩm đã thay đổi. Chỉ bài đang bán mới có thể được gỡ.',
  )
  expect(await screen.findByText('Đã bán')).toBeInTheDocument()
  const confirm = dialog.getByRole('button', { name: 'Gỡ sản phẩm' })
  expect(confirm).toBeDisabled()
  await user.click(confirm)
  expect(remove).toHaveBeenCalledOnce()
  await user.click(dialog.getByRole('button', { name: 'Hủy' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Gỡ sản phẩm' })).not.toBeInTheDocument()
})

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter

const rootId = 'f12d870c-aa49-43b6-a608-516b9152271f'
const childId = 'fc8a79dc-fc93-4ca2-8bdf-15d0753d40f3'

function installAdapter(permissions, onWrite) {
  const categories = [
    {
      id: rootId,
      name: 'Máy ảnh',
      description: 'Danh mục máy ảnh',
      children: [{ id: childId, name: 'Máy ảnh phim', children: [] }],
    },
  ]
  const requests = vi.fn(async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin-id', roles: ['ADMIN'], permissions }
    } else if (config.method === 'get' && config.url === '/api/v1/categories') {
      data = structuredClone(categories)
    } else if (onWrite) {
      data = await onWrite(config, categories)
      if (config.method === 'delete') return { status: 204, data: '', config }
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }

    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  })
  apiClient.defaults.adapter = requests
  return requests
}

const nativeDialog = HTMLDialogElement.prototype

beforeAll(() => {
  // jsdom does not implement the native dialog methods.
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

it('opens the category route from the sidebar and renders children under their parent', async () => {
  installAdapter(['CATEGORY_MANAGE'])
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })

  await user.click(await screen.findByRole('link', { name: 'Quản lý danh mục' }))
  expect(await screen.findByRole('heading', { name: 'Quản lý danh mục' })).toBeInTheDocument()
  const parent = await screen.findByRole('heading', { name: 'Máy ảnh' })
  expect(within(parent.closest('li')).getByText('Máy ảnh phim')).toBeInTheDocument()
})

it('does not request the category tree when the Admin lacks CATEGORY_MANAGE', async () => {
  const requests = installAdapter([])
  renderWithProviders(<AppRoutes />, { route: '/categories' })

  expect(await screen.findByText('Không đủ quyền truy cập')).toBeInTheDocument()
  expect(new Set(requests.mock.calls.map(([config]) => config.url))).toEqual(
    new Set(['/api/v1/users/me']),
  )
})

it('validates the name and adds a child under the chosen root', async () => {
  const create = vi.fn((config, categories) => {
    expect(config.method).toBe('post')
    expect(config.url).toBe('/api/v1/categories')
    expect(JSON.parse(config.data)).toEqual({
      name: 'Ống kính',
      description: null,
      parentId: rootId,
    })
    const child = { id: 'new-child', name: 'Ống kính', children: [] }
    categories[0].children.push(child)
    return child
  })
  installAdapter(['CATEGORY_MANAGE'], create)
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/categories' })

  await user.click(await screen.findByRole('button', { name: 'Thêm danh mục' }))
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))
  expect(await within(dialog).findByText('Vui lòng nhập tên danh mục.')).toBeInTheDocument()
  expect(create).not.toHaveBeenCalled()

  await user.type(within(dialog).getByLabelText('Tên danh mục'), '  Ống kính  ')
  await user.selectOptions(within(dialog).getByLabelText('Danh mục cha'), rootId)
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  expect(await screen.findByText('Ống kính')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(create).toHaveBeenCalledOnce()
})

it('keeps edits on a duplicate-name error and saves only the editable fields on retry', async () => {
  const update = vi.fn((config, categories) => {
    expect(config.method).toBe('put')
    expect(config.url).toBe('/api/v1/categories/' + childId)
    const body = JSON.parse(config.data)
    expect(body).toEqual({ name: 'Máy ảnh film', description: null })

    if (update.mock.calls.length === 1) {
      throw new AxiosError('Conflict', undefined, config, undefined, {
        config,
        status: 409,
        data: { success: false, code: 'CATEGORY_NAME_ALREADY_EXISTS' },
      })
    }

    const item = categories[0].children[0]
    item.name = body.name
    return item
  })
  installAdapter(['CATEGORY_MANAGE'], update)
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/categories' })

  const childRow = (await screen.findByText('Máy ảnh phim')).closest('li')
  await user.click(within(childRow).getByRole('button', { name: 'Sửa danh mục' }))

  const dialog = screen.getByRole('dialog')
  const name = within(dialog).getByLabelText('Tên danh mục')
  expect(name).toHaveValue('Máy ảnh phim')
  expect(within(dialog).queryByLabelText('Danh mục cha')).not.toBeInTheDocument()

  await user.clear(name)
  await user.type(name, 'Máy ảnh film')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(
    'Tên này đã được dùng trong cùng cấp danh mục.',
  )
  expect(name).toHaveValue('Máy ảnh film')
  await user.click(within(dialog).getByRole('button', { name: 'Lưu' }))

  expect(await screen.findByText('Máy ảnh film')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(update).toHaveBeenCalledTimes(2)
})

it('cancels without sending a request and refreshes the tree after a real 204-shaped response', async () => {
  const remove = vi.fn((config, categories) => {
    expect(config.method).toBe('delete')
    expect(config.url).toBe('/api/v1/categories/' + childId)
    categories[0].children = []
  })
  installAdapter(['CATEGORY_MANAGE'], remove)
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/categories' })

  const child = 'Máy ảnh phim'
  const trigger = await screen.findByRole('button', { name: 'Xóa ' + child })
  await user.click(trigger)
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(new RegExp(child))).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }))
  expect(remove).not.toHaveBeenCalled()
  expect(screen.getByText(child)).toBeInTheDocument()

  await user.click(trigger)
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa danh mục' }))
  await waitFor(() => expect(screen.queryByText(child)).not.toBeInTheDocument())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(remove).toHaveBeenCalledOnce()
})

it.each([
  [
    'CATEGORY_HAS_CHILDREN',
    'Máy ảnh',
    'Danh mục này còn mục con. Hãy xử lý các mục con trước khi xóa.',
  ],
  ['CATEGORY_HAS_LISTINGS', 'Máy ảnh phim', 'Danh mục này đang được sản phẩm sử dụng.'],
])('keeps the category and shows the Backend refusal %s', async (code, name, message) => {
  installAdapter(['CATEGORY_MANAGE'], (config) => {
    throw new AxiosError('Conflict', undefined, config, undefined, {
      config,
      status: 409,
      data: { success: false, code },
    })
  })
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/categories' })

  await user.click(await screen.findByRole('button', { name: 'Xóa ' + name }))
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Xóa danh mục' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent(message)
  expect(screen.getByText(name, { exact: true })).toBeInTheDocument()
})

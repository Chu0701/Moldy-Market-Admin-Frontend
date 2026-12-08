import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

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

beforeEach(() => {
  setAccessToken('test-admin-token')
  if (!window.PointerEvent) window.PointerEvent = MouseEvent
})

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

function openPage(route = '/categories') {
  return renderWithProviders(<AppRoutes />, { route, dataRouter: true })
}

async function openBranch(user) {
  await user.click(await screen.findByRole('button', { name: 'Mở Máy ảnh' }))
}

async function selectDelete(user, name) {
  await user.click(await screen.findByRole('button', { name: 'Thao tác cho ' + name }))
  await user.click(await screen.findByRole('menuitem', { name: 'Xóa', exact: true }))
  return screen.findByRole('alertdialog')
}

it('starts collapsed and finds children using an unaccented search', async () => {
  installAdapter(['CATEGORY_MANAGE'])
  const user = userEvent.setup()
  openPage()

  const tree = await screen.findByRole('tree', { name: 'Cây danh mục' })
  expect(within(tree).getByRole('treeitem', { name: 'Máy ảnh' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  expect(within(tree).queryByRole('treeitem', { name: 'Máy ảnh phim' })).not.toBeInTheDocument()

  await user.type(screen.getByRole('searchbox', { name: 'Tìm danh mục' }), 'MAY ANH PHIM')
  expect(within(tree).getByRole('treeitem', { name: 'Máy ảnh' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  expect(
    within(tree).getByRole('treeitem', { name: 'Máy ảnh phim' }).querySelector('mark'),
  ).toHaveTextContent('Máy ảnh phim')
})

it('opens the category route from the sidebar and navigates the tree by keyboard', async () => {
  installAdapter(['CATEGORY_MANAGE'])
  const user = userEvent.setup()
  openPage('/dashboard')

  await user.click(await screen.findByRole('link', { name: 'Quản lý danh mục' }))
  const parent = await screen.findByRole('treeitem', { name: 'Máy ảnh' })
  parent.focus()
  await user.keyboard('{ArrowRight}')
  expect(parent).toHaveAttribute('aria-expanded', 'true')
  await user.keyboard('{ArrowRight}')
  const child = screen.getByRole('treeitem', { name: 'Máy ảnh phim' })
  expect(child).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(child).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('region', { name: 'Máy ảnh phim' })).toBeInTheDocument()
  await user.keyboard('{ArrowLeft}')
  expect(parent).toHaveFocus()
  await user.keyboard('{ArrowLeft}')
  expect(screen.queryByRole('treeitem', { name: 'Máy ảnh phim' })).not.toBeInTheDocument()
})

it('does not request the category tree when the Admin lacks CATEGORY_MANAGE', async () => {
  const requests = installAdapter([])
  openPage()

  expect(await screen.findByText('Không đủ quyền truy cập')).toBeInTheDocument()
  expect(new Set(requests.mock.calls.map(([config]) => config.url))).toEqual(
    new Set(['/api/v1/users/me']),
  )
})

it('validates the name and adds a child in the inline editor', async () => {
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
  openPage()

  await user.click(await screen.findByRole('button', { name: 'Thêm danh mục' }))
  const editor = screen.getByRole('region', { name: 'Thêm danh mục' })
  const save = within(editor).getByRole('button', { name: 'Lưu thay đổi' })
  expect(save).toBeDisabled()
  await user.selectOptions(within(editor).getByLabelText('Danh mục cha'), rootId)
  await user.click(save)
  expect(await within(editor).findByText('Vui lòng nhập tên danh mục.')).toBeInTheDocument()
  expect(create).not.toHaveBeenCalled()

  await user.type(within(editor).getByLabelText('Tên danh mục'), '  Ống kính  ')
  await user.click(save)
  expect(await screen.findByRole('treeitem', { name: 'Ống kính' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu danh mục.')
  expect(create).toHaveBeenCalledOnce()
})

it('keeps edits on a duplicate-name error and saves only supported fields on retry', async () => {
  const update = vi.fn((config, categories) => {
    expect(config.method).toBe('put')
    expect(config.url).toBe('/api/v1/categories/' + childId)
    const body = JSON.parse(config.data)
    expect(body).toEqual({ name: 'Máy ảnh film', description: null })
    if (update.mock.calls.length === 1) {
      throw new AxiosError('Conflict', undefined, config, undefined, {
        config,
        status: 409,
        data: { success: false, code: 'CAT_007' },
      })
    }
    categories[0].children[0].name = body.name
    return categories[0].children[0]
  })
  installAdapter(['CATEGORY_MANAGE'], update)
  const user = userEvent.setup()
  openPage()
  await openBranch(user)
  await user.click(screen.getByRole('button', { name: 'Sửa Máy ảnh phim' }))

  const editor = screen.getByRole('region', { name: 'Máy ảnh phim' })
  const name = within(editor).getByLabelText('Tên danh mục')
  expect(name).toHaveValue('Máy ảnh phim')
  expect(within(editor).queryByLabelText('Danh mục cha')).not.toBeInTheDocument()
  const save = within(editor).getByRole('button', { name: 'Lưu thay đổi' })

  await user.clear(name)
  await user.type(name, 'Máy ảnh film')
  await user.click(save)
  expect(
    await within(editor).findByText('Tên này đã được dùng trong cùng cấp danh mục.'),
  ).toBeInTheDocument()
  expect(name).toHaveValue('Máy ảnh film')
  await user.click(save)

  expect(await screen.findByRole('treeitem', { name: 'Máy ảnh film' })).toBeInTheDocument()
  expect(update).toHaveBeenCalledTimes(2)
})

it('warns before route navigation and keeps the draft when the dialog is closed with Escape', async () => {
  installAdapter(['CATEGORY_MANAGE'])
  const user = userEvent.setup()
  openPage()

  await user.click(await screen.findByRole('button', { name: 'Sửa Máy ảnh' }))
  const name = screen.getByLabelText('Tên danh mục')
  await user.type(name, ' mới')
  await user.click(screen.getByRole('link', { name: 'Tổng quan' }))
  expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(name).toHaveValue('Máy ảnh mới')
})

it('blocks deletion before sending a request if the category has children', async () => {
  const remove = vi.fn()
  installAdapter(['CATEGORY_MANAGE'], remove)
  const user = userEvent.setup()
  openPage()

  const dialog = await selectDelete(user, 'Máy ảnh')
  expect(within(dialog).getByText(/còn danh mục con/)).toBeInTheDocument()
  expect(within(dialog).queryByRole('button', { name: 'Xóa danh mục' })).not.toBeInTheDocument()
  expect(remove).not.toHaveBeenCalled()
})

it('cancels without deleting and refreshes the tree after 204', async () => {
  const remove = vi.fn((config, categories) => {
    expect(config.method).toBe('delete')
    expect(config.url).toBe('/api/v1/categories/' + childId)
    categories[0].children = []
  })
  installAdapter(['CATEGORY_MANAGE'], remove)
  const user = userEvent.setup()
  openPage()
  await openBranch(user)

  const dialog = await selectDelete(user, 'Máy ảnh phim')
  await user.click(within(dialog).getByRole('button', { name: 'Hủy' }))
  expect(remove).not.toHaveBeenCalled()

  const confirmed = await selectDelete(user, 'Máy ảnh phim')
  await user.click(within(confirmed).getByRole('button', { name: 'Xóa danh mục' }))
  await waitFor(() =>
    expect(screen.queryByRole('treeitem', { name: 'Máy ảnh phim' })).not.toBeInTheDocument(),
  )
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(remove).toHaveBeenCalledOnce()
})

it.each(['CAT_003', 'CATEGORY_HAS_LISTINGS'])(
  'keeps the category and stops retry on Backend refusal %s',
  async (code) => {
    installAdapter(['CATEGORY_MANAGE'], (config) => {
      throw new AxiosError('Conflict', undefined, config, undefined, {
        config,
        status: 409,
        data: { success: false, code },
      })
    })
    const user = userEvent.setup()
    openPage()
    await openBranch(user)

    const dialog = await selectDelete(user, 'Máy ảnh phim')
    await user.click(within(dialog).getByRole('button', { name: 'Xóa danh mục' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Danh mục này đang được sản phẩm sử dụng.',
    )
    expect(within(dialog).queryByRole('button', { name: 'Xóa danh mục' })).not.toBeInTheDocument()
  },
)

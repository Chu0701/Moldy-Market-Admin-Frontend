import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter
const root = '/api/v1/admin/users'
const account = { id: 'test-user', email: 'user@example.test', fullName: 'Tài khoản mẫu' }

function response(config, data) {
  return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
}

beforeEach(() => setAccessToken('test-admin-token'))

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('loads the user detail and sends lock and unlock through the signed-in API client', async () => {
  const user = userEvent.setup()
  const expectedReason = '[Spam] Đăng nhiều bài trùng'
  let locked = false
  const userData = () => ({
    ...account,
    roles: ['USER'],
    status: locked ? 'LOCKED' : 'ACTIVE',
    canLock: !locked,
    canUnlock: locked,
  })

  apiClient.defaults.adapter = async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer test-admin-token')

    if (config.url === '/api/v1/users/me') {
      return response(config, { id: 'admin', roles: ['ADMIN'], permissions: ['USER_STORE_MANAGE'] })
    }

    if (config.url === root) {
       expect(config.params).toMatchObject({ page: 1, status: 'ACTIVE', role: 'INDIVIDUAL' })
      return response(config, { content: [userData()], page: 1, hasNext: false, totalElements: 1 })
    }

    const detailPath = root + '/' + account.id
    if (config.url === detailPath) return response(config, userData())
    if (config.url === detailPath + '/status-history') return response(config, [])

    if (config.url === detailPath + '/lock') {
      expect(config.method).toBe('patch')
      expect(JSON.parse(config.data)).toEqual({ reason: expectedReason, durationMinutes: 60 })
      locked = true
      return response(config, userData())
    }

    if (config.url === detailPath + '/unlock') {
      expect(config.method).toBe('patch')
      expect(JSON.parse(config.data)).toEqual({ note: 'Đã kiểm tra lại' })
      locked = false
      return response(config, userData())
    }

    throw new Error('Unexpected request: ' + config.url)
  }

  renderWithProviders(<AppRoutes />, { route: '/users?status=ACTIVE&role=INDIVIDUAL' })
  await user.click(await screen.findByRole('link', { name: 'Xem chi tiết ' + account.fullName }))
  expect(await screen.findByRole('heading', { name: account.fullName })).toBeInTheDocument()
  expect(await screen.findByText('Chưa có lịch sử.')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Khóa' }))
  const lockDialog = within(screen.getByRole('dialog'))
  await user.selectOptions(lockDialog.getByLabelText('Thời hạn khóa'), '60')
  await user.selectOptions(lockDialog.getByLabelText('Loại vi phạm'), 'SPAM')
  await user.type(lockDialog.getByLabelText('Mô tả vi phạm'), 'Đăng nhiều bài trùng')
  await user.click(lockDialog.getByRole('button', { name: 'Khóa' }))
  await user.click(await screen.findByRole('button', { name: 'Mở khóa' }))

  const unlockDialog = within(screen.getByRole('dialog'))
  await user.type(unlockDialog.getByLabelText('Ghi chú (không bắt buộc)'), 'Đã kiểm tra lại')
  await user.click(unlockDialog.getByRole('button', { name: 'Mở khóa' }))
  expect(await screen.findByRole('button', { name: 'Khóa' })).toBeInTheDocument()
})

it('blocks the Users route before calling the API without USER_STORE_MANAGE', async () => {
  const requests = []
  apiClient.defaults.adapter = async (config) => {
    requests.push(config.url)
    return response(config, { id: 'admin', roles: ['ADMIN'], permissions: [] })
  }

  renderWithProviders(<AppRoutes />, { route: '/users' })

  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(requests).toContain('/api/v1/users/me')
  expect(requests.some((path) => path.startsWith(root))).toBe(false)
})

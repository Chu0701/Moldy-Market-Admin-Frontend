import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const adapter = apiClient.defaults.adapter
const id = '8af90d86-45ef-4a78-bc40-618ca52e3afb'
const root = '/api/v1/admin/appraisers'
const route = '/appraisers/' + id
const profile = {
  id,
  fullName: 'Chuyên gia mẫu',
  email: 'sample@example.test',
  bio: 'Máy ảnh cổ',
  status: 'PENDING',
  verificationLevel: 'UNVERIFIED',
  totalCompletedAppraisals: 0,
  reviewCount: 0,
  categories: [{ categoryId: 'c1', categoryName: 'Máy ảnh', verified: false }],
}

function installAdapter({ status = 'PENDING', change, allowed = true, statusError } = {}) {
  setAccessToken('appraiser-test-token')
  let currentStatus = status
  let statusData = {
    id,
    userId: 'user-id',
    status,
    verificationLevel: status === 'PENDING' ? 'UNVERIFIED' : 'BASIC',
    rejectionReason: null,
    suspensionReason: status === 'SUSPENDED' ? 'Lý do đình chỉ mẫu' : null,
    suspensionUntil: null,
  }
  const submit = vi.fn()
  const statusRead = vi.fn()
  const detailRead = vi.fn()
  apiClient.defaults.adapter = async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer appraiser-test-token')
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin', roles: ['ADMIN'], permissions: allowed ? ['APPRAISER_APPROVE'] : [] }
    } else if (config.url === root) {
      data = { content: [profile], number: 0, totalPages: 1 }
    } else if (config.url === `${root}/${id}/status`) {
      statusRead()
      throw new Error('A second status request is unnecessary')
    } else if (config.url === `${root}/${id}`) {
      detailRead()
      if (statusError) throw new ApiError(statusError)
      const { rejectionReason, suspensionReason, suspensionUntil, ...current } = statusData
      data = {
        profile: { ...profile, ...current },
        rejectionReason,
        suspensionReason,
        suspensionUntil,
      }
    } else if (config.url.startsWith(`${root}/${id}/`)) {
      const action = config.url.split('/').at(-1)
      const body = config.data ? JSON.parse(config.data) : undefined
      expect(config.method).toBe('patch')
      submit(action, body)
      const update = change?.(currentStatus, body, action)
      currentStatus = update?.status ?? currentStatus
      statusData = { ...statusData, ...update, status: currentStatus }
      data = statusData
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
  return { submit, statusRead, detailRead }
}

async function openAction(user, label) {
  await user.click(await screen.findByRole('button', { name: label }))
  return within(screen.getByRole('dialog'))
}

afterEach(() => {
  apiClient.defaults.adapter = adapter
  clearAccessToken()
})

it('opens detail from the list with profile data and reads status by Profile ID', async () => {
  const user = userEvent.setup()
  const { statusRead, detailRead } = installAdapter()
  renderWithProviders(<AppRoutes />, { route: '/appraisers' })
  await user.click(await screen.findByRole('link', { name: profile.fullName }))
  expect(await screen.findByRole('heading', { name: profile.fullName })).toBeInTheDocument()
  expect(screen.getByText(profile.bio)).toBeInTheDocument()
  expect(screen.getByText('Máy ảnh')).toBeInTheDocument()
  expect(statusRead).not.toHaveBeenCalled()
  expect(detailRead).toHaveBeenCalledTimes(1)
})

it('supports direct URL reload with status actions and fresh profile fields', async () => {
  const { statusRead, detailRead } = installAdapter()
  renderWithProviders(<AppRoutes />, { route })
  expect(await screen.findByRole('heading', { name: profile.fullName })).toBeInTheDocument()
  expect(screen.getByText(profile.bio)).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Duyệt hồ sơ' })).toBeEnabled()
  expect(statusRead).not.toHaveBeenCalled()
  expect(detailRead).toHaveBeenCalledTimes(1)
})

it('shows not found when the detail API returns 404', async () => {
  installAdapter({
    statusError: { status: 404, code: 'RESOURCE_NOT_FOUND', message: 'Not found' },
  })
  renderWithProviders(<AppRoutes />, { route })
  expect(await screen.findByText('Không tìm thấy hồ sơ')).toBeInTheDocument()
})

it('shows forbidden when the detail API returns 403', async () => {
  installAdapter({ statusError: { status: 403, code: 'ACCESS_DENIED', message: 'Forbidden' } })
  renderWithProviders(<AppRoutes />, { route })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
})

it('keeps the existing 401 session error handling for the detail API', async () => {
  installAdapter({ statusError: { status: 401, code: 'UNAUTHENTICATED', message: 'Unauthorized' } })
  renderWithProviders(<AppRoutes />, { route })
  expect(await screen.findByText('Không tải được chi tiết hồ sơ')).toBeInTheDocument()
})

it('approves and rejects PENDING profiles with the contract payloads', async () => {
  const user = userEvent.setup()
  const { submit } = installAdapter({
    change: (_status, body, action) => ({
      status: action === 'approve' ? 'ACTIVE' : 'REJECTED',
      verificationLevel: action === 'approve' ? 'BASIC' : 'UNVERIFIED',
      rejectionReason: body?.rejectionReason,
    }),
  })
  renderWithProviders(<AppRoutes />, { route })
  const approve = await openAction(user, 'Duyệt hồ sơ')
  await user.click(approve.getByRole('button', { name: 'Duyệt hồ sơ' }))
  expect(await screen.findByRole('button', { name: 'Đình chỉ' })).toBeEnabled()
  expect(submit).toHaveBeenCalledWith('approve', undefined)
})

it('rejects a PENDING profile with the contract payload', async () => {
  const user = userEvent.setup()
  const { submit } = installAdapter({
    change: (_status, body) => ({ status: 'REJECTED', rejectionReason: body?.rejectionReason }),
  })
  renderWithProviders(<AppRoutes />, { route })
  const reject = await openAction(user, 'Từ chối hồ sơ')
  await user.type(reject.getByLabelText('Lý do'), 'Thiếu thông tin')
  await user.click(reject.getByRole('button', { name: 'Từ chối hồ sơ' }))
  expect(await screen.findByText('Thiếu thông tin')).toBeInTheDocument()
  expect(submit).toHaveBeenLastCalledWith('reject', { rejectionReason: 'Thiếu thông tin' })
})

it('suspends ACTIVE and resumes SUSPENDED profiles', async () => {
  const user = userEvent.setup()
  const { submit } = installAdapter({
    status: 'ACTIVE',
    change: (_status, body, action) => ({
      status: action === 'suspend' ? 'SUSPENDED' : 'ACTIVE',
      suspensionReason: body?.reason,
      suspensionUntil: body?.suspensionUntil,
    }),
  })
  renderWithProviders(<AppRoutes />, { route })
  const suspend = await openAction(user, 'Đình chỉ')
  await user.type(suspend.getByLabelText('Lý do'), 'Tạm thời rà soát')
  await user.click(suspend.getByRole('button', { name: 'Đình chỉ' }))
  expect(await screen.findByRole('button', { name: 'Khôi phục' })).toBeEnabled()
  expect(submit).toHaveBeenCalledWith('suspend', {
    reason: 'Tạm thời rà soát',
    suspensionUntil: null,
  })

  const resume = await openAction(user, 'Khôi phục')
  await user.click(resume.getByRole('button', { name: 'Khôi phục' }))
  expect(await screen.findByRole('button', { name: 'Đình chỉ' })).toBeEnabled()
  expect(submit).toHaveBeenLastCalledWith('resume', undefined)
})

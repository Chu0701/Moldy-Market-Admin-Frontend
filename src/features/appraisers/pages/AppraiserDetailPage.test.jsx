import { fireEvent, screen, within } from '@testing-library/react'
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
const appraiser = {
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

function installAdapter({ status = 'PENDING', change, allowed = true } = {}) {
  setAccessToken('appraiser-test-token')
  let detail = {
    profile: { ...appraiser, status },
    suspensionReason: status === 'SUSPENDED' ? 'Lý do đình chỉ mẫu' : null,
  }
  const submit = vi.fn()
  const read = vi.fn()
  apiClient.defaults.adapter = async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer appraiser-test-token')
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin', roles: ['ADMIN'], permissions: allowed ? ['APPRAISER_APPROVE'] : [] }
    } else if (config.url === root) {
      data = { content: [detail.profile], number: 1, totalPages: 2 }
    } else if (config.url === root + '/' + id) {
      read()
      data = detail
    } else if (config.url.startsWith(root + '/' + id + '/')) {
      const action = config.url.split('/').at(-1)
      const body = config.data ? JSON.parse(config.data) : undefined
      expect(config.method).toBe('patch')
      submit(action, body)
      detail = change(detail, body)
      if (detail.conflict) {
        throw new ApiError({
          status: 400,
          code: 'APPRAISER_STATUS_INVALID_FOR_UPDATE',
          message: 'Status changed',
        })
      }
      data = {
        status: detail.profile.status,
        verificationLevel: detail.profile.verificationLevel,
        rejectionReason: detail.rejectionReason,
        suspensionReason: detail.suspensionReason,
        suspensionUntil: detail.suspensionUntil,
      }
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
  return { submit, read }
}

async function openAction(user, label) {
  await user.click(await screen.findByRole('button', { name: label }))
  return within(screen.getByRole('dialog'))
}

afterEach(() => {
  apiClient.defaults.adapter = adapter
  clearAccessToken()
})

it('opens detail from a filtered page, approves, and preserves the list URL', async () => {
  const user = userEvent.setup()
  const { submit, read } = installAdapter({
    change: (current) => ({
      profile: { ...current.profile, status: 'ACTIVE', verificationLevel: 'BASIC' },
    }),
  })
  const queryKey = ['admin', 'appraisers', 'admin', 'list', { page: 1, status: '' }]
  const search = '?page=2&status=PENDING'
  const { queryClient } = renderWithProviders(<AppRoutes />, { route: '/appraisers' + search })
  queryClient.setQueryData(queryKey, { content: [] })

  await user.click(await screen.findByRole('link', { name: appraiser.fullName }))
  expect(await screen.findByRole('heading', { name: appraiser.fullName })).toBeInTheDocument()
  expect(screen.getByText('Máy ảnh cổ')).toBeInTheDocument()
  expect(screen.getByText('Máy ảnh')).toBeInTheDocument()
  const dialog = await openAction(user, 'Duyệt hồ sơ')
  await user.click(dialog.getByRole('button', { name: 'Duyệt hồ sơ' }))
  expect(await screen.findByText('Đã cập nhật trạng thái hồ sơ.')).toBeInTheDocument()
  expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Đình chỉ' })).toBeEnabled()
  expect(submit).toHaveBeenCalledWith('approve', undefined)
  expect(read).toHaveBeenCalledTimes(2)
  expect(queryClient.getQueryState(queryKey).isInvalidated).toBe(true)
  expect(screen.getByRole('link', { name: 'Quay lại danh sách' })).toHaveAttribute(
    'href',
    '/appraisers' + search,
  )
})

it('requires a reason before rejecting and sends rejectionReason', async () => {
  const user = userEvent.setup()
  const { submit } = installAdapter({
    change: (current, body) => ({
      profile: { ...current.profile, status: 'REJECTED' },
      rejectionReason: body.rejectionReason,
    }),
  })
  renderWithProviders(<AppRoutes />, { route })
  const dialog = await openAction(user, 'Từ chối hồ sơ')
  await user.click(dialog.getByRole('button', { name: 'Từ chối hồ sơ' }))
  expect(dialog.getByText('Nhập lý do.')).toBeInTheDocument()
  expect(submit).not.toHaveBeenCalled()
  await user.type(dialog.getByLabelText('Lý do'), 'Hồ sơ thiếu thông tin')
  await user.click(dialog.getByRole('button', { name: 'Từ chối hồ sơ' }))
  expect(await screen.findByText('Hồ sơ thiếu thông tin')).toBeInTheDocument()
  expect(submit).toHaveBeenCalledWith('reject', { rejectionReason: 'Hồ sơ thiếu thông tin' })
})

it.each([
  [
    'ACTIVE',
    'Đình chỉ',
    'suspend',
    { reason: 'Tạm thời rà soát', suspensionUntil: null },
    'SUSPENDED',
    'Đình chỉ',
  ],
  ['SUSPENDED', 'Khôi phục', 'resume', undefined, 'ACTIVE', 'Đang hoạt động'],
])(
  'applies the allowed action for %s',
  async (status, label, action, payload, nextStatus, nextLabel) => {
    const user = userEvent.setup()
    const { submit } = installAdapter({
      status,
      change: (current, body) => ({
        profile: { ...current.profile, status: nextStatus },
        suspensionReason: body?.reason,
      }),
    })
    renderWithProviders(<AppRoutes />, { route })
    const dialog = await openAction(user, label)
    if (payload) await user.type(dialog.getByLabelText('Lý do'), payload.reason)
    await user.click(dialog.getByRole('button', { name: label }))
    expect(await screen.findByText('Đã cập nhật trạng thái hồ sơ.')).toBeInTheDocument()
    expect(screen.getByText(nextLabel)).toBeInTheDocument()
    expect(submit).toHaveBeenCalledWith(action, payload)
  },
)

it('refreshes the profile when the server rejects a stale action', async () => {
  const user = userEvent.setup()
  const { submit } = installAdapter({
    change: (current) => ({ profile: { ...current.profile, status: 'REJECTED' }, conflict: true }),
  })
  renderWithProviders(<AppRoutes />, { route })
  const dialog = await openAction(user, 'Duyệt hồ sơ')
  await user.click(dialog.getByRole('button', { name: 'Duyệt hồ sơ' }))
  expect(
    await screen.findByText('Trạng thái hồ sơ đã đổi. Hãy kiểm tra lại trước khi thao tác.'),
  ).toBeInTheDocument()
  expect(await screen.findByText('Đã từ chối')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(submit).toHaveBeenCalledTimes(1)
})

it('blocks detail when APPRAISER_APPROVE is missing without requesting the profile', async () => {
  const { read } = installAdapter({ allowed: false })
  renderWithProviders(<AppRoutes />, { route })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
  expect(read).not.toHaveBeenCalled()
})

it('rejects an elapsed suspension date and converts device time to an ISO instant', async () => {
  const user = userEvent.setup()
  const future = '2099-01-02T09:30'
  const { submit } = installAdapter({
    status: 'ACTIVE',
    change: (current, body) => ({
      profile: { ...current.profile, status: 'SUSPENDED' },
      suspensionReason: body.reason,
      suspensionUntil: body.suspensionUntil,
    }),
  })
  renderWithProviders(<AppRoutes />, { route })
  const dialog = await openAction(user, 'Đình chỉ')
  await user.type(dialog.getByLabelText('Lý do'), 'Rà soát hồ sơ')
  const until = dialog.getByLabelText('Thời điểm kết thúc đình chỉ')
  fireEvent.change(until, { target: { value: '2000-01-02T09:30' } })
  await user.click(dialog.getByRole('button', { name: 'Đình chỉ' }))
  expect(dialog.getByText('Chọn thời điểm trong tương lai.')).toBeInTheDocument()
  expect(submit).not.toHaveBeenCalled()

  fireEvent.change(until, { target: { value: future } })
  await user.click(dialog.getByRole('button', { name: 'Đình chỉ' }))
  expect(await screen.findByText('Đã cập nhật trạng thái hồ sơ.')).toBeInTheDocument()
  expect(submit).toHaveBeenCalledWith('suspend', {
    reason: 'Rà soát hồ sơ',
    suspensionUntil: new Date(future).toISOString(),
  })
})

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { ApiError } from '@/services/api/ApiError'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter
const endpoint = '/api/v1/admin/appraisers'
const permission = 'APPRAISER_APPROVE'

function installAdapter(load, permissions = [permission]) {
  const requests = []
  setAccessToken('appraiser-test-token')
  apiClient.defaults.adapter = async (config) => {
    expect(config.headers.get('Authorization')).toBe('Bearer appraiser-test-token')
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'admin', roles: ['ADMIN'], permissions }
    } else if (config.url === endpoint) {
      requests.push(config.params.toString())
      expect(config.params.get('size')).toBe('20')
      expect(config.params.getAll('sort')).toEqual(['createdAt,desc', 'id,desc'])
      data = load(config.params)
    } else {
      throw new Error('Unexpected request: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
  return requests
}

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
})

it('loads the next Spring Page and resets to page 1 after a status change', async () => {
  const user = userEvent.setup()
  const requests = installAdapter((params) => {
    const page = Number(params.get('page'))
    const status = params.get('status')
    return {
      number: page - 1,
      totalPages: status ? 1 : 2,
      content: [
        {
          id: 'fixture-' + page,
          fullName: status ? 'Hồ sơ đang chờ' : 'Chuyên gia trang ' + page,
          email: 'sample@example.test',
          status: status ?? 'ACTIVE',
          totalCompletedAppraisals: 8,
          createdAt: '2026-11-29T10:00:00Z',
        },
      ],
    }
  })
  renderWithProviders(<AppRoutes />, { route: '/appraisers' })
  expect(await screen.findByText('Chuyên gia trang 1')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Chuyên gia thẩm định' })).toHaveAttribute(
    'href',
    '/appraisers',
  )
  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(await screen.findByText('Chuyên gia trang 2')).toBeInTheDocument()
  expect(screen.getByText('Trang 2')).toBeInTheDocument()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Lọc theo trạng thái' }), 'PENDING')
  expect(await screen.findByText('Hồ sơ đang chờ')).toBeInTheDocument()
  expect(
    requests.map((query) => {
      const params = new URLSearchParams(query)
      return [params.get('page'), params.get('status')]
    }),
  ).toEqual([
    ['1', null],
    ['2', null],
    ['1', 'PENDING'],
  ])
})

it('renders the empty state for a successful response without profiles', async () => {
  installAdapter(() => ({ number: 0, totalPages: 0, content: [] }))
  renderWithProviders(<AppRoutes />, { route: '/appraisers?status=REJECTED' })
  expect(await screen.findByText('Không có hồ sơ phù hợp')).toBeInTheDocument()
  expect(screen.getByRole('combobox')).toHaveValue('REJECTED')
  expect(screen.queryByRole('button', { name: 'Trang sau' })).not.toBeInTheDocument()
})

it('hides the menu entry and skips the request when the Admin lacks permission', async () => {
  const requests = installAdapter(() => {
    throw new Error('Unexpected list request')
  }, [])
  renderWithProviders(<AppRoutes />, { route: '/appraisers' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
  expect(screen.queryByRole('link', { name: 'Chuyên gia thẩm định' })).not.toBeInTheDocument()
  expect(requests).toEqual([])
})

it('honors a forbidden response from Backend', async () => {
  installAdapter(() => {
    throw new ApiError({ status: 403, code: 'FORBIDDEN', message: 'Forbidden' })
  })
  renderWithProviders(<AppRoutes />, { route: '/appraisers' })
  expect(await screen.findByRole('alert')).toHaveTextContent('Không đủ quyền truy cập')
})

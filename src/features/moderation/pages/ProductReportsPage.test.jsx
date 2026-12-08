import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const adapter = apiClient.defaults.adapter
const path = '/api/v1/admin/product-reports'

afterEach(() => {
  apiClient.defaults.adapter = adapter
  clearAccessToken()
})

it('records a dismissal with a reason and refreshes the pending queue', async () => {
  const user = userEvent.setup()
  let pending = true
  setAccessToken('moderation-test-token')
  apiClient.defaults.adapter = async (config) => {
    let data
    if (config.url === '/api/v1/users/me') {
      data = { id: 'moderator', roles: ['ADMIN'], permissions: ['PRODUCT_MODERATE'] }
    } else if (config.url === path && config.method === 'get') {
      expect(config.params).toMatchObject({ status: 'PENDING', page: 1 })
      data = {
        content: pending
          ? [
              {
                id: 'report-1',
                productId: 'listing-1',
                productTitle: 'Áo mẫu',
                status: 'PENDING',
                reason: 'MISLEADING',
                createdAt: '2026-12-04T10:00:00Z',
              },
            ]
          : [],
        hasNext: false,
      }
    } else if (config.url === path + '/report-1' && config.method === 'patch') {
      expect(JSON.parse(config.data)).toEqual({
        status: 'DISMISSED',
        resolution: 'Đã đối chiếu ảnh',
      })
      pending = false
      data = { id: 'report-1', status: 'DISMISSED' }
    } else {
      throw new Error('Unexpected path: ' + config.url)
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }

  renderWithProviders(<AppRoutes />, { route: '/product-reports?status=PENDING' })
  expect(await screen.findByRole('link', { name: 'Áo mẫu' })).toHaveAttribute(
    'href',
    '/products/listing-1',
  )
  await user.click(screen.getByRole('button', { name: 'Bỏ qua báo cáo' }))
  const dialog = within(screen.getByRole('dialog'))
  const confirm = dialog.getByRole('button', { name: 'Xác nhận' })
  expect(confirm).toBeDisabled()
  await user.type(dialog.getByRole('textbox', { name: 'Lý do xử lý' }), 'Đã đối chiếu ảnh')
  await user.click(confirm)
  expect(await screen.findByText('Không có báo cáo trong nhóm này.')).toBeInTheDocument()
})

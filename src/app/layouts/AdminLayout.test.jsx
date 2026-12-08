import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'

import AppRoutes from '@/app/router/AppRoutes'
import i18n from '@/i18n'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'
import { renderWithProviders } from '@/test/testUtils'

const originalAdapter = apiClient.defaults.adapter

function installAdapter() {
  setAccessToken('layout-test-token')
  apiClient.defaults.adapter = async (config) => {
    let data = []
    if (config.url === '/api/v1/users/me') {
      data = {
        id: 'admin-layout-id',
        fullName: 'Quản trị viên',
        email: 'admin@example.test',
        roles: ['ADMIN'],
        permissions: [
          'ADMIN_PORTAL_ACCESS',
          'APPRAISER_APPROVE',
          'CATEGORY_MANAGE',
          'DISPUTE_ADJUDICATE',
          'PRODUCT_MODERATE',
          'USER_STORE_MANAGE',
        ],
      }
    } else if (config.url === '/api/v1/admin/orders' || config.url === '/api/v1/admin/appraisers') {
      data = { content: [], totalElements: 0 }
    }
    return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
  }
}

afterEach(async () => {
  apiClient.defaults.adapter = originalAdapter
  clearAccessToken()
  await i18n.changeLanguage('vi')
})

it('renders Vietnamese menu and breadcrumb labels by default and toggles cleanly to English', async () => {
  installAdapter()
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })

  const breadcrumb = await screen.findByRole('navigation', { name: 'Đường dẫn hiện tại' })
  expect(within(breadcrumb).getByText('Quản trị')).toBeInTheDocument()
  expect(within(breadcrumb).getByText('Tổng quan')).toBeInTheDocument()

  expect(screen.getByRole('link', { name: 'Tổng quan' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Gian hàng' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Sản phẩm' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Khiếu nại & hoàn tiền' })).toBeInTheDocument()
  expect(screen.getByText('Danh mục & Kiểm duyệt')).toBeInTheDocument()
  expect(screen.getByText('Giao dịch & Hậu mãi')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Ngôn ngữ' }))

  const enBreadcrumb = await screen.findByRole('navigation', { name: 'Current section' })
  expect(within(enBreadcrumb).getByText('Admin')).toBeInTheDocument()
  expect(within(enBreadcrumb).getByText('Overview')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Stores' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Products' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Disputes & refunds' })).toBeInTheDocument()
  expect(screen.getByText('Catalog & Moderation')).toBeInTheDocument()
  expect(screen.getByText('Orders & Support')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Language' }))
  expect(await screen.findByRole('link', { name: 'Gian hàng' })).toBeInTheDocument()
})

it('opens and closes the mobile navigation drawer with accessible triggers', async () => {
  installAdapter()
  const user = userEvent.setup()
  renderWithProviders(<AppRoutes />, { route: '/dashboard' })

  await user.click(await screen.findByRole('button', { name: 'Mở menu điều hướng' }))
  const drawer = screen.getByRole('dialog', { name: 'Điều hướng quản trị' })
  expect(within(drawer).getByRole('link', { name: 'Gian hàng' })).toBeInTheDocument()
  expect(within(drawer).getByRole('link', { name: 'Giá tham chiếu' })).toBeInTheDocument()

  await user.click(within(drawer).getByRole('button', { name: 'Đóng' }))
  expect(screen.queryByRole('dialog', { name: 'Điều hướng quản trị' })).not.toBeInTheDocument()
})

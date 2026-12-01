import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, expect, it } from 'vitest'

import { AppProviders } from '@/app/providers/AppProviders'
import { queryClient } from '@/app/providers/queryClient'
import AppRoutes from '@/app/router/AppRoutes'
import { clearAccessToken, setAccessToken } from '@/lib/tokenStorage'
import { apiClient } from '@/services/api/client'

const adapter = apiClient.defaults.adapter
function renderRoute(entry) {
  function Location() {
    const { pathname, search, hash } = useLocation()
    return <output aria-label="Current URL">{pathname + search + hash}</output>
  }

  render(
    <AppProviders>
      <MemoryRouter initialEntries={[entry]}>
        <AppRoutes />
        <Location />
      </MemoryRouter>
    </AppProviders>,
  )
}

afterEach(() => {
  apiClient.defaults.adapter = adapter
  clearAccessToken()
  queryClient.clear()
})

function ok(config, data) {
  return { status: 200, data: { success: true, code: 'SUCCESS', data }, config }
}

it('returns an administrator to the full original URL after sign-in', async () => {
  const user = userEvent.setup()
  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/v1/auth/login') {
      return ok(config, { userId: 'admin-id', accessToken: 'test-token' })
    }
    expect(config.url).toBe('/api/v1/users/me')
    return ok(config, { id: 'admin-id', roles: ['ADMIN'] })
  }

  renderRoute('/users?status=active#table')
  await waitFor(() => expect(screen.getByLabelText('Current URL')).toHaveTextContent('/login'))
  await user.type(screen.getByLabelText('Email'), 'admin@example.test')
  await user.type(screen.getByLabelText('Mật khẩu', { selector: 'input' }), 'test-password')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập quản trị' }))

  await waitFor(() =>
    expect(screen.getByLabelText('Current URL')).toHaveTextContent('/users?status=active#table'),
  )
})

it('revokes a restored session whose Backend profile lacks ADMIN', async () => {
  apiClient.defaults.adapter = async (config) => {
    if (config.url === '/api/v1/auth/logout') return ok(config, null)
    expect(config.url).toBe('/api/v1/users/me')
    return ok(config, { id: 'member-id', roles: ['USER'] })
  }
  setAccessToken('member-token')

  renderRoute('/vouchers')

  await waitFor(() => expect(screen.getByLabelText('Current URL')).toHaveTextContent('/login'))
  expect(await screen.findByRole('alert')).toHaveTextContent('cần quyền quản trị viên')
})

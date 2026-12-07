import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ProfilePage from '@/features/profile/pages/ProfilePage'
import * as authSession from '@/features/auth/adminSession'
import * as fileService from '@/services/files/fileUploadService'
import * as profileService from '@/services/users/profileService'
import { renderWithProviders } from '@/test/testUtils'

vi.mock('@/features/auth/adminSession', () => ({
  meQueryKey: ['users', 'me'],
  signOut: vi.fn(),
}))
vi.mock('@/services/users/profileService', () => ({
  updateMyProfile: vi.fn(),
  removeMyAvatar: vi.fn(),
  changeMyPassword: vi.fn(),
}))
vi.mock('@/services/files/fileUploadService', () => ({
  uploadAvatarImage: vi.fn(),
}))

const profile = {
  id: 'u-1',
  email: 'admin@moldy.vn',
  fullName: 'Hoang Admin',
  phone: '0912345678',
  address: 'Hà Nội',
  avatarUrl: null,
  status: 'ACTIVE',
  roles: ['ADMIN'],
  createdAt: '2026-10-01T00:00:00Z',
}

function renderPage() {
  return renderWithProviders(
    <Routes>
      <Route element={<Outlet context={profile} />}>
        <Route path="/" element={<ProfilePage />} />
      </Route>
    </Routes>,
  )
}

describe('ProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('saves edited personal info and validates the phone number', async () => {
    vi.mocked(profileService.updateMyProfile).mockResolvedValue({ ...profile, fullName: 'Hoang B' })
    const user = userEvent.setup()
    renderPage()

    const name = screen.getByLabelText('Họ và tên')
    await user.clear(name)
    await user.type(name, 'Hoang B')
    const phone = screen.getByLabelText('Số điện thoại')
    await user.clear(phone)
    await user.type(phone, '123')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText(/không hợp lệ/)).toBeInTheDocument()
    expect(profileService.updateMyProfile).not.toHaveBeenCalled()

    await user.clear(phone)
    await user.type(phone, '0987654321')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    await waitFor(() => {
      expect(profileService.updateMyProfile).toHaveBeenCalledWith({
        fullName: 'Hoang B',
        phone: '0987654321',
        address: 'Hà Nội',
      })
    })
    expect(await screen.findByText('Đã cập nhật hồ sơ.')).toBeInTheDocument()
  })

  it('rejects mismatched passwords, then changes password and signs out', async () => {
    vi.mocked(profileService.changeMyPassword).mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByLabelText('Mật khẩu hiện tại'), 'OldPass123!')
    await user.type(screen.getByLabelText('Mật khẩu mới'), 'NewPass456!')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'Different1!')
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))
    expect(await screen.findByText('Mật khẩu nhập lại không khớp.')).toBeInTheDocument()
    expect(profileService.changeMyPassword).not.toHaveBeenCalled()

    const confirm = screen.getByLabelText('Nhập lại mật khẩu mới')
    await user.clear(confirm)
    await user.type(confirm, 'NewPass456!')
    await user.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }))

    await waitFor(() => {
      expect(profileService.changeMyPassword).toHaveBeenCalledWith({
        currentPassword: 'OldPass123!',
        newPassword: 'NewPass456!',
      })
    })
    await waitFor(() => expect(authSession.signOut).toHaveBeenCalled())
  })

  it('uploads an avatar then links it to the profile by file id', async () => {
    vi.mocked(fileService.uploadAvatarImage).mockResolvedValue({ fileId: 'file-9' })
    vi.mocked(profileService.updateMyProfile).mockResolvedValue({
      ...profile,
      avatarUrl: '/api/v1/files/file-9/view',
    })
    const user = userEvent.setup()
    renderPage()

    await user.upload(
      screen.getByTestId('avatar-input'),
      new File(['x'], 'me.png', { type: 'image/png' }),
    )

    await waitFor(() => {
      expect(profileService.updateMyProfile).toHaveBeenCalledWith({
        fullName: 'Hoang Admin',
        phone: '0912345678',
        address: 'Hà Nội',
        avatarFileId: 'file-9',
      })
    })
    expect(await screen.findByText('Đã cập nhật ảnh đại diện.')).toBeInTheDocument()
  })
})

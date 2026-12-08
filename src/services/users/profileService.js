import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

/**
 * Cập nhật hồ sơ của chính admin. Backend ghi đè fullName; phone/address bỏ trống thì giữ nguyên
 * (phone) hoặc xóa (address). `avatarFileId` là id tệp USER_AVATAR đã confirm.
 * @param {{ fullName: string, phone?: string, address?: string, avatarFileId?: string }} payload
 */
export async function updateMyProfile({ fullName, phone, address, avatarFileId }) {
  const body = { fullName, address: address ?? '' }
  if (phone) body.phone = phone
  if (avatarFileId) body.avatarFileId = avatarFileId
  return unwrap(await apiClient.put('/api/v1/users/me', body))
}

/** Gỡ ảnh đại diện (avatarUrl rỗng = xóa). */
export async function removeMyAvatar({ fullName }) {
  return unwrap(await apiClient.put('/api/v1/users/me', { fullName, avatarUrl: '' }))
}

/**
 * Đổi mật khẩu. Sai mật khẩu hiện tại trả 401 nên PHẢI đặt skipAuthRefresh, nếu không
 * interceptor sẽ hiểu là phiên hết hạn và đăng xuất admin.
 */
export async function changeMyPassword({ currentPassword, newPassword }) {
  unwrap(
    await apiClient.put(
      '/api/v1/users/me/password',
      { currentPassword, newPassword },
      { skipAuthRefresh: true },
    ),
  )
}

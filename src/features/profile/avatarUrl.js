/** avatarUrl từ Backend có thể là đường dẫn tương đối `/api/v1/files/{id}/view` (endpoint công khai). */
export function resolveAvatarUrl(avatarUrl) {
  if (!avatarUrl) return undefined
  if (avatarUrl.startsWith('/')) return `${import.meta.env.VITE_API_BASE_URL || ''}${avatarUrl}`
  return avatarUrl
}

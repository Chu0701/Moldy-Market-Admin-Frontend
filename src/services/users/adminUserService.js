import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

const ADMIN_USERS_PATH = '/api/v1/admin/users'

/**
 * @typedef {'ACTIVE' | 'LOCKED' | 'PENDING_VERIFICATION'} UserStatus
 * @typedef {'USER' | 'OWNER' | 'STAFF' | 'APPRAISER' | 'ADMIN'} RoleName
 *
 * @typedef {{
 *   id: string,
 *   email: string,
 *   fullName: string,
 *   phone?: string | null,
 *   status: UserStatus,
 *   trustPoints: number,
 *   roles: RoleName[],
 *   createdAt: string,
 *   lockedAt?: string | null,
 *   lockedUntil?: string | null,
 *   canLock: boolean,
 *   canUnlock: boolean
 * }} AdminUserSummary
 *
 * @typedef {{ id: string, fullName: string, email: string }} ActorRef
 *
 * @typedef {{
 *   id: string,
 *   email: string,
 *   fullName: string,
 *   phone?: string | null,
 *   address?: string | null,
 *   status: UserStatus,
 *   trustPoints: number,
 *   roles: RoleName[],
 *   createdAt: string,
 *   updatedAt: string,
 *   lock: { reason: string, lockedAt: string, lockedUntil?: string | null, lockedBy?: ActorRef | null } | null,
 *   ownedStore: { id: string, name: string, status: 'ACTIVE' | 'BLOCKED' } | null,
 *   openOrdersAsBuyer: number,
 *   openOrdersAsSeller: number,
 *   canLock: boolean,
 *   canUnlock: boolean
 * }} AdminUserDetail
 *
 * @typedef {{
 *   id: string,
 *   fromStatus: UserStatus,
 *   toStatus: UserStatus,
 *   reason?: string | null,
 *   lockUntil?: string | null,
 *   actor?: ActorRef | null,
 *   createdAt: string
 * }} UserStatusHistoryItem
 *
 * @typedef {{
 *   content: T[],
 *   page: number,
 *   size: number,
 *   hasNext: boolean,
 *   totalElements: number | null
 * }} PagedResponse
 * @template T
 */

export const USER_STATUSES = /** @type {const} */ (['ACTIVE', 'LOCKED', 'PENDING_VERIFICATION'])
export const USER_ROLES = /** @type {const} */ (['USER', 'OWNER', 'STAFF', 'APPRAISER', 'ADMIN'])
export const USER_ROLE_FILTERS = /** @type {const} */ ([
  'ADMIN',
  'APPRAISER',
  'OWNER',
  'STAFF',
  'USER',
])

/**
 * Danh sách user cho admin. `page` bắt đầu từ 1 (theo PaginationConfig của Backend).
 * Chỉ gửi những bộ lọc có giá trị.
 * @param {{ keyword?: string, status?: string, role?: string, page?: number, size?: number }} params
 * @returns {Promise<PagedResponse<AdminUserSummary>>}
 */

export async function getAdminUsers(
  { keyword, status, role, page = 1, size = 20 } = {},
  { signal } = {},
) {
  const params = { page, size, sort: 'createdAt,desc' }
  if (keyword?.trim()) params.keyword = keyword.trim()
  if (status) params.status = status
  if (role) params.role = role

  const response = await apiClient.get(ADMIN_USERS_PATH, { params, signal })
  return unwrap(response)
}

/**
 * @param {string} userId
 *  @param {{ reason: string, durationMinutes?: number | null }} payload `durationMinutes` null/undefined = khóa vĩnh viễn
 * @returns {Promise<AdminUserDetail>}
 */
export async function getAdminUserDetail(userId, { signal } = {}) {
  const response = await apiClient.get(`${ADMIN_USERS_PATH}/${encodeURIComponent(userId)}`, {
    signal,
  })
  return unwrap(response)
}

/**
 * @param {string} userId
 * @returns {Promise<UserStatusHistoryItem[]>}
 */
export async function getAdminUserStatusHistory(userId, { signal } = {}) {
  const response = await apiClient.get(
    `${ADMIN_USERS_PATH}/${encodeURIComponent(userId)}/status-history`,
    { signal },
  )
  return unwrap(response)
}

/**
 * @param {string} userId
 * @param {{ reason: string }} payload
 * @returns {Promise<AdminUserDetail>}
 */
export async function lockAdminUser(userId, { reason, durationMinutes }) {
  const body = durationMinutes ? { reason, durationMinutes } : { reason }
  const response = await apiClient.patch(
    `${ADMIN_USERS_PATH}/${encodeURIComponent(userId)}/lock`,
    body,
  )
  return unwrap(response)
}

/**
 * @param {string} userId
 * @param {{ note?: string }} payload
 * @returns {Promise<AdminUserDetail>}
 */
export async function unlockAdminUser(userId, { note } = {}) {
  const body = note?.trim() ? { note: note.trim() } : {}
  const response = await apiClient.patch(
    `${ADMIN_USERS_PATH}/${encodeURIComponent(userId)}/unlock`,
    body,
  )
  return unwrap(response)
}

import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

export const STORE_STATUSES = ['ACTIVE', 'BLOCKED']

/**
 * @param {{ page: number, size: number, keyword?: string, status?: string, signal?: AbortSignal }} options
 */
export async function getAdminStores({ page, size, keyword, status, signal }) {
  const params = { page, size, sort: 'createdAt,desc' }
  const trimmedKeyword = keyword?.trim()
  if (trimmedKeyword) params.keyword = trimmedKeyword
  if (status) params.status = status

  const response = await apiClient.get('/api/v1/stores', {
    params,
    signal,
  })

  return unwrap(response)
}

export async function getAdminStore(storeId, { signal } = {}) {
  const response = await apiClient.get(`/api/v1/stores/admin/${encodeURIComponent(storeId)}`, {
    signal,
  })

  return unwrap(response)
}
/** @param {string} storeId @param {'ACTIVE' | 'BLOCKED'} status */
export async function updateAdminStoreStatus(storeId, status) {
  const response = await apiClient.put(`/api/v1/stores/${encodeURIComponent(storeId)}/status`, {
    status,
  })

  return unwrap(response)
}

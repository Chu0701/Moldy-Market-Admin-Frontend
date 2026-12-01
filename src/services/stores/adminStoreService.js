import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

/**
 * @param {{ page: number, size: number, signal?: AbortSignal }} options
 */
export async function getAdminStores({ page, size, signal }) {
  const response = await apiClient.get('/api/v1/stores', {
    params: { page, size, sort: 'createdAt,desc' },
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

import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

/** @param {{ page: number, size: number, status?: string, keyword?: string, storeId?: string, signal?: AbortSignal }} options */
export async function getAdminProducts({ page, size, status, keyword, storeId, signal }) {
  const params = { page, size }
  if (status) params.status = status
  const trimmedKeyword = keyword?.trim()
  if (trimmedKeyword) params.keyword = trimmedKeyword
  if (storeId) params.storeId = storeId

  const response = await apiClient.get('/api/v1/products/admin', {
    params,
    signal,
  })
  return unwrap(response)
}

/** @param {string} productId @param {{ signal?: AbortSignal }} [options] */
export async function getAdminProduct(productId, { signal } = {}) {
  const response = await apiClient.get('/api/v1/products/' + encodeURIComponent(productId), {
    signal,
  })
  return unwrap(response)
}

/** @param {string} productId @param {string} reason */
export async function removeAdminProduct(productId, reason) {
  const response = await apiClient.put(
    '/api/v1/products/' + encodeURIComponent(productId) + '/remove',
    { reason },
  )
  return unwrap(response)
}

/** @param {string} productId */
export async function restoreAdminProduct(productId) {
  const response = await apiClient.put(
    '/api/v1/products/' + encodeURIComponent(productId) + '/restore',
  )
  return unwrap(response)
}

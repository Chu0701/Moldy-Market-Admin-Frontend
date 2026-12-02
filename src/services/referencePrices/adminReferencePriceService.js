import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

/**
 * Fetches paginated admin reference prices (Spring Page: 1-based request page, 0-based response number).
 * @param {{ page?: number, size?: number, keyword?: string, categoryId?: string, signal?: AbortSignal }} [options]
 */
export async function getAdminReferencePrices({
  page = 1,
  size = 20,
  keyword,
  categoryId,
  signal,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
    sort: 'updatedAt,desc',
  })
  params.append('sort', 'id,desc')

  const trimmedKeyword = keyword?.trim()
  if (trimmedKeyword) params.set('keyword', trimmedKeyword)
  if (categoryId) params.set('categoryId', categoryId)

  const response = await apiClient.get('/api/admin/reference-prices', { params, signal })
  return unwrap(response)
}

/**
 * Fetches a single reference price by UUID.
 * @param {string} referencePriceId
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function getAdminReferencePriceDetail(referencePriceId, { signal } = {}) {
  const response = await apiClient.get(
    `/api/admin/reference-prices/${encodeURIComponent(referencePriceId)}`,
    { signal },
  )
  return unwrap(response)
}

/**
 * Creates a reference price entry.
 * @param {{ categoryId: string, brand: string, modelName: string, referencePrice: number }} payload
 */
export async function createReferencePrice({ categoryId, brand, modelName, referencePrice }) {
  const response = await apiClient.post('/api/admin/reference-prices', {
    categoryId,
    brand,
    modelName,
    referencePrice,
  })
  return unwrap(response)
}

/**
 * Updates a reference price entry.
 * Backend validates all four fields but persists referencePrice, updatedAt, and updatedBy only.
 * @param {string} referencePriceId
 * @param {{ categoryId: string, brand: string, modelName: string, referencePrice: number }} payload
 */
export async function updateReferencePrice(
  referencePriceId,
  { categoryId, brand, modelName, referencePrice },
) {
  const response = await apiClient.put(
    `/api/admin/reference-prices/${encodeURIComponent(referencePriceId)}`,
    {
      categoryId,
      brand,
      modelName,
      referencePrice,
    },
  )
  return unwrap(response)
}

/**
 * Deletes a reference price entry (204 No Content).
 * @param {string} referencePriceId
 */
export async function deleteReferencePrice(referencePriceId) {
  await apiClient.delete(`/api/admin/reference-prices/${encodeURIComponent(referencePriceId)}`)
}

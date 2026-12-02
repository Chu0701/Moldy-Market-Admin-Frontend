import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

/** @param {{ signal?: AbortSignal }} [options] */
export async function getCategoryTree({ signal } = {}) {
  const response = await apiClient.get('/api/v1/categories', { signal })
  return unwrap(response)
}

export async function createCategory({ name, description, parentId }) {
  const response = await apiClient.post('/api/v1/categories', {
    name,
    description,
    parentId,
  })

  return unwrap(response)
}

export async function updateCategory(categoryId, { name, description }) {
  const response = await apiClient.put(`/api/v1/categories/${encodeURIComponent(categoryId)}`, {
    name,
    description,
  })

  return unwrap(response)
}

/** @param {string} categoryId */
export async function deleteCategory(categoryId) {
  await apiClient.delete(`/api/v1/categories/${encodeURIComponent(categoryId)}`)
}

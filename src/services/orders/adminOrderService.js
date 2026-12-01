import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

/** @param {{ page: number, size: number, status?: string, signal?: AbortSignal }} options */
export async function getAdminOrders({ page, size, status, signal }) {
  const params = { page, size }
  if (status) params.status = status

  const response = await apiClient.get('/api/v1/admin/orders', { params, signal })
  return unwrap(response)
}

/** @param {string} orderId @param {{ signal?: AbortSignal }} [options] */
export async function getAdminOrderDetail(orderId, { signal } = {}) {
  const response = await apiClient.get(`/api/v1/admin/orders/${encodeURIComponent(orderId)}`, {
    signal,
  })
  return unwrap(response)
}

/** @param {string} orderId */
export async function startAdminOrderShipping(orderId) {
  const response = await apiClient.patch(
    `/api/v1/orders/admin/${encodeURIComponent(orderId)}/start-shipping`,
  )
  return unwrap(response)
}

/** @param {string} orderId */
export async function markAdminOrderDelivered(orderId) {
  const response = await apiClient.patch(
    `/api/v1/orders/admin/${encodeURIComponent(orderId)}/mark-delivered`,
  )
  return unwrap(response)
}

/** @param {string} orderId */
export async function confirmAdminOrderCodCollected(orderId) {
  const response = await apiClient.post(
    `/api/v1/orders/admin/${encodeURIComponent(orderId)}/cod-collected`,
  )
  return unwrap(response)
}

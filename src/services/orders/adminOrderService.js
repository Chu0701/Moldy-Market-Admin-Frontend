import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

export async function cancelAdminOrder(orderId, reason) {
  const response = await apiClient.post(
    `/api/v1/orders/admin/${encodeURIComponent(orderId)}/cancel`,
    { reason },
  )
  return unwrap(response)
}

const transactionsPath = '/api/v1/admin/payment-transactions'

export async function getPendingPayments({ page, signal }) {
  return unwrap(
    await apiClient.get(transactionsPath, {
      params: { pendingReconciliationOnly: true, page, size: 20 },
      signal,
    }),
  )
}

export async function refundPayment(transactionId, { buyerId, note }) {
  return unwrap(
    await apiClient.post(`${transactionsPath}/${encodeURIComponent(transactionId)}/refund`, {
      buyerId,
      note,
    }),
  )
}

const EXPORT_PAGE_SIZE = 100
export const MAX_EXPORT_PAGES = 50

/** @param {{ page: number, size: number, status?: string, keyword?: string, from?: string, to?: string, signal?: AbortSignal }} options */
export async function getAdminOrders({ page, size, status, keyword, from, to, signal }) {
  const params = { page, size }
  if (status) params.status = status
  const trimmedKeyword = keyword?.trim()
  if (trimmedKeyword) params.keyword = trimmedKeyword
  if (from) params.from = from
  if (to) params.to = to

  const response = await apiClient.get('/api/v1/admin/orders', { params, signal })
  return unwrap(response)
}

/**
 * Paginates all filtered admin orders (size=100, up to 50 pages / 5,000 rows) for CSV export.
 * Deduplicates by order.id across pages.
 * @param {{ status?: string, keyword?: string, from?: string, to?: string, signal?: AbortSignal }} [options]
 * @returns {Promise<{ rows: Array<Record<string, unknown>>, truncated: boolean }>}
 */
export async function exportAllFilteredAdminOrders({ status, keyword, from, to, signal } = {}) {
  const rows = []
  const seenIds = new Set()
  let truncated = false

  for (let page = 1; page <= MAX_EXPORT_PAGES; page += 1) {
    const data = await getAdminOrders({
      page,
      size: EXPORT_PAGE_SIZE,
      status,
      keyword,
      from,
      to,
      signal,
    })
    const content = Array.isArray(data?.content) ? data.content : []
    for (const order of content) {
      if (order?.id != null && seenIds.has(order.id)) continue
      if (order?.id != null) seenIds.add(order.id)
      rows.push(order)
    }

    const hasNext = data?.hasNext === true
    if (!hasNext || content.length === 0) break
    if (page === MAX_EXPORT_PAGES) {
      truncated = true
    }
  }

  return { rows, truncated }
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

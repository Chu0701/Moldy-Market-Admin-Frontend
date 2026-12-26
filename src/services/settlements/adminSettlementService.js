import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

/**
 * @typedef {Object} AdminSettlementResponse
 * @property {string} orderId
 * @property {string} orderCode
 * @property {string} sellerId
 * @property {string} state
 * @property {number} buyerPaidAmount
 * @property {number} sellerPayoutAmount
 * @property {string} bankName
 * @property {string} bankAccountNumber
 * @property {string} accountHolderName
 * @property {string|null} returnDeadline
 * @property {string|null} settlementRequestedAt
 * @property {string|null} settledAt
 * @property {string|null} evidenceFileId
 */

/**
 * Get pending bank settlements.
 *
 * The table uses zero-based indices. The API accepts and returns one-based page numbers.
 *
 * @param {{page?: number, size?: number, signal?: AbortSignal}} params
 */
export async function getPendingSettlements({ page = 0, size = 20, signal } = {}) {
  const response = await apiClient.get('/api/v1/admin/orders/settlements/pending', {
    params: { page: page + 1, size },
    signal,
  })

  const data = unwrap(response)
  return { ...data, page: data.page - 1 }
}

/**
 * Get settlement detail and existing transfer evidence.
 *
 * @param {string} orderId
 * @param {{signal?: AbortSignal}} options
 */
export async function getSettlementDetail(orderId, { signal } = {}) {
  const response = await apiClient.get(
    `/api/v1/admin/orders/${encodeURIComponent(orderId)}/settlement`,
    { signal },
  )

  return unwrap(response)
}

export async function claimSettlement(orderId) {
  await apiClient.post(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/settlement/claim`)
}

export async function settleInvalidAccount(orderId, { reason, confirmedNotTransferred }) {
  const response = await apiClient.post(
    `/api/v1/admin/orders/${encodeURIComponent(orderId)}/settlement/invalid-account`,
    { reason: reason.trim(), confirmedNotTransferred },
  )
  return unwrap(response)
}

/**
 * Complete bank transfer after the admin has actually transferred money.
 *
 * @param {string} orderId
 * @param {{fileIds: string[], note?: string}} payload
 */
export async function completeBankTransfer(orderId, payload) {
  const response = await apiClient.post(
    `/api/v1/admin/orders/${encodeURIComponent(orderId)}/settlement/complete`,
    {
      fileIds: payload.fileIds,
      note: payload.note?.trim() || null,
    },
  )

  return unwrap(response)
}

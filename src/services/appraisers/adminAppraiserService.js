import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

export async function getAdminAppraisers({ page, size, status, signal }) {
  const params = new URLSearchParams({
    page: String(page),
    size: String(size),
  })
  if (status) params.set('status', status)

  const response = await apiClient.get('/api/v1/admin/appraisers', { params, signal })
  return unwrap(response)
}

export async function getAdminAppraiserDetail(appraiserId, { signal } = {}) {
  const response = await apiClient.get(
    `/api/v1/admin/appraisers/${encodeURIComponent(appraiserId)}`,
    { signal },
  )
  return unwrap(response)
}

export async function getAdminAppraiserStatus(appraiserId, { signal } = {}) {
  const response = await apiClient.get(
    `/api/v1/admin/appraisers/${encodeURIComponent(appraiserId)}/status`,
    { signal },
  )
  return unwrap(response)
}

/** @param {string} appraiserId @param {'approve'|'reject'|'suspend'|'resume'} action */
export async function updateAdminAppraiserStatus(appraiserId, action, body) {
  if (!['approve', 'reject', 'suspend', 'resume'].includes(action)) {
    throw new TypeError('Invalid appraiser status action')
  }
  const response = await apiClient.patch(
    `/api/v1/admin/appraisers/${encodeURIComponent(appraiserId)}/${action}`,
    body,
  )
  return unwrap(response)
}

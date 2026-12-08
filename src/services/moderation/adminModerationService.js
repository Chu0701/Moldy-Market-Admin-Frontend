import { apiClient } from '@/services/api/client'
import { unwrap } from '@/services/api/unwrap'

const reportsPath = '/api/v1/admin/product-reports'

export async function getProductReports({ page, size = 20, status, signal }) {
  return unwrap(await apiClient.get(reportsPath, { params: { page, size, status }, signal }))
}

export async function resolveProductReport(id, request) {
  return unwrap(await apiClient.patch(reportsPath + '/' + encodeURIComponent(id), request))
}

export async function getAdminAudit({ page, action, signal }) {
  return unwrap(
    await apiClient.get('/api/v1/admin/audit', { params: { page, size: 20, action }, signal }),
  )
}

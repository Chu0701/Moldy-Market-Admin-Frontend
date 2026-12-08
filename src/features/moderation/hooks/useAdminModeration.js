import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  getAdminAudit,
  getProductReports,
  resolveProductReport,
} from '@/services/moderation/adminModerationService'

export function useProductReports({ adminId, page, size = 20, status, enabled }) {
  return useQuery({
    queryKey: ['admin', 'product-reports', adminId, { page, size, status }],
    queryFn: ({ signal }) => getProductReports({ page, size, status, signal }),
    enabled,
  })
}

export function useResolveProductReport(adminId) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...request }) => resolveProductReport(id, request),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['admin', 'product-reports', adminId] }),
        client.invalidateQueries({ queryKey: ['admin', 'products', adminId] }),
        client.invalidateQueries({ queryKey: ['admin', 'audit', adminId] }),
      ]),
  })
}

export function useAdminAudit({ adminId, page, action, enabled }) {
  return useQuery({
    queryKey: ['admin', 'audit', adminId, { page, action }],
    queryFn: ({ signal }) => getAdminAudit({ page, action, signal }),
    enabled,
    staleTime: 0,
  })
}

import { useQuery } from '@tanstack/react-query'

import { getAdminOrders } from '@/services/orders/adminOrderService'

export function useAdminOrders({ adminId, canView, page, size, status }) {
  return useQuery({
    queryKey: ['admin', 'orders', adminId, 'list', { page, size, status }],
    queryFn: ({ signal }) => getAdminOrders({ page, size, status, signal }),
    enabled: canView,
  })
}

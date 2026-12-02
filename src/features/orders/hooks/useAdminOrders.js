import { useQuery } from '@tanstack/react-query'

import { getAdminOrders } from '@/services/orders/adminOrderService'

export function useAdminOrders({ adminId, canView, page, size, status, keyword, from, to }) {
  return useQuery({
    queryKey: ['admin', 'orders', adminId, 'list', { page, size, status, keyword, from, to }],
    queryFn: ({ signal }) => getAdminOrders({ page, size, status, keyword, from, to, signal }),
    enabled: canView,
  })
}


import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  completeBankTransfer,
  getPendingSettlements,
  getSettlementDetail,
} from '@/services/settlements/adminSettlementService'

export const adminSettlementKeys = {
  all: ['admin', 'settlements'],
  pending: (page = 0, size = 20) => [
    'admin',
    'settlements',
    'pending',
    { page, size },
  ],
  detail: (orderId) => [
    'admin',
    'settlements',
    'detail',
    orderId,
  ],
}

/**
 * Fetch the pending bank settlement queue.
 *
 * @param {{page?: number, size?: number, enabled?: boolean}} options
 */
export function usePendingSettlements({
  page = 0,
  size = 20,
  enabled = true,
} = {}) {
  return useQuery({
    queryKey: adminSettlementKeys.pending(page, size),
    queryFn: ({ signal }) =>
      getPendingSettlements({ page, size, signal }),
    enabled,
  })
}

/**
 * Fetch settlement detail for an order.
 *
 * @param {string | undefined} orderId
 */
export function useSettlementDetail(orderId) {
  return useQuery({
    queryKey: adminSettlementKeys.detail(orderId),
    queryFn: ({ signal }) =>
      getSettlementDetail(orderId, { signal }),
    enabled: Boolean(orderId),
  })
}

/**
 * Complete a bank transfer after the actual transfer is performed.
 *
 * Mutation variables:
 * {
 *   orderId: string,
 *   payload: {
 *     fileIds: string[],
 *     note?: string
 *   }
 * }
 */
export function useCompleteBankTransfer() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ orderId, payload }) =>
      completeBankTransfer(orderId, payload),

    onSuccess: (_data, variables) => {
      // Refresh every pending queue pagination.
      queryClient.invalidateQueries({
        queryKey: adminSettlementKeys.all,
      })

      // Refresh the detail of the completed settlement.
      queryClient.invalidateQueries({
        queryKey: adminSettlementKeys.detail(variables.orderId),
      })
    },
  })
}

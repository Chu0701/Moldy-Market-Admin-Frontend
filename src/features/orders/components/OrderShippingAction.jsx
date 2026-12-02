import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import {
  confirmAdminOrderCodCollected,
  markAdminOrderDelivered,
  startAdminOrderShipping,
} from '@/services/orders/adminOrderService'

const SHIPPING_ACTIONS = {
  CONFIRMED: { label: 'shipping', submit: startAdminOrderShipping },
  SHIPPING: { label: 'delivery', submit: markAdminOrderDelivered },
}

const COD_ACTION = {
  label: 'cod',
  submit: confirmAdminOrderCodCollected,
}

function getAvailableAction(order) {
  if (!order.paymentMethod) return null
  if (
    order.status === 'DELIVERED' &&
    order.paymentMethod === 'COD' &&
    order.paymentStatus === 'PENDING' &&
    order.paidAt == null
  ) {
    return COD_ACTION
  }
  return SHIPPING_ACTIONS[order.status] ?? null
}

function isOrderStateError(error) {
  return ['INVALID_ORDER_STATE', 'ORDER_NOT_DELIVERED'].includes(error?.code)
}

export function OrderShippingAction({ order, adminId, refreshing }) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [selectedAction, setSelectedAction] = useState(null)
  const availableAction = getAvailableAction(order)

  function refreshOrders() {
    const key = ['admin', 'orders', adminId]
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: [...key, 'detail', order.id] }),
      queryClient.invalidateQueries({ queryKey: [...key, 'list'] }),
    ])
  }

  const mutation = useMutation({
    mutationFn: (action) => action.submit(order.id),
    retry: false,
    onSuccess: () => {
      setSelectedAction(null)
      return refreshOrders()
    },
    onError: (error) => {
      if (isOrderStateError(error) || error.status === 404) {
        setSelectedAction(null)
        return refreshOrders()
      }
    },
  })

  const errorMessage = mutation.error
    ? isOrderStateError(mutation.error)
      ? t('adminOrders.shipping.stateChanged')
      : getApiErrorMessage(mutation.error, t, `adminOrders.${mutation.variables.label}.failed`)
    : null

  return (
    <>
      {availableAction && (
        <Button
          type="button"
          disabled={refreshing || mutation.isPending}
          onClick={() => {
            mutation.reset()
            setSelectedAction(availableAction)
          }}
        >
          {t(`adminOrders.${availableAction.label}.start`)}
        </Button>
      )}

      {mutation.isSuccess && (
        <p role="status">{t(`adminOrders.${mutation.variables.label}.success`)}</p>
      )}
      {!selectedAction && errorMessage && <p role="alert">{errorMessage}</p>}

      {selectedAction && (
        <ConfirmDialog
          open
          title={t(`adminOrders.${selectedAction.label}.start`)}
          description={t(`adminOrders.${selectedAction.label}.confirm`, {
            code: order.orderCode,
            amount: formatVnd(order.totalAmount, i18n.language),
          })}
          confirmLabel={t(`adminOrders.${selectedAction.label}.start`)}
          confirmDisabled={refreshing || selectedAction !== availableAction}
          isSubmitting={mutation.isPending}
          errorMessage={errorMessage}
          onConfirm={() => mutation.mutate(selectedAction)}
          onClose={() => setSelectedAction(null)}
        />
      )}
    </>
  )
}

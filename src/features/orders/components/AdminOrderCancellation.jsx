import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { cancelAdminOrder } from '@/services/orders/adminOrderService'

export function AdminOrderCancellation({ order, adminId, refreshing }) {
  const { t, i18n } = useTranslation()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const [reason, setReason] = useState('')
  const paid = Boolean(order.paidAt)
  const pending = order.status === 'PENDING_CONFIRMED'
  const eligible = paid
    ? (pending && order.paymentMethod === 'ONLINE_BANKING') ||
      ['CONFIRMED', 'SHIPPING', 'DELIVERED'].includes(order.status)
    : order.paymentMethod === 'COD' &&
      order.paymentStatus === 'PENDING' &&
      (pending || ['CONFIRMED', 'SHIPPING'].includes(order.status))
  const mutation = useMutation({
    mutationFn: () => cancelAdminOrder(order.id, reason.trim()),
    retry: false,
    onSuccess: () => setOpen(false),
    onSettled: () => client.invalidateQueries({ queryKey: ['admin', 'orders', adminId] }),
  })
  if (!eligible || !order.id || order.refundedAmount != null) return null
  const title = t(paid ? 'reconcile.refundOrder' : 'reconcile.cancelOrder')
  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={refreshing || mutation.isPending}
        onClick={() => {
          setReason('')
          mutation.reset()
          setOpen(true)
        }}
      >
        {title}
      </Button>
      <ConfirmDialog
        open={open}
        title={title}
        confirmLabel={title}
        confirmVariant="destructive"
        description={t(paid ? 'reconcile.paidWarning' : 'reconcile.codWarning', {
          code: order.orderCode,
          amount: formatVnd(order.totalAmount, i18n.language),
        })}
        isSubmitting={mutation.isPending}
        confirmDisabled={refreshing || !reason.trim() || mutation.isError}
        onConfirm={() => mutation.mutate()}
        onClose={close}
        errorMessage={mutation.error ? getApiErrorMessage(mutation.error, t) : null}
      >
        {pending && paid && <p className="mb-3 font-medium">{t('reconcile.lockedOnly')}</p>}
        <label>
          {t('reconcile.reason')}
          <textarea
            className="mt-2 w-full rounded-md border p-2"
            rows={3}
            maxLength={500}
            value={reason}
            disabled={mutation.isPending}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
      </ConfirmDialog>
    </>
  )
}

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { adminSettlementKeys } from '@/features/settlement/hooks/useAdminSettlements'
import { formatVnd } from '@/lib/formatters'
import { settleInvalidAccount } from '@/services/settlements/adminSettlementService'

export function InvalidAccountDialog({ settlement, onClose }) {
  const { t, i18n } = useTranslation()
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: (body) => settleInvalidAccount(settlement.orderId, body),
    retry: false,
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: adminSettlementKeys.all }),
        client.invalidateQueries({ queryKey: ['admin', 'analytics'] }),
      ]),
  })
  const close = useCallback(() => onClose(), [onClose])
  const ready = confirmed && reason.trim().length >= 5 && mutation.isIdle

  return (
    <ConfirmDialog
      open
      title={t('invalidAccount.action')}
      description={t('invalidAccount.warning', {
        code: settlement.orderCode,
        holder: settlement.accountHolderName,
        amount: formatVnd(settlement.sellerPayoutAmount, i18n.language),
      })}
      confirmLabel={t('invalidAccount.confirm')}
      confirmVariant="destructive"
      confirmDisabled={!ready}
      isSubmitting={mutation.isPending}
      errorMessage={mutation.isError ? t('invalidAccount.error') : null}
      onClose={close}
      onConfirm={() => {
        if (ready) mutation.mutate({ reason, confirmedNotTransferred: confirmed })
      }}
    >
      <fieldset className="space-y-4 text-sm" disabled={!mutation.isIdle}>
        <label className="block">
          {t('invalidAccount.reason')}
          <textarea
            className="kn-input mt-2 w-full"
            rows={3}
            required
            maxLength={255}
            value={reason}
            onChange={(event) => {
              setReason(event.target.value)
              setConfirmed(false)
            }}
          />
        </label>
        <label className="flex items-start gap-2">
          <input
            className="mt-1 size-4 shrink-0"
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          {t('invalidAccount.attestation')}
        </label>
      </fieldset>
    </ConfirmDialog>
  )
}

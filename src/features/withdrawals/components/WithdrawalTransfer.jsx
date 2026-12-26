import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { claimWithdrawal, getWithdrawalDetail } from '@/services/withdrawals/adminWithdrawalService'

export function WithdrawalTransfer({ item, onSelectAction }) {
  const [open, setOpen] = useState(false)
  const { t } = useTranslation()
  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        {t('transferClaim.open')}
      </Button>
    )
  }
  return (
    <TransferDetails id={item.id} onClose={() => setOpen(false)} onSelectAction={onSelectAction} />
  )
}

function TransferDetails({ id, onClose, onSelectAction }) {
  const { t } = useTranslation()
  const query = useQuery({
    queryKey: ['admin', 'withdrawals', 'transfer', id],
    queryFn: ({ signal }) => getWithdrawalDetail(id, { signal }),
    gcTime: 0,
    staleTime: 0,
    retry: false,
  })
  const claim = useMutation({
    mutationFn: () => claimWithdrawal(id),
    retry: false,
    onSettled: () => query.refetch(),
  })
  const detail = query.data
  const withdrawal = detail?.withdrawal
  const pending = !query.isError && withdrawal?.id === id && withdrawal.status === 'PROCESSING'
  const mine = pending && detail.claimedByMe && detail.bankAccountNumber
  return (
    <section className="max-w-xs space-y-2 whitespace-normal text-left text-sm">
      <p>
        {t('transferClaim.ref')} · WD-{id}
      </p>
      {query.isPending ? null : !pending || (claim.isError && !detail.claimed) ? (
        <p role="alert">{t('transferClaim.failed')}</p>
      ) : mine ? (
        <>
          <strong className="break-all">{detail.bankAccountNumber}</strong>
          <p>{t('transferClaim.warning')}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onSelectAction({ action: 'complete', withdrawal })}>
              {t('withdrawals.actions.complete')}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => onSelectAction({ action: 'fail', withdrawal })}
            >
              {t('withdrawals.actions.fail')}
            </Button>
          </div>
        </>
      ) : detail.claimed ? (
        <p role="alert">{t('transferClaim.busy')}</p>
      ) : (
        <Button
          size="sm"
          disabled={claim.isPending || query.isFetching}
          onClick={() => claim.mutate()}
        >
          {t('transferClaim.claim')}
        </Button>
      )}
      <Button size="sm" variant="outline" disabled={claim.isPending} onClick={onClose}>
        {t('transferClaim.close')}
      </Button>
    </section>
  )
}

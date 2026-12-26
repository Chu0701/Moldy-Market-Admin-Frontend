import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext } from 'react-router'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
import { Button } from '@/components/ui/button'
import { formatDateTime, formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getPendingPayments, refundPayment } from '@/services/orders/adminOrderService'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const refundable = (tx) =>
  tx.transferType === 'IN' &&
  Number(tx.transferAmount) > 0 &&
  ['LATE', 'DUPLICATE', 'AMOUNT_MISMATCH', 'UNMATCHED'].includes(tx.matchStatus)

function RefundDialog({ transaction: tx, blocked, onClose, onDone }) {
  const { t, i18n } = useTranslation()
  const [recipient, setRecipient] = useState('')
  const [note, setNote] = useState('')
  const [verified, setVerified] = useState(false)
  const buyerId = tx.payerId || recipient.trim()
  const mutation = useMutation({
    mutationFn: () => refundPayment(tx.id, { buyerId, note: note.trim() }),
    onSuccess: onDone,
    retry: false,
  })
  return (
    <ConfirmDialog
      open
      title={t('reconcile.refundTransfer')}
      description={t('reconcile.transferWarning', {
        code: tx.externalId || tx.id,
        amount: formatVnd(tx.transferAmount, i18n.language),
      })}
      confirmLabel={t('reconcile.confirm')}
      confirmVariant="destructive"
      confirmDisabled={
        blocked || !verified || !UUID.test(buyerId) || !note.trim() || mutation.isError
      }
      isSubmitting={mutation.isPending}
      onClose={onClose}
      onConfirm={() => mutation.mutate()}
      errorMessage={mutation.error ? getApiErrorMessage(mutation.error, t) : null}
    >
      <fieldset disabled={mutation.isPending} className="grid gap-3 text-sm">
        {tx.payerId ? (
          <p className="break-all">
            {t('reconcile.recipient')} · {tx.payerId}
          </p>
        ) : (
          <label>
            {t('reconcile.recipient')}
            <input
              className="mt-1 w-full rounded-md border p-2"
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value)
                setVerified(false)
              }}
              autoComplete="off"
            />
          </label>
        )}
        <label>
          {t('reconcile.reason')}
          <textarea
            className="mt-1 w-full rounded-md border p-2"
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked={verified}
            disabled={!UUID.test(buyerId)}
            onChange={(e) => setVerified(e.target.checked)}
          />
          {t('reconcile.verified')}
        </label>
      </fieldset>
    </ConfirmDialog>
  )
}

export default function ReconciliationPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const client = useQueryClient()
  const allowed =
    profile?.roles?.includes('ADMIN') && profile.permissions?.includes('ADMIN_PORTAL_ACCESS')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [success, setSuccess] = useState(null)
  const key = ['admin', 'reconciliation', profile?.id]
  const query = useQuery({
    queryKey: [...key, page],
    queryFn: ({ signal }) => getPendingPayments({ page, signal }),
    enabled: Boolean(allowed),
  })
  if (!allowed || query.error?.status === 403) return <ForbiddenState />
  if (query.isPending) return <RouteLoading />
  if (query.isError)
    return (
      <ErrorState
        title={t('reconcile.loadError')}
        description={getApiErrorMessage(query.error, t)}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
      />
    )
  const rows = query.data?.content ?? []
  const current = rows.find((tx) => tx.id === selected?.id)
  const stale =
    !current ||
    !refundable(current) ||
    current.payerId !== selected?.payerId ||
    current.transferAmount !== selected?.transferAmount ||
    current.matchStatus !== selected?.matchStatus

  return (
    <section className="admin-page" aria-labelledby="reconciliation-title">
      <PageHeader
        headingId="reconciliation-title"
        title={t('reconcile.title')}
        description={t('reconcile.subtitle')}
        actions={
          <Button asChild variant="outline">
            <Link to="/orders">{t('adminOrders.detail.back')}</Link>
          </Button>
        }
      />
      {success && <p role="status">{t('reconcile.done', { code: success })}</p>}
      {!rows.length ? (
        <p className="admin-card">{t('reconcile.empty')}</p>
      ) : (
        <div className="kn-table-card">
          <div className="kn-table-scroll">
            <table className="kn-table" aria-labelledby="reconciliation-title">
              <thead>
                <tr>
                  {['reference', 'received', 'amount', 'status', 'action'].map((field) => (
                    <th scope="col" key={field}>
                      {t('reconcile.' + field)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((tx) => (
                  <tr key={tx.id}>
                    <td>
                      <div>{tx.externalId || tx.id}</div>
                      <small>{tx.paymentCode || tx.referenceCode}</small>
                    </td>
                    <td>{formatDateTime(tx.receivedAt, i18n.language)}</td>
                    <td>{formatVnd(tx.transferAmount, i18n.language)}</td>
                    <td>{t('reconcile.' + tx.matchStatus, { defaultValue: tx.matchStatus })}</td>
                    <td>
                      {refundable(tx) && (
                        <Button
                          disabled={query.isFetching || success === (tx.externalId || tx.id)}
                          size="sm"
                          onClick={() => setSelected(tx)}
                        >
                          {t('reconcile.refundTransfer')}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="flex items-center justify-end gap-3">
        <Button
          variant="outline"
          disabled={query.isFetching || page <= 1}
          onClick={() => setPage(page - 1)}
        >
          {t('reconcile.previous')}
        </Button>
        <span>{page}</span>
        <Button
          variant="outline"
          disabled={query.isFetching || !query.data?.hasNext}
          onClick={() => setPage(page + 1)}
        >
          {t('reconcile.next')}
        </Button>
      </div>
      {selected && (
        <RefundDialog
          transaction={selected}
          blocked={stale || query.isFetching}
          onClose={() => {
            setSelected(null)
            void query.refetch()
          }}
          onDone={() => {
            setSuccess(selected.externalId || selected.id)
            setSelected(null)
            if (rows.length === 1 && page > 1) setPage(page - 1)
            return client.invalidateQueries({ queryKey: key })
          }}
        />
      )}
    </section>
  )
}

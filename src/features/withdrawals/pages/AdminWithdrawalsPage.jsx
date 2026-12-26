import { useMemo, useState } from 'react'
import { CheckCircle2, Download, RefreshCw, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { WithdrawalActionDialog } from '@/features/withdrawals/components/WithdrawalActionDialog'
import { WithdrawalTable } from '@/features/withdrawals/components/WithdrawalTable'
import {
  useAdminWithdrawals,
  useWithdrawalAction,
} from '@/features/withdrawals/hooks/useAdminWithdrawals'
import { downloadCsv, formatCsvDateTime, toCsvNumber } from '@/lib/csvExport'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

const FILTER_TABS = [
  { key: 'ALL', match: () => true },
  { key: 'REQUESTED', match: (w) => w.status === 'REQUESTED' },
  { key: 'PROCESSING', match: (w) => w.status === 'PROCESSING' },
  { key: 'COMPLETED', match: (w) => w.status === 'COMPLETED' },
  {
    key: 'CLOSED',
    match: (w) => w.status === 'REJECTED' || w.status === 'FAILED' || w.status === 'CANCELLED',
  },
]
const VALID_TAB_KEYS = new Set(FILTER_TABS.map((tab) => tab.key))

export function AdminWithdrawalsPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [pendingAction, setPendingAction] = useState(null)
  const [successMessage, setSuccessMessage] = useState('')
  const requestedStatus = searchParams.get('status')
  const activeTab = VALID_TAB_KEYS.has(requestedStatus) ? requestedStatus : 'ALL'

  function handleSelectTab(tabKey) {
    const next = new URLSearchParams(searchParams)
    if (tabKey === 'ALL') next.delete('status')
    else next.set('status', tabKey)
    setSearchParams(next)
  }

  const {
    data: withdrawals = [],
    isPending,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminWithdrawals()
  const actionMutation = useWithdrawalAction()

  const tabCounts = useMemo(() => {
    const counts = {}
    for (const tab of FILTER_TABS) {
      counts[tab.key] = withdrawals.filter(tab.match).length
    }
    return counts
  }, [withdrawals])

  const filteredWithdrawals = useMemo(() => {
    const currentTab = FILTER_TABS.find((tab) => tab.key === activeTab) ?? FILTER_TABS[0]
    const keyword = search.trim().toLowerCase()

    return withdrawals.filter(currentTab.match).filter((item) => {
      if (!keyword) return true
      return (
        String(item.id).includes(keyword) ||
        (item.bankName ?? '').toLowerCase().includes(keyword) ||
        (item.bankAccountHolder ?? '').toLowerCase().includes(keyword) ||
        (item.maskedBankAccountNumber ?? '').toLowerCase().includes(keyword)
      )
    })
  }, [withdrawals, activeTab, search])

  function handleSelectAction(payload) {
    actionMutation.reset()
    setSuccessMessage('')
    setPendingAction(payload)
  }

  async function handleConfirmAction(payload) {
    if (!pendingAction) return

    const actionParams = {
      action: pendingAction.action,
      withdrawalId: pendingAction.withdrawal.id,
    }

    if (pendingAction.action === 'complete') {
      actionParams.fileIds = payload?.fileIds ?? []
      actionParams.note = payload?.note ?? ''
    }

    if (pendingAction.action === 'reject' || pendingAction.action === 'fail') {
      actionParams.reason = payload ?? ''
    }

    await actionMutation.mutateAsync(actionParams)

    setSuccessMessage(
      t(`withdrawals.success.${pendingAction.action}`, {
        id: pendingAction.withdrawal.id,
      }),
    )

    setPendingAction(null)
  }

  function handleExportCsv() {
    if (filteredWithdrawals.length === 0) return
    downloadCsv({
      filenamePrefix: 'withdrawals',
      columns: [
        { header: t('withdrawals.csv.id'), value: (row) => row.id },
        { header: t('withdrawals.csv.walletId'), value: (row) => row.walletId },
        { header: t('withdrawals.csv.bankName'), value: (row) => row.bankName },
        { header: t('withdrawals.csv.bankAccountHolder'), value: (row) => row.bankAccountHolder },
        {
          header: t('withdrawals.csv.maskedBankAccountNumber'),
          value: (row) => row.maskedBankAccountNumber,
        },
        { header: t('withdrawals.csv.amount'), value: (row) => toCsvNumber(row.amount) },
        { header: t('withdrawals.csv.status'), value: (row) => row.status },
        { header: t('withdrawals.csv.rejectionReason'), value: (row) => row.rejectionReason },
        {
          header: t('withdrawals.csv.requestedAt'),
          value: (row) => formatCsvDateTime(row.requestedAt),
        },
        {
          header: t('withdrawals.csv.processedAt'),
          value: (row) => formatCsvDateTime(row.processedAt),
        },
      ],
      rows: filteredWithdrawals,
    })
  }

  if (error?.status === 403) {
    return <ForbiddenState />
  }

  return (
    <section className="admin-page" aria-labelledby="admin-withdrawals-heading">
      <PageHeader
        headingId="admin-withdrawals-heading"
        title={t('withdrawals.title')}
        description={t('withdrawals.subtitle')}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={isPending || filteredWithdrawals.length === 0}
            >
              <Download aria-hidden="true" className="size-3.5" />
              {t('actions.exportCsv')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn('size-3.5', isFetching && 'animate-spin')}
              />
              {t('actions.refresh')}
            </Button>
          </>
        }
      />

      {successMessage && (
        <div role="status" className="admin-alert admin-alert-success">
          <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="admin-toolbar">
        <div className="admin-tabs" role="tablist" aria-label={t('withdrawals.tabsLabel')}>
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => handleSelectTab(tab.key)}
              className="admin-tab"
            >
              <span>{t(`withdrawals.tabs.${tab.key}`)}</span>
              <span className="admin-tab-count">{tabCounts[tab.key] ?? 0}</span>
            </button>
          ))}
        </div>

        <div className="admin-search-wrap">
          <Search aria-hidden="true" className="admin-search-icon" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={t('withdrawals.searchPlaceholder')}
            placeholder={t('withdrawals.searchPlaceholder')}
            className="kn-input admin-search-input"
          />
        </div>
      </div>

      {isPending ? (
        <TableSkeleton rows={5} columns={6} />
      ) : isError ? (
        <ErrorState
          title={t('withdrawals.loadError')}
          description={getApiErrorMessage(error, t)}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      ) : filteredWithdrawals.length === 0 ? (
        <EmptyState
          title={t('withdrawals.emptyTitle')}
          description={t('withdrawals.emptyDescription')}
        />
      ) : (
        <WithdrawalTable withdrawals={filteredWithdrawals} onSelectAction={handleSelectAction} />
      )}

      <WithdrawalActionDialog
        key={pendingAction ? `${pendingAction.withdrawal.id}-${pendingAction.action}` : 'closed'}
        pendingAction={pendingAction}
        isSubmitting={actionMutation.isPending}
        submitError={actionMutation.error}
        onConfirm={handleConfirmAction}
        onClose={() => {
          actionMutation.reset()
          setPendingAction(null)
        }}
      />
    </section>
  )
}

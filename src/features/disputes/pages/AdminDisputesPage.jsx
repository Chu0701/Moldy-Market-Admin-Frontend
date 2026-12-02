import { useMemo, useState } from 'react'
import { Download, RefreshCw, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { DisputeTable } from '@/features/disputes/components/DisputeTable'
import { useAdminDisputes } from '@/features/disputes/hooks/useAdminDisputes'
import { downloadCsv, formatCsvDateTime, toCsvNumber } from '@/lib/csvExport'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { isDisputeReviewable } from '@/services/disputes/adminDisputeService'

const FILTER_TABS = [
  { key: 'ALL', match: () => true },
  { key: 'PENDING', match: (d) => isDisputeReviewable(d.status) },
  { key: 'APPROVED', match: (d) => d.status === 'APPROVED' },
  { key: 'REJECTED', match: (d) => d.status === 'REJECTED' },
  { key: 'CANCELLED', match: (d) => d.status === 'CANCELLED' },
]
const VALID_TAB_KEYS = new Set(FILTER_TABS.map((tab) => tab.key))

export function AdminDisputesPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const requestedStatus = searchParams.get('status')
  const activeTab = VALID_TAB_KEYS.has(requestedStatus) ? requestedStatus : 'ALL'

  function handleSelectTab(tabKey) {
    const next = new URLSearchParams(searchParams)
    if (tabKey === 'ALL') next.delete('status')
    else next.set('status', tabKey)
    setSearchParams(next)
  }

  const { data: disputes = [], isPending, isFetching, isError, error, refetch } = useAdminDisputes()

  const tabCounts = useMemo(() => {
    const counts = {}
    for (const tab of FILTER_TABS) {
      counts[tab.key] = disputes.filter(tab.match).length
    }
    return counts
  }, [disputes])

  const filteredDisputes = useMemo(() => {
    const currentTab = FILTER_TABS.find((tab) => tab.key === activeTab) ?? FILTER_TABS[0]
    const keyword = search.trim().toLowerCase()

    return disputes
      .filter(currentTab.match)
      .filter((dispute) => {
        if (!keyword) return true
        const orderCode = (dispute.orderCode ?? '').toLowerCase()
        const title = (dispute.firstItemTitle ?? '').toLowerCase()
        const reason = (dispute.reason ?? '').toLowerCase()
        return orderCode.includes(keyword) || title.includes(keyword) || reason.includes(keyword)
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [disputes, activeTab, search])

  function handleExportCsv() {
    if (filteredDisputes.length === 0) return
    downloadCsv({
      filenamePrefix: 'disputes',
      columns: [
        { header: t('disputes.csv.id'), value: (row) => row.id },
        { header: t('disputes.csv.orderId'), value: (row) => row.orderId },
        { header: t('disputes.csv.orderCode'), value: (row) => row.orderCode },
        { header: t('disputes.csv.firstItemTitle'), value: (row) => row.firstItemTitle },
        { header: t('disputes.csv.reason'), value: (row) => row.reason },
        { header: t('disputes.csv.totalAmount'), value: (row) => toCsvNumber(row.totalAmount) },
        { header: t('disputes.csv.status'), value: (row) => row.status },
        { header: t('disputes.csv.decisionNote'), value: (row) => row.decisionNote },
        {
          header: t('disputes.csv.createdAt'),
          value: (row) => formatCsvDateTime(row.createdAt),
        },
      ],
      rows: filteredDisputes,
    })
  }

  if (error?.status === 403) {
    return <ForbiddenState />
  }

  return (
    <section className="admin-page" aria-labelledby="admin-disputes-heading">
      <PageHeader
        headingId="admin-disputes-heading"
        title={t('disputes.title')}
        description={t('disputes.subtitle')}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={isPending || filteredDisputes.length === 0}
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

      <div className="admin-toolbar">
        <div className="admin-tabs" role="tablist" aria-label={t('disputes.tabsLabel')}>
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onClick={() => handleSelectTab(tab.key)}
              className="admin-tab"
            >
              <span>{t(`disputes.tabs.${tab.key}`)}</span>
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
            aria-label={t('disputes.searchPlaceholder')}
            placeholder={t('disputes.searchPlaceholder')}
            className="kn-input admin-search-input"
          />
        </div>
      </div>

      {isPending ? (
        <TableSkeleton rows={5} columns={6} />
      ) : isError ? (
        <ErrorState
          title={t('disputes.loadError')}
          description={getApiErrorMessage(error, t)}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      ) : filteredDisputes.length === 0 ? (
        <EmptyState title={t('disputes.emptyTitle')} description={t('disputes.emptyDescription')} />
      ) : (
        <DisputeTable disputes={filteredDisputes} />
      )}
    </section>
  )
}

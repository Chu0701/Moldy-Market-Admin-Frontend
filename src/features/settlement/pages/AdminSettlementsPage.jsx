
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { SettlementTable } from '@/features/settlement/components/SettlementTable'
import { usePendingSettlements } from '@/features/settlement/hooks/useAdminSettlements'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

const PAGE_SIZE = 20

export function AdminSettlementsPage() {
  const { t } = useTranslation()
  const [page, setPage] = useState(0)

  const {
    data,
    isPending,
    isFetching,
    isError,
    error,
    refetch,
  } = usePendingSettlements({
    page,
    size: PAGE_SIZE,
  })

  const settlements = data?.content ?? []
  const hasNext = data?.hasNext ?? false

  function handleSelectPage(nextPage) {
    if (nextPage < 0) return
    setPage(nextPage)
  }

  if (error?.status === 403) {
    return <ForbiddenState />
  }

  return (
    <section className="admin-page" aria-labelledby="admin-settlements-heading">
      <PageHeader
        headingId="admin-settlements-heading"
        title={t('settlements.title')}
        description={t('settlements.subtitle')}
        actions={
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
        }
      />

      {isPending ? (
        <TableSkeleton rows={5} columns={7} />
      ) : isError ? (
        <ErrorState
          title={t('settlements.loadError')}
          description={getApiErrorMessage(error, t)}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      ) : settlements.length === 0 ? (
        <EmptyState
          title={t('settlements.emptyTitle')}
          description={t('settlements.emptyDescription')}
        />
      ) : (
        <SettlementTable
          settlements={settlements}
          page={page}
          hasNext={hasNext}
          isFetching={isFetching}
          onSelectPage={handleSelectPage}
        />
      )}
    </section>
  )
}

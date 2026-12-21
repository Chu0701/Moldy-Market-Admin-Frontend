import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext, useSearchParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { AppraiserActions } from '@/features/appraisers/components/AppraiserActions'
import { formatDateTime } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminAppraisers } from '@/services/appraisers/adminAppraiserService'

const PAGE_SIZE = 20
const MAX_PAGE = Math.floor(2_147_483_647 / PAGE_SIZE)
const STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'INACTIVE', 'REJECTED']
const COLUMNS = ['fullName', 'email', 'statusLabel', 'completedAppraisals', 'createdAt', 'actions']

export default function AppraisersPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const canView = profile?.permissions?.includes('APPRAISER_APPROVE') === true

  const requestedStatus = searchParams.get('status')
  const status = STATUSES.includes(requestedStatus) ? requestedStatus : ''
  const requestedPage = Number(searchParams.get('page'))
  const page =
    Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= MAX_PAGE
      ? requestedPage
      : 1

  const appraisers = useQuery({
    queryKey: ['admin', 'appraisers', profile?.id, 'list', { page, status }],
    queryFn: ({ signal }) => getAdminAppraisers({ page, size: PAGE_SIZE, status, signal }),
    enabled: canView,
  })

  function navigate(nextPage, nextStatus) {
    const params = new URLSearchParams()
    if (nextPage > 1) params.set('page', String(nextPage))
    if (nextStatus) params.set('status', nextStatus)
    setSearchParams(params)
  }

  if (!canView || appraisers.error?.status === 403) return <ForbiddenState />

  const rows = Array.isArray(appraisers.data?.content)
    ? appraisers.data.content.filter(
        (appraiser) => appraiser && typeof appraiser === 'object' && !Array.isArray(appraiser),
      )
    : []
  const currentPage = (appraisers.data?.number ?? page - 1) + 1
  const hasNext = currentPage < (appraisers.data?.totalPages ?? 0)

  return (
    <section className="admin-page" aria-labelledby="appraisers-heading">
      <PageHeader
        headingId="appraisers-heading"
        title={t('adminAppraisers.title')}
        description={t('adminAppraisers.subtitle')}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void appraisers.refetch()}
            disabled={appraisers.isFetching}
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-3.5', appraisers.isFetching && 'animate-spin')}
            />
            {t('actions.refresh')}
          </Button>
        }
      />

      <div className="admin-toolbar">
        <div className="admin-filter-group">
          <select
            aria-label={t('adminAppraisers.statusFilter')}
            value={status}
            className="kn-input admin-select"
            onChange={(event) => navigate(1, event.target.value)}
          >
            <option value="">{t('adminAppraisers.allStatuses')}</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`adminAppraisers.status.${value}`)}
              </option>
            ))}
          </select>

          {status && (
            <Button type="button" variant="outline" size="sm" onClick={() => navigate(1, '')}>
              <X aria-hidden="true" className="size-3.5" />
              {t('actions.clearFilters')}
            </Button>
          )}
        </div>
      </div>

      {appraisers.isPending && <TableSkeleton columns={6} />}
      {appraisers.isError && (
        <ErrorState
          title={t('adminAppraisers.loadError')}
          description={getApiErrorMessage(appraisers.error, t)}
          onRetry={() => void appraisers.refetch()}
          isRetrying={appraisers.isFetching}
        />
      )}

      {appraisers.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t('adminAppraisers.emptyTitle')}
          description={t('adminAppraisers.emptyDescription')}
        />
      )}

      {appraisers.isSuccess && rows.length > 0 && (
        <div className="kn-table-card">
          <div className="kn-table-scroll">
            <table className="kn-table" aria-labelledby="appraisers-heading">
              <thead>
                <tr>
                  {COLUMNS.map((key) => (
                    <th
                      key={key}
                      scope="col"
                      className={key === 'completedAppraisals' ? 'kn-table-num' : undefined}
                    >
                      {t(`adminAppraisers.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((appraiser) => (
                  <tr key={appraiser.id}>
                    <td>
                      {appraiser.id ? (
                        <Link
                          to={{
                            pathname: `/appraisers/${appraiser.id}`,
                            search: searchParams.toString(),
                            state: { appraiser },
                          }}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {appraiser.fullName ||
                            appraiser.email ||
                            t('adminAppraisers.detail.unavailable')}
                        </Link>
                      ) : (
                        appraiser.fullName ||
                        appraiser.email ||
                        t('adminAppraisers.detail.unavailable')
                      )}
                    </td>
                    <td className="text-muted-foreground">
                      {appraiser.email || t('adminAppraisers.detail.unavailable')}
                    </td>
                    <td>
                      <StatusBadge type="appraiser" value={appraiser.status} />
                    </td>
                    <td className="kn-table-num font-medium">
                      {appraiser.totalCompletedAppraisals ??
                        t('adminAppraisers.detail.unavailable')}
                    </td>
                    <td className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {formatDateTime(appraiser.createdAt, i18n.language)}
                    </td>
                    <td>
                      {appraiser.id && appraiser.status === 'PENDING' && (
                        <AppraiserActions
                          key={`${profile.id}:${appraiser.id}`}
                          appraiser={appraiser}
                          adminId={profile.id}
                          refreshing={appraisers.isFetching}
                          allowedActions={['approve']}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {appraisers.isSuccess && (currentPage > 1 || hasNext) && (
        <nav className="admin-pagination" aria-label={t('adminAppraisers.pagination')}>
          <span aria-live="polite" className="tabular-nums">
            {t('adminAppraisers.page', { page: currentPage })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || appraisers.isFetching}
              onClick={() => navigate(currentPage - 1, status)}
            >
              <ChevronLeft aria-hidden="true" className="size-3.5" />
              {t('adminAppraisers.previous')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasNext || currentPage >= MAX_PAGE || appraisers.isFetching}
              onClick={() => navigate(currentPage + 1, status)}
            >
              {t('adminAppraisers.next')}
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </nav>
      )}
    </section>
  )
}

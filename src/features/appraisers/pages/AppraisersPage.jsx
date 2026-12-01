import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext, useSearchParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { formatDateTime } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminAppraisers } from '@/services/appraisers/adminAppraiserService'

const PAGE_SIZE = 20
const MAX_PAGE = Math.floor(2_147_483_647 / PAGE_SIZE)
const STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED', 'INACTIVE', 'REJECTED']
const COLUMNS = ['fullName', 'email', 'statusLabel', 'completedAppraisals', 'createdAt']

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

  const rows = appraisers.data?.content ?? []
  const currentPage = (appraisers.data?.number ?? page - 1) + 1
  const hasNext = currentPage < (appraisers.data?.totalPages ?? 0)

  return (
    <section className="admin-page" aria-labelledby="appraisers-heading">
      <PageHeader headingId="appraisers-heading" title={t('adminAppraisers.title')} />

      <label className="flex flex-wrap items-center gap-2 text-sm">
        {t('adminAppraisers.statusFilter')}
        <select
          value={status}
          className="rounded-md border border-border bg-background px-3 py-2"
          onChange={(event) => navigate(1, event.target.value)}
        >
          <option value="">{t('adminAppraisers.allStatuses')}</option>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`adminAppraisers.status.${value}`)}
            </option>
          ))}
        </select>
      </label>

      {appraisers.isPending && <TableSkeleton columns={5} />}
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
                    <th key={key} scope="col">
                      {t(`adminAppraisers.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((appraiser) => (
                  <tr key={appraiser.id}>
                    <td>
                      <Link
                        to={{
                          pathname: `/appraisers/${appraiser.id}`,
                          search: searchParams.toString(),
                        }}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {appraiser.fullName || appraiser.email || appraiser.id}
                      </Link>
                    </td>
                    <td>{appraiser.email}</td>
                    <td>
                      {t(`adminAppraisers.status.${appraiser.status}`, {
                        defaultValue: appraiser.status,
                      })}
                    </td>
                    <td>{appraiser.totalCompletedAppraisals}</td>
                    <td>{formatDateTime(appraiser.createdAt, i18n.language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {appraisers.isSuccess && (currentPage > 1 || hasNext) && (
        <nav
          className="flex flex-wrap items-center gap-3"
          aria-label={t('adminAppraisers.pagination')}
        >
          <Button
            type="button"
            variant="outline"
            disabled={currentPage <= 1 || appraisers.isFetching}
            onClick={() => navigate(currentPage - 1, status)}
          >
            {t('adminAppraisers.previous')}
          </Button>
          <span aria-live="polite">{t('adminAppraisers.page', { page: currentPage })}</span>
          <Button
            type="button"
            variant="outline"
            disabled={!hasNext || currentPage >= MAX_PAGE || appraisers.isFetching}
            onClick={() => navigate(currentPage + 1, status)}
          >
            {t('adminAppraisers.next')}
          </Button>
        </nav>
      )}
    </section>
  )
}

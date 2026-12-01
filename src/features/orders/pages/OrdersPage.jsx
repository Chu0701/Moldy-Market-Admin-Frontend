import { useTranslation } from 'react-i18next'
import { Link, useOutletContext, useSearchParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { useAdminOrders } from '@/features/orders/hooks/useAdminOrders'
import { formatDateTime, formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

const PAGE_SIZE = 20
const MAX_PAGE = Math.floor(2_147_483_647 / PAGE_SIZE)
const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PENDING_CONFIRMED',
  'CONFIRMED',
  'SHIPPING',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
  'DISPUTED',
  'REFUNDED',
]

export default function OrdersPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const canView = profile?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true

  const requestedStatus = searchParams.get('status')
  const status = ORDER_STATUSES.includes(requestedStatus) ? requestedStatus : ''
  const requestedPage = Number(searchParams.get('page'))
  const page =
    Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= MAX_PAGE
      ? requestedPage
      : 1

  const orders = useAdminOrders({
    adminId: profile?.id,
    canView,
    page,
    size: PAGE_SIZE,
    status,
  })

  function updateFilters(nextPage, nextStatus) {
    const params = new URLSearchParams()
    if (nextPage > 1) params.set('page', String(nextPage))
    if (nextStatus) params.set('status', nextStatus)
    setSearchParams(params)
  }

  if (!canView || orders.error?.status === 403) return <ForbiddenState />

  const hasNext = orders.data?.hasNext === true
  const rows = orders.data?.content ?? []

  return (
    <section className="admin-page" aria-labelledby="admin-orders-heading">
      <PageHeader headingId="admin-orders-heading" title={t('adminOrders.title')} />

      <label className="flex flex-wrap items-center gap-2 text-sm">
        {t('adminOrders.statusFilter')}
        <select
          value={status}
          onChange={(event) => updateFilters(1, event.target.value)}
          className="rounded-md border border-border bg-background px-3 py-2"
        >
          <option value="">{t('adminOrders.allStatuses')}</option>
          {ORDER_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`adminOrders.status.${value}`)}
            </option>
          ))}
        </select>
      </label>

      {orders.isPending && <TableSkeleton columns={4} />}
      {orders.isError && (
        <ErrorState
          title={t('adminOrders.loadError')}
          description={getApiErrorMessage(orders.error, t)}
          onRetry={() => void orders.refetch()}
          isRetrying={orders.isFetching}
        />
      )}

      {orders.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t('adminOrders.emptyTitle')}
          description={t('adminOrders.emptyDescription')}
        />
      )}

      {orders.isSuccess && rows.length > 0 && (
        <div className="kn-table-card">
          <div className="kn-table-scroll">
            <table className="kn-table" aria-labelledby="admin-orders-heading">
              <thead>
                <tr>
                  <th scope="col">{t('adminOrders.orderCode')}</th>
                  <th scope="col">{t('adminOrders.statusLabel')}</th>
                  <th scope="col" className="kn-table-num">
                    {t('adminOrders.totalAmount')}
                  </th>
                  <th scope="col">{t('adminOrders.createdAt')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link
                        to={{
                          pathname: `/orders/${order.id}`,
                          search: searchParams.toString(),
                        }}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {order.orderCode}
                      </Link>
                    </td>
                    <td>
                      {t(`adminOrders.status.${order.status}`, { defaultValue: order.status })}
                    </td>
                    <td className="kn-table-num">{formatVnd(order.totalAmount, i18n.language)}</td>
                    <td>{formatDateTime(order.createdAt, i18n.language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(page > 1 || hasNext) && (
        <nav className="flex flex-wrap items-center gap-3" aria-label={t('adminOrders.pagination')}>
          <Button
            type="button"
            variant="outline"
            disabled={page === 1 || orders.isFetching}
            onClick={() => updateFilters(page - 1, status)}
          >
            {t('adminOrders.previous')}
          </Button>
          <span aria-live="polite">{t('adminOrders.page', { page })}</span>
          <Button
            type="button"
            variant="outline"
            disabled={!hasNext || page >= MAX_PAGE || orders.isFetching}
            onClick={() => updateFilters(page + 1, status)}
          >
            {t('adminOrders.next')}
          </Button>
        </nav>
      )}
    </section>
  )
}

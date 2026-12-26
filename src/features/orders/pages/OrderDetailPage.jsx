import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useOutletContext, useParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
import { Button } from '@/components/ui/button'
import { AdminOrderCancellation } from '@/features/orders/components/AdminOrderCancellation'
import { OrderShippingAction } from '@/features/orders/components/OrderShippingAction'
import { formatDateTime, formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminOrderDetail } from '@/services/orders/adminOrderService'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const MILESTONES = [
  'createdAt',
  'confirmedAt',
  'shippedAt',
  'deliveredAt',
  'paidAt',
  'completedAt',
  'cancelledAt',
]

export default function OrderDetailPage() {
  const { t, i18n } = useTranslation()
  const { orderId = '' } = useParams()
  const { search } = useLocation()
  const profile = useOutletContext()
  const allowed = profile?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true
  const validId = UUID.test(orderId)

  const detail = useQuery({
    queryKey: ['admin', 'orders', profile?.id, 'detail', orderId],
    queryFn: ({ signal }) => getAdminOrderDetail(orderId, { signal }),
    enabled: allowed && validId,
  })

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2 justify-self-start">
      <Link to={{ pathname: '/orders', search }}>
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('adminOrders.detail.back')}
      </Link>
    </Button>
  )

  if (!allowed || detail.error?.status === 403) return <ForbiddenState />
  if (!validId || detail.error?.status === 404) {
    return (
      <EmptyState
        title={t('adminOrders.detail.notFound')}
        description={t('adminOrders.detail.notFoundDescription')}
        action={back}
      />
    )
  }
  if (detail.isPending) return <RouteLoading />
  if (detail.isError) {
    return (
      <ErrorState
        title={t('adminOrders.detail.loadError')}
        description={getApiErrorMessage(detail.error, t)}
        onRetry={() => void detail.refetch()}
        isRetrying={detail.isFetching}
      />
    )
  }

  const order = detail.data
  function paymentLabel(field) {
    const value = order[field]
    return value
      ? t(`adminOrders.detail.${field}.${value}`, { defaultValue: value })
      : t('adminOrders.detail.unknownPayment')
  }
  const milestones = MILESTONES.filter((field) => order[field]).sort(
    (first, second) => Date.parse(order[first]) - Date.parse(order[second]),
  )

  const summary = [
    [
      'totalAmount',
      <span key="amount" className="font-semibold tabular-nums">
        {formatVnd(order.totalAmount, i18n.language)}
      </span>,
    ],
    ['detail.paymentMethodLabel', paymentLabel('paymentMethod')],
    ['detail.paymentStatusLabel', paymentLabel('paymentStatus')],
  ]

  if (order.cancelledBy)
    summary.push([
      'cancelledBy',
      t('reconcile.' + order.cancelledBy, { defaultValue: order.cancelledBy }),
    ])
  if (order.cancelReason) summary.push(['reason', order.cancelReason])
  if (order.refundStatus && order.refundStatus !== 'NOT_APPLICABLE') {
    const refund = t('reconcile.' + order.refundStatus, { defaultValue: order.refundStatus })
    summary.push([
      'refundStatus',
      order.refundedAmount != null
        ? refund + ' · ' + formatVnd(order.refundedAmount, i18n.language)
        : refund,
    ])
  }

  return (
    <section className="admin-page" aria-labelledby="order-detail-heading">
      <div className="space-y-2">
        {back}
        <PageHeader
          headingId="order-detail-heading"
          title={order.orderCode}
          actions={
            <>
              <StatusBadge type="order" value={order.status} />
              {order.confirmationDeadline && (
                <span className="text-sm">
                  {t('transferClaim.deadline')} ·{' '}
                  {formatDateTime(order.confirmationDeadline, i18n.language)}
                </span>
              )}
              {profile.roles?.includes('ADMIN') && (
                <AdminOrderCancellation
                  key={order.id + ':' + order.status + ':' + order.paidAt}
                  order={order}
                  adminId={profile.id}
                  refreshing={detail.isFetching}
                />
              )}
              <OrderShippingAction
                key={order.id}
                order={order}
                adminId={profile.id}
                refreshing={detail.isFetching}
              />
            </>
          }
        />
      </div>

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <section className="admin-card">
            <dl className="admin-dl">
              {summary.map(([key, value]) => (
                <div key={key}>
                  <dt>
                    {t(
                      ['cancelledBy', 'reason', 'refundStatus'].includes(key)
                        ? 'reconcile.' + key
                        : 'adminOrders.' + key,
                    )}
                  </dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="order-items-heading" className="space-y-3">
            <h2 id="order-items-heading" className="admin-card-title">
              {t('adminOrders.detail.items')}
            </h2>
            {order.items.length === 0 ? (
              <div className="admin-card">
                <p className="text-sm text-muted-foreground">{t('adminOrders.detail.noItems')}</p>
              </div>
            ) : (
              <div className="kn-table-card">
                <div className="kn-table-scroll">
                  <table className="kn-table" aria-labelledby="order-items-heading">
                    <thead>
                      <tr>
                        <th scope="col">{t('adminOrders.detail.product')}</th>
                        <th scope="col" className="kn-table-num">
                          {t('adminOrders.detail.quantity')}
                        </th>
                        <th scope="col" className="kn-table-num">
                          {t('adminOrders.detail.unitPrice')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => (
                        <tr key={item.id}>
                          <td className="font-medium">{item.productName}</td>
                          <td className="kn-table-num">{item.quantity}</td>
                          <td className="kn-table-num font-medium">
                            {formatVnd(item.unitPrice, i18n.language)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="admin-detail-side">
          <section className="admin-card" aria-labelledby="order-milestones-heading">
            <h2 id="order-milestones-heading" className="admin-card-title">
              {t('adminOrders.detail.milestonesTitle')}
            </h2>
            <ol className="admin-timeline mt-4">
              {milestones.map((field) => (
                <li
                  key={field}
                  className="admin-timeline-item flex flex-wrap items-baseline justify-between gap-2 text-sm"
                >
                  <span className="font-medium text-foreground">
                    {t(`adminOrders.detail.milestones.${field}`)}
                  </span>
                  <time
                    dateTime={order[field]}
                    className="text-xs text-muted-foreground tabular-nums"
                  >
                    {formatDateTime(order[field], i18n.language)}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </section>
  )
}

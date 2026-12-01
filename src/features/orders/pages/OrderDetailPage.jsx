import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useOutletContext, useParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
import { Button } from '@/components/ui/button'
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
    <Button asChild variant="outline" size="sm">
      <Link to={{ pathname: '/orders', search }}>{t('adminOrders.detail.back')}</Link>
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
    ['statusLabel', t(`adminOrders.status.${order.status}`, { defaultValue: order.status })],
    ['totalAmount', formatVnd(order.totalAmount, i18n.language)],
    ['detail.paymentMethodLabel', paymentLabel('paymentMethod')],
    ['detail.paymentStatusLabel', paymentLabel('paymentStatus')],
  ]

  return (
    <section className="admin-page" aria-labelledby="order-detail-heading">
      <PageHeader
        headingId="order-detail-heading"
        title={order.orderCode}
        actions={
          <>
            {back}
            <OrderShippingAction
              key={order.id}
              order={order}
              adminId={profile.id}
              refreshing={detail.isFetching}
            />
          </>
        }
      />

      <dl className="grid gap-3 sm:grid-cols-2">
        {summary.map(([key, value]) => (
          <div key={key}>
            <dt className="text-sm text-muted-foreground">{t(`adminOrders.${key}`)}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="order-items-heading" className="space-y-2">
        <h2 id="order-items-heading">{t('adminOrders.detail.items')}</h2>
        {order.items.length === 0 ? (
          <p className="text-muted-foreground">{t('adminOrders.detail.noItems')}</p>
        ) : (
          <div className="kn-table-card">
            <div className="kn-table-scroll">
              <table className="kn-table" aria-labelledby="order-items-heading">
                <thead>
                  <tr>
                    <th scope="col">{t('adminOrders.detail.product')}</th>
                    <th scope="col">{t('adminOrders.detail.quantity')}</th>
                    <th scope="col">{t('adminOrders.detail.unitPrice')}</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.productName}</td>
                      <td>{item.quantity}</td>
                      <td>{formatVnd(item.unitPrice, i18n.language)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="order-milestones-heading" className="space-y-2">
        <h2 id="order-milestones-heading">{t('adminOrders.detail.milestonesTitle')}</h2>
        <ol className="space-y-2">
          {milestones.map((field) => (
            <li key={field} className="flex flex-wrap justify-between gap-2">
              <span>{t(`adminOrders.detail.milestones.${field}`)}</span>
              <time dateTime={order[field]}>{formatDateTime(order[field], i18n.language)}</time>
            </li>
          ))}
        </ol>
      </section>
    </section>
  )
}

import { useQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/button'
import { DailyRevenueChart } from '@/features/analytics/components/DailyRevenueChart'
import { formatVnd } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import {
  ANALYTICS_RANGES,
  getAdminAnalyticsOverview,
  resolveAnalyticsDateRange,
} from '@/services/analytics/adminAnalyticsService'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

function MetricCard({ label, value, hint, to }) {
  return (
    <article className="admin-card space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">
        {to ? (
          <Link to={to} className="hover:underline">
            {label}
          </Link>
        ) : (
          label
        )}
      </p>
      <p className="text-xl font-semibold text-foreground tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </article>
  )
}

function BreakdownRow({ label, countText, amountText, percent, to }) {
  return (
    <li className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        {to ? (
          <Link to={to} className="font-medium text-foreground hover:underline">
            {label}
          </Link>
        ) : (
          <span className="font-medium text-foreground">{label}</span>
        )}
        <span className="text-xs text-muted-foreground tabular-nums">
          {countText} · {amountText}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width]"
          style={{ width: `${Math.max(percent, 2)}%` }}
        />
      </div>
    </li>
  )
}

/**
 * Platform-wide e-commerce business & finance analytics section on the Admin Dashboard.
 * @param {{ adminId?: string, canView: boolean }} props
 */
export function AdminAnalyticsSection({ adminId, canView }) {
  const { t, i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedRange = searchParams.get('range')
  const range = ANALYTICS_RANGES.includes(requestedRange) ? requestedRange : '30d'
  const dates = useMemo(() => resolveAnalyticsDateRange(range), [range])

  const analytics = useQuery({
    queryKey: ['admin', 'analytics', adminId, 'overview', range, dates.from, dates.to],
    queryFn: ({ signal }) => getAdminAnalyticsOverview({ from: dates.from, to: dates.to, signal }),
    enabled: canView,
  })

  if (!canView) return null

  function selectRange(nextRange) {
    const next = new URLSearchParams(searchParams)
    if (nextRange === '30d') next.delete('range')
    else next.set('range', nextRange)
    setSearchParams(next)
  }

  const fmtNumber = (val) => new Intl.NumberFormat(i18n.language).format(Number(val ?? 0))
  const fmtMoney = (val) => formatVnd(val ?? 0, i18n.language)

  const data = analytics.data
  const summary = data?.summary
  const finance = data?.finance
  const paymentRows = data?.paymentMethodBreakdown ?? []
  const statusRows = data?.orderStatusBreakdown ?? []
  const topCategories = data?.topCategories ?? []
  const topStores = data?.topStores ?? []

  const totalPaymentCount = paymentRows.reduce((sum, item) => sum + Number(item.count ?? 0), 0)
  const totalStatusCount = statusRows.reduce((sum, item) => sum + Number(item.count ?? 0), 0)

  return (
    <section className="space-y-6" aria-labelledby="admin-analytics-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
        <div>
          <h2 id="admin-analytics-heading" className="text-lg font-semibold text-foreground">
            {t('adminAnalytics.title')}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t('adminAnalytics.subtitle', {
              from: data?.range?.from ?? dates.from,
              to: data?.range?.to ?? dates.to,
            })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex items-center gap-1"
            role="group"
            aria-label={t('adminAnalytics.rangeLabel')}
          >
            {ANALYTICS_RANGES.map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={range === option ? 'default' : 'outline'}
                aria-pressed={range === option}
                onClick={() => selectRange(option)}
              >
                {t(`adminAnalytics.ranges.${option}`)}
              </Button>
            ))}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={analytics.isFetching}
            onClick={() => void analytics.refetch()}
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-3.5', analytics.isFetching && 'animate-spin')}
            />
            {t('actions.refresh')}
          </Button>
        </div>
      </div>

      {analytics.isPending && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="skeleton-shimmer h-28 rounded-lg" />
          ))}
        </div>
      )}

      {analytics.isError && analytics.error?.status === 403 && (
        <div role="alert" className="admin-alert admin-alert-warning">
          {t('feedback.forbiddenMessage')}
        </div>
      )}

      {analytics.isError && analytics.error?.status !== 403 && (
        <ErrorState
          title={t('adminAnalytics.loadError')}
          description={getApiErrorMessage(analytics.error, t)}
          onRetry={() => void analytics.refetch()}
          isRetrying={analytics.isFetching}
        />
      )}

      {analytics.isSuccess && summary && finance && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label={t('adminAnalytics.kpi.gmv')}
              value={fmtMoney(summary.gmv)}
              hint={t('adminAnalytics.kpi.totalOrdersHint', {
                total: fmtNumber(summary.totalOrders),
                cancelled: fmtNumber(summary.cancelledOrders),
              })}
            />
            <MetricCard
              label={t('adminAnalytics.kpi.completedRevenue')}
              value={fmtMoney(summary.completedRevenue)}
              hint={t('adminAnalytics.kpi.aovHint', {
                completed: fmtNumber(summary.completedOrders),
                aov: fmtMoney(summary.averageOrderValue),
              })}
            />
            <MetricCard
              label={t('adminAnalytics.kpi.platformFee')}
              value={fmtMoney(summary.platformFeeRevenue)}
              hint={t('adminAnalytics.kpi.disputedHint', {
                count: fmtNumber(summary.disputedOrRefundedOrders),
              })}
            />
            <MetricCard
              label={t('adminAnalytics.kpi.marketplaceScale')}
              value={t('adminAnalytics.kpi.usersValue', { count: fmtNumber(summary.activeUsers) })}
              hint={t('adminAnalytics.kpi.scaleHint', {
                newUsers: fmtNumber(summary.newUsersInRange),
                stores: fmtNumber(summary.activeStores),
                products: fmtNumber(summary.activeProducts),
              })}
            />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">
              {t('adminAnalytics.finance.title')}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label={t('adminAnalytics.finance.escrowHeld')}
                value={fmtMoney(finance.escrowHeldAmount)}
                hint={t('adminAnalytics.finance.countHint', {
                  count: fmtNumber(finance.escrowHeldCount),
                })}
              />
              <MetricCard
                label={t('adminAnalytics.finance.escrowDisputed')}
                value={fmtMoney(finance.escrowDisputedAmount)}
                hint={t('adminAnalytics.finance.countHint', {
                  count: fmtNumber(finance.escrowDisputedCount),
                })}
                to="/disputes?status=PENDING"
              />
              <MetricCard
                label={t('adminAnalytics.finance.pendingWithdrawals')}
                value={fmtMoney(finance.pendingWithdrawalAmount)}
                hint={t('adminAnalytics.finance.countHint', {
                  count: fmtNumber(finance.pendingWithdrawalCount),
                })}
                to="/withdrawals?status=REQUESTED"
              />
              <MetricCard
                label={t('adminAnalytics.finance.completedWithdrawals')}
                value={fmtMoney(finance.completedWithdrawalAmount)}
                hint={t('adminAnalytics.finance.escrowCapturedHint', {
                  amount: fmtMoney(finance.escrowCapturedAmount),
                })}
                to="/withdrawals?status=COMPLETED"
              />
            </div>
          </div>

          <DailyRevenueChart points={data.dailyTrend} />

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="admin-card space-y-4">
              <h3 className="admin-card-title">{t('adminAnalytics.breakdown.paymentMethods')}</h3>
              {paymentRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('adminAnalytics.emptySection')}</p>
              ) : (
                <ul className="space-y-3">
                  {paymentRows.map((row) => (
                    <BreakdownRow
                      key={row.method}
                      label={t(`adminAnalytics.paymentMethod.${row.method}`, {
                        defaultValue: row.method,
                      })}
                      countText={t('adminAnalytics.ordersCount', { count: fmtNumber(row.count) })}
                      amountText={fmtMoney(row.amount)}
                      percent={totalPaymentCount > 0 ? (row.count / totalPaymentCount) * 100 : 0}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-card space-y-4">
              <h3 className="admin-card-title">{t('adminAnalytics.breakdown.orderStatuses')}</h3>
              {statusRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('adminAnalytics.emptySection')}</p>
              ) : (
                <ul className="space-y-3">
                  {statusRows.map((row) => (
                    <BreakdownRow
                      key={row.status}
                      label={t(`adminOrders.status.${row.status}`, { defaultValue: row.status })}
                      countText={t('adminAnalytics.ordersCount', { count: fmtNumber(row.count) })}
                      amountText={fmtMoney(row.amount)}
                      percent={totalStatusCount > 0 ? (row.count / totalStatusCount) * 100 : 0}
                      to={`/orders?status=${encodeURIComponent(row.status)}`}
                    />
                  ))}
                </ul>
              )}
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="admin-card space-y-3">
              <h3 className="admin-card-title">{t('adminAnalytics.rankings.topCategories')}</h3>
              {topCategories.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('adminAnalytics.emptySection')}</p>
              ) : (
                <div className="kn-table-scroll">
                  <table className="kn-table">
                    <thead>
                      <tr>
                        <th scope="col">{t('adminAnalytics.rankings.category')}</th>
                        <th scope="col" className="kn-table-num">
                          {t('adminAnalytics.rankings.orders')}
                        </th>
                        <th scope="col" className="kn-table-num">
                          {t('adminAnalytics.rankings.revenue')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {topCategories.map((cat) => (
                        <tr key={cat.categoryId}>
                          <td className="font-medium">{cat.categoryName}</td>
                          <td className="kn-table-num">{fmtNumber(cat.orderCount)}</td>
                          <td className="kn-table-num font-medium">{fmtMoney(cat.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="admin-card space-y-3">
              <h3 className="admin-card-title">{t('adminAnalytics.rankings.topStores')}</h3>
              {topStores.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('adminAnalytics.emptySection')}</p>
              ) : (
                <div className="kn-table-scroll">
                  <table className="kn-table">
                    <thead>
                      <tr>
                        <th scope="col">{t('adminAnalytics.rankings.store')}</th>
                        <th scope="col" className="kn-table-num">
                          {t('adminAnalytics.rankings.orders')}
                        </th>
                        <th scope="col" className="kn-table-num">
                          {t('adminAnalytics.rankings.revenue')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {topStores.map((store) => (
                        <tr key={store.storeId}>
                          <td>
                            <Link
                              to={`/stores/${store.storeId}`}
                              className="font-medium underline-offset-4 hover:underline"
                            >
                              {store.storeName}
                            </Link>
                          </td>
                          <td className="kn-table-num">{fmtNumber(store.orderCount)}</td>
                          <td className="kn-table-num font-medium">{fmtMoney(store.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </section>
  )
}

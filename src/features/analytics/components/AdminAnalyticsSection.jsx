import { useQuery } from '@tanstack/react-query'
import { HelpCircle, RefreshCw, ShieldCheck, TrendingUp } from 'lucide-react'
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

function MetricCard({ label, value, hint, tooltip, to, accent }) {
  return (
    <article
      className={cn(
        'admin-card flex flex-col justify-between gap-2',
        accent === 'escrow' && 'border-t-2 border-t-success/40',
        accent === 'warning' && 'border-t-2 border-t-warning/45',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          {to ? (
            <Link to={to} className="transition-colors hover:text-foreground hover:underline">
              {label}
            </Link>
          ) : (
            label
          )}
        </p>
        {tooltip && (
          <span
            title={tooltip}
            aria-label={tooltip}
            className="inline-flex shrink-0 cursor-help text-muted-foreground/75 transition-colors hover:text-foreground"
          >
            <HelpCircle aria-hidden="true" className="size-3.5" />
          </span>
        )}
      </div>
      <p className="text-2xl leading-tight font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </p>
      {hint && <p className="text-xs leading-4 text-muted-foreground tabular-nums">{hint}</p>}
    </article>
  )
}

function BreakdownRow({ label, countText, amountText, percent, to, barTone = 'default' }) {
  return (
    <li className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
        {to ? (
          <Link to={to} className="font-medium text-foreground hover:underline">
            {label}
          </Link>
        ) : (
          <span className="font-medium text-foreground">{label}</span>
        )}
        <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
          {countText} · {amountText}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-subtle">
        <div
          className={cn(
            'h-full rounded-full transition-[width] duration-300',
            barTone === 'success'
              ? 'bg-success'
              : barTone === 'warning'
                ? 'bg-warning'
                : barTone === 'destructive'
                  ? 'bg-destructive'
                  : barTone === 'info'
                    ? 'bg-info'
                    : 'bg-foreground/75',
          )}
          style={{ width: `${Math.max(percent, 2)}%` }}
        />
      </div>
    </li>
  )
}

const ORDER_STATUS_BAR_TONES = {
  COMPLETED: 'success',
  DELIVERED: 'success',
  CONFIRMED: 'info',
  SHIPPING: 'info',
  PENDING_PAYMENT: 'warning',
  PENDING_CONFIRMED: 'warning',
  DISPUTED: 'destructive',
  REFUNDED: 'destructive',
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

  const escrowSegments = finance
    ? [
        {
          key: 'held',
          label: t('adminAnalytics.finance.escrowHeld'),
          amount: Number(finance.escrowHeldAmount ?? 0),
          toneClass: 'bg-info',
        },
        {
          key: 'disputed',
          label: t('adminAnalytics.finance.escrowDisputed'),
          amount: Number(finance.escrowDisputedAmount ?? 0),
          toneClass: 'bg-destructive',
        },
        {
          key: 'pendingBank',
          label: t('adminAnalytics.finance.pendingBank'),
          amount: Number(finance.pendingBankTransferAmount ?? 0),
          toneClass: 'bg-warning',
        },
      ]
    : []
  const escrowPoolTotal = escrowSegments.reduce((sum, seg) => sum + Math.max(seg.amount, 0), 0)

  return (
    <section className="space-y-6" aria-labelledby="admin-analytics-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground"
          >
            <TrendingUp className="size-4" />
          </span>
          <div>
            <h2 id="admin-analytics-heading" className="admin-section-heading">
              {t('adminAnalytics.title')}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {t('adminAnalytics.subtitle', {
                from: data?.range?.from ?? dates.from,
                to: data?.range?.to ?? dates.to,
              })}
            </p>
          </div>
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
              tooltip={t('adminAnalytics.tooltips.gmv')}
              value={fmtMoney(summary.gmv)}
              hint={t('adminAnalytics.kpi.totalOrdersHint', {
                total: fmtNumber(summary.totalOrders),
                cancelled: fmtNumber(summary.cancelledOrders),
              })}
            />
            <MetricCard
              label={t('adminAnalytics.kpi.completedRevenue')}
              tooltip={t('adminAnalytics.tooltips.completedRevenue')}
              value={fmtMoney(summary.completedRevenue)}
              hint={t('adminAnalytics.kpi.aovHint', {
                completed: fmtNumber(summary.completedOrders),
                aov: fmtMoney(summary.averageOrderValue),
              })}
            />
            <MetricCard
              label={t('adminAnalytics.kpi.platformFee')}
              tooltip={t('adminAnalytics.tooltips.platformFee')}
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

          <DailyRevenueChart points={data.dailyTrend} />

          {/* Escrow & cash-flow section */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck aria-hidden="true" className="size-4 text-success" />
                <h3 className="admin-card-title">{t('adminAnalytics.finance.title')}</h3>
              </div>
              {escrowPoolTotal > 0 && (
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                  {escrowSegments
                    .filter((seg) => seg.amount > 0)
                    .map((seg) => (
                      <span key={seg.key} className="inline-flex items-center gap-1.5 tabular-nums">
                        <span
                          aria-hidden="true"
                          className={cn('size-2 rounded-full', seg.toneClass)}
                        />
                        <span>
                          {seg.label} ({Math.round((seg.amount / escrowPoolTotal) * 100)}%)
                        </span>
                      </span>
                    ))}
                </div>
              )}
            </div>

            {escrowPoolTotal > 0 && (
              <div
                aria-hidden="true"
                className="flex h-2 w-full overflow-hidden rounded-full bg-surface-subtle"
              >
                {escrowSegments
                  .filter((seg) => seg.amount > 0)
                  .map((seg) => (
                    <div
                      key={seg.key}
                      className={cn('h-full transition-[width] duration-300', seg.toneClass)}
                      style={{ width: `${(seg.amount / escrowPoolTotal) * 100}%` }}
                    />
                  ))}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label={t('adminAnalytics.finance.escrowHeld')}
                value={fmtMoney(finance.escrowHeldAmount)}
                accent="escrow"
                hint={t('adminAnalytics.finance.countHint', {
                  count: fmtNumber(finance.escrowHeldCount),
                })}
              />
              <MetricCard
                label={t('adminAnalytics.finance.escrowDisputed')}
                value={fmtMoney(finance.escrowDisputedAmount)}
                accent={Number(finance.escrowDisputedAmount ?? 0) > 0 ? 'warning' : 'escrow'}
                hint={t('adminAnalytics.finance.countHint', {
                  count: fmtNumber(finance.escrowDisputedCount),
                })}
                to="/disputes?status=PENDING"
              />
              <MetricCard
                label={t('adminAnalytics.finance.pendingWithdrawals')}
                value={fmtMoney(finance.pendingWithdrawalAmount)}
                accent={Number(finance.pendingWithdrawalAmount ?? 0) > 0 ? 'warning' : 'escrow'}
                hint={t('adminAnalytics.finance.countHint', {
                  count: fmtNumber(finance.pendingWithdrawalCount),
                })}
                to="/withdrawals?status=REQUESTED"
              />
              <MetricCard
                label={t('adminAnalytics.finance.completedWithdrawals')}
                value={fmtMoney(finance.completedWithdrawalAmount)}
                accent="escrow"

                to="/withdrawals?status=COMPLETED"
              />
              <MetricCard
                label={t('adminAnalytics.finance.pendingBank')}
                value={fmtMoney(finance.pendingBankTransferAmount)}
                hint={t('adminAnalytics.finance.countHint', {
                  count: fmtNumber(finance.pendingBankTransferCount ?? 0),
                })}
                to="/settlements"
                accent="warning"
              />
              <MetricCard
                label={t('adminAnalytics.finance.totalSettled')}
                value={fmtMoney(finance.escrowCapturedAmount)}
                hint={`${t('adminAnalytics.finance.walletPaid')} · ${fmtMoney(finance.walletPayoutAmount)}`}
                accent="escrow"
              />
              <MetricCard
                label={t('adminAnalytics.finance.completedBank')}
                value={fmtMoney(finance.completedBankTransferAmount)}
                accent="escrow"
              />
              <MetricCard
                label={t('adminAnalytics.finance.refunded')}
                value={fmtMoney(finance.escrowReleasedAmount)}
                accent="escrow"
              />
            </div>
          </div>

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
                      barTone={ORDER_STATUS_BAR_TONES[row.status]}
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

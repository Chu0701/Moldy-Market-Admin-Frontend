import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, CheckCircle2, Clock3 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { Button } from '@/components/ui/button'
import { AdminAnalyticsSection } from '@/features/analytics/components/AdminAnalyticsSection'
import { useAdminDisputes } from '@/features/disputes/hooks/useAdminDisputes'
import { useProductReports } from '@/features/moderation/hooks/useAdminModeration'
import { useAdminOrders } from '@/features/orders/hooks/useAdminOrders'
import { useAdminWithdrawals } from '@/features/withdrawals/hooks/useAdminWithdrawals'
import { cn } from '@/lib/utils'
import { getAdminAppraisers } from '@/services/appraisers/adminAppraiserService'
import { isDisputeReviewable } from '@/services/disputes/adminDisputeService'

const STALE_ORDER_DAYS_THRESHOLD = 3

function getDaysSince(isoString) {
  if (!isoString) return 0
  const timestamp = new Date(isoString).getTime()
  if (Number.isNaN(timestamp)) return 0
  const diffMs = Date.now() - timestamp
  return diffMs > 0 ? Math.floor(diffMs / (24 * 60 * 60 * 1000)) : 0
}

function DashboardCountCard({ title, to, query, count, backlogDays = 0 }) {
  const { t, i18n } = useTranslation()
  const forbidden = query.error?.status === 403
  const validCount = Number.isInteger(count) && count >= 0
  const unavailable = query.isError || (query.isSuccess && !validCount)
  const hasPending = validCount && count > 0
  const isAllClear = !forbidden && !query.isPending && !unavailable && validCount && count === 0
  const showBacklogWarning = hasPending && backlogDays >= STALE_ORDER_DAYS_THRESHOLD

  return (
    <article
      className={cn(
        'admin-queue-card group',
        hasPending && 'border-warning/35 bg-card',
        isAllClear && 'bg-surface-subtle/75 opacity-85 hover:opacity-100',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-xs leading-4 font-medium text-muted-foreground">
          {forbidden ? (
            title
          ) : (
            <Link
              to={to}
              className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              <span>{title}</span>
              <ArrowUpRight
                aria-hidden="true"
                className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
              />
            </Link>
          )}
        </h3>
        {!forbidden && !query.isPending && !unavailable && (
          <span
            aria-hidden="true"
            className={cn(
              'mt-1 size-1.5 shrink-0 rounded-full',
              showBacklogWarning ? 'bg-destructive' : hasPending ? 'bg-warning' : 'bg-success/60',
            )}
          />
        )}
      </div>

      <div aria-live="polite" aria-busy={query.isFetching} className="space-y-1.5">
        {forbidden ? (
          <p className="text-xs text-muted-foreground">{t('feedback.forbiddenTitle')}</p>
        ) : query.isPending ? (
          <p className="text-xs text-muted-foreground">{t('feedback.loading')}</p>
        ) : unavailable ? (
          <p className="text-xs text-muted-foreground">{t('dashboard.countUnavailable')}</p>
        ) : (
          <>
            <p
              className={cn(
                'text-[28px] leading-none font-semibold tracking-tight tabular-nums',
                hasPending ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {new Intl.NumberFormat(i18n.language).format(count)}
            </p>
            {isAllClear && (
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-success">
                <CheckCircle2 aria-hidden="true" className="size-3 shrink-0" />
                <span>{t('dashboard.allClear')}</span>
              </p>
            )}
            {showBacklogWarning && (
              <p className="inline-flex items-center gap-1 rounded-md bg-warning/10 px-1.5 py-0.5 text-[11px] font-medium text-warning">
                <Clock3 aria-hidden="true" className="size-3 shrink-0" />
                <span>{t('dashboard.backlogDays', { days: backlogDays })}</span>
              </p>
            )}
          </>
        )}
      </div>

      {unavailable && !forbidden && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={query.isFetching}
          aria-label={t('dashboard.retryCount', { title })}
          onClick={() => void query.refetch()}
        >
          {t('actions.retry')}
        </Button>
      )}
    </article>
  )
}

export default function DashboardPage() {
  const { t } = useTranslation()
  const profile = useOutletContext()
  const canViewOperations = profile?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true
  const canReviewDisputes = profile?.permissions?.includes('DISPUTE_ADJUDICATE') === true
  const canApproveAppraisers = profile?.permissions?.includes('APPRAISER_APPROVE') === true
  const canViewAnalytics = profile?.permissions?.includes('ANALYTICS_SYSTEM_VIEW') === true
  const canReviewReports = profile?.permissions?.includes('PRODUCT_MODERATE') === true
  const canViewQueue =
    canViewOperations || canReviewDisputes || canApproveAppraisers || canReviewReports

  const orderOptions = {
    adminId: profile?.id,
    canView: canViewOperations,
    page: 1,
    size: 1,
  }

  const confirmed = useAdminOrders({ ...orderOptions, status: 'CONFIRMED' })
  const shipping = useAdminOrders({ ...orderOptions, status: 'SHIPPING' })
  const pendingAppraisers = useQuery({
    queryKey: ['admin', 'appraisers', profile?.id, 'list', { page: 1, size: 1, status: 'PENDING' }],
    queryFn: ({ signal }) => getAdminAppraisers({ page: 1, size: 1, status: 'PENDING', signal }),
    enabled: canApproveAppraisers,
  })
  const disputes = useAdminDisputes({ enabled: canReviewDisputes })
  const withdrawals = useAdminWithdrawals({ enabled: canViewOperations })
  const pendingReports = useProductReports({
    adminId: profile?.id,
    page: 1,
    size: 1,
    status: 'PENDING',
    enabled: canReviewReports,
  })

  if (!canViewQueue && !canViewAnalytics) {
    return <ForbiddenState />
  }

  const sampleConfirmedOrder = confirmed.data?.content?.[0]
  const confirmedBacklogDays = getDaysSince(
    sampleConfirmedOrder?.updatedAt ?? sampleConfirmedOrder?.createdAt,
  )

  return (
    <section className="admin-page" aria-labelledby="dashboard-heading">
      <PageHeader
        headingId="dashboard-heading"
        title={t('dashboard.title')}
        description={t('dashboard.subtitle')}
      />

      {canViewQueue && (
        <section className="admin-work-queue" aria-labelledby="dashboard-queue-heading">
          <h2 id="dashboard-queue-heading" className="admin-card-title">
            {t('moderation.heading')}
          </h2>
          <div className="admin-queue-grid">
            {canReviewReports && (
              <DashboardCountCard
                title={t('moderation.pendingReports')}
                to="/product-reports?status=PENDING"
                query={pendingReports}
                count={pendingReports.data?.totalElements}
              />
            )}
            {canViewOperations && (
              <>
                <DashboardCountCard
                  title={t('dashboard.confirmedOrders')}
                  to="/orders?status=CONFIRMED"
                  query={confirmed}
                  count={confirmed.data?.totalElements}
                  backlogDays={confirmedBacklogDays}
                />
                <DashboardCountCard
                  title={t('dashboard.shippingOrders')}
                  to="/orders?status=SHIPPING"
                  query={shipping}
                  count={shipping.data?.totalElements}
                />
              </>
            )}
            {canApproveAppraisers && (
              <DashboardCountCard
                title={t('dashboard.pendingAppraisers')}
                to="/appraisers?status=PENDING"
                query={pendingAppraisers}
                count={pendingAppraisers.data?.totalElements}
              />
            )}
            {canReviewDisputes && (
              <DashboardCountCard
                title={t('dashboard.reviewableDisputes')}
                to="/disputes?status=PENDING"
                query={disputes}
                count={
                  Array.isArray(disputes.data)
                    ? disputes.data.filter((item) => isDisputeReviewable(item?.status)).length
                    : undefined
                }
              />
            )}
            {canViewOperations && (
              <DashboardCountCard
                title={t('dashboard.requestedWithdrawals')}
                to="/withdrawals?status=REQUESTED"
                query={withdrawals}
                count={
                  Array.isArray(withdrawals.data)
                    ? withdrawals.data.filter((item) => item?.status === 'REQUESTED').length
                    : undefined
                }
              />
            )}
          </div>
        </section>
      )}

      <AdminAnalyticsSection adminId={profile?.id} canView={canViewAnalytics} />
    </section>
  )
}

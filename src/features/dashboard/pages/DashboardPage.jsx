import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { Button } from '@/components/ui/button'
import { AdminAnalyticsSection } from '@/features/analytics/components/AdminAnalyticsSection'
import { useAdminDisputes } from '@/features/disputes/hooks/useAdminDisputes'
import { useAdminOrders } from '@/features/orders/hooks/useAdminOrders'
import { useAdminWithdrawals } from '@/features/withdrawals/hooks/useAdminWithdrawals'
import { getAdminAppraisers } from '@/services/appraisers/adminAppraiserService'
import { isDisputeReviewable } from '@/services/disputes/adminDisputeService'

function DashboardCountCard({ title, to, query, count }) {
  const { t, i18n } = useTranslation()
  const forbidden = query.error?.status === 403
  const validCount = Number.isInteger(count) && count >= 0
  const unavailable = query.isError || (query.isSuccess && !validCount)

  return (
    <article className="admin-card space-y-3">
      <h2 className="admin-card-title">
        {forbidden ? (
          title
        ) : (
          <Link to={to} className="hover:underline">
            {title}
          </Link>
        )}
      </h2>

      <div aria-live="polite" aria-busy={query.isFetching}>
        {forbidden ? (
          <p>{t('feedback.forbiddenTitle')}</p>
        ) : query.isPending ? (
          <p>{t('feedback.loading')}</p>
        ) : unavailable ? (
          <p>{t('dashboard.countUnavailable')}</p>
        ) : (
          <p className="text-2xl font-semibold tabular-nums">
            {new Intl.NumberFormat(i18n.language).format(count)}
          </p>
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

  if (!canViewOperations && !canReviewDisputes && !canApproveAppraisers && !canViewAnalytics) {
    return <ForbiddenState />
  }

  return (
    <section className="admin-page" aria-labelledby="dashboard-heading">
      <PageHeader
        headingId="dashboard-heading"
        title={t('dashboard.title')}
        description={t('dashboard.subtitle')}
      />

      {(canViewOperations || canApproveAppraisers || canReviewDisputes) && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {canViewOperations && (
            <>
              <DashboardCountCard
                title={t('dashboard.confirmedOrders')}
                to="/orders?status=CONFIRMED"
                query={confirmed}
                count={confirmed.data?.totalElements}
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
              count={disputes.data?.filter(({ status }) => isDisputeReviewable(status)).length}
            />
          )}

          {canViewOperations && (
            <DashboardCountCard
              title={t('dashboard.requestedWithdrawals')}
              to="/withdrawals?status=REQUESTED"
              query={withdrawals}
              count={withdrawals.data?.filter(({ status }) => status === 'REQUESTED').length}
            />
          )}
        </div>
      )}

      <AdminAnalyticsSection adminId={profile?.id} canView={canViewAnalytics} />
    </section>
  )
}

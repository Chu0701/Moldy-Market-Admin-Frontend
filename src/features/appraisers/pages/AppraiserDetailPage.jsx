import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useOutletContext, useParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
import { Button } from '@/components/ui/button'
import { AppraiserActions } from '@/features/appraisers/components/AppraiserActions'
import { formatDateTime } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminAppraiserDetail } from '@/services/appraisers/adminAppraiserService'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export default function AppraiserDetailPage() {
  const { t, i18n } = useTranslation()
  const { appraiserId = '' } = useParams()
  const { search } = useLocation()
  const viewer = useOutletContext()
  const canView = viewer?.permissions?.includes('APPRAISER_APPROVE') === true
  const validId = UUID.test(appraiserId)
  const detail = useQuery({
    queryKey: ['admin', 'appraisers', viewer?.id, 'detail', appraiserId],
    queryFn: ({ signal }) => getAdminAppraiserDetail(appraiserId, { signal }),
    enabled: canView && validId,
  })
  const back = (
    <Button asChild variant="outline" size="sm">
      <Link to={{ pathname: '/appraisers', search }}>{t('adminAppraisers.detail.back')}</Link>
    </Button>
  )

  if (!canView || detail.error?.status === 403) return <ForbiddenState />
  if (!validId || detail.error?.status === 404) {
    return (
      <EmptyState
        title={t('adminAppraisers.detail.notFound')}
        description={t('adminAppraisers.detail.notFoundDescription')}
        action={back}
      />
    )
  }
  if (detail.isPending) return <RouteLoading />
  if (detail.isError) {
    return (
      <ErrorState
        title={t('adminAppraisers.detail.loadError')}
        description={getApiErrorMessage(detail.error, t)}
        onRetry={() => void detail.refetch()}
        isRetrying={detail.isFetching}
      />
    )
  }

  const { profile: appraiser, rejectionReason, suspensionReason, suspensionUntil } = detail.data
  const unavailable = t('adminAppraisers.detail.unavailable')
  const fields = [
    [
      'statusLabel',
      t(`adminAppraisers.status.${appraiser.status}`, { defaultValue: appraiser.status }),
    ],
    [
      'detail.verificationLabel',
      appraiser.verificationLevel
        ? t(`adminAppraisers.detail.verification.${appraiser.verificationLevel}`, {
            defaultValue: appraiser.verificationLevel,
          })
        : unavailable,
    ],
    ['completedAppraisals', appraiser.totalCompletedAppraisals],
    [
      'detail.rating',
      appraiser.averageRating == null
        ? unavailable
        : new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(
            appraiser.averageRating,
          ),
    ],
    ['detail.reviews', appraiser.reviewCount],
    ['createdAt', formatDateTime(appraiser.createdAt, i18n.language)],
  ]

  if (rejectionReason) fields.push(['detail.rejectionReason', rejectionReason])
  if (appraiser.status === 'SUSPENDED') {
    fields.push(
      ['detail.suspensionReason', suspensionReason || unavailable],
      [
        'detail.until',
        suspensionUntil
          ? formatDateTime(suspensionUntil, i18n.language)
          : t('adminAppraisers.detail.indefinite'),
      ],
    )
  }

  return (
    <section className="admin-page" aria-labelledby="appraiser-detail-heading">
      <PageHeader
        headingId="appraiser-detail-heading"
        title={appraiser.fullName || appraiser.email || t('adminAppraisers.detail.title')}
        description={appraiser.email}
        actions={back}
      />
      <div className="flex flex-wrap items-center gap-3">
        <AppraiserActions
          key={viewer.id + ':' + appraiser.id}
          appraiser={appraiser}
          adminId={viewer.id}
          refreshing={detail.isFetching}
        />
      </div>

      <dl className="admin-card grid gap-4 sm:grid-cols-2">
        {fields.map(([key, value]) => (
          <div key={key} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{t(`adminAppraisers.${key}`)}</dt>
            <dd className="whitespace-pre-wrap break-words font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="admin-card space-y-3" aria-labelledby="appraiser-bio-heading">
        <h2 id="appraiser-bio-heading" className="admin-card-title">
          {t('adminAppraisers.detail.bio')}
        </h2>
        <p className="whitespace-pre-wrap break-words">{appraiser.bio || unavailable}</p>
      </section>

      <section className="admin-card space-y-3" aria-labelledby="appraiser-categories-heading">
        <h2 id="appraiser-categories-heading" className="admin-card-title">
          {t('adminAppraisers.detail.categories')}
        </h2>
        {appraiser.categories?.length ? (
          <ul className="space-y-2">
            {appraiser.categories.map((category) => (
              <li key={category.categoryId} className="flex flex-wrap gap-x-3">
                <span>{category.categoryName || unavailable}</span>
                <span className="text-sm text-muted-foreground">
                  {t(
                    category.verified
                      ? 'adminAppraisers.detail.verifiedCategory'
                      : 'adminAppraisers.detail.unverifiedCategory',
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>{t('adminAppraisers.detail.noCategories')}</p>
        )}
      </section>
    </section>
  )
}

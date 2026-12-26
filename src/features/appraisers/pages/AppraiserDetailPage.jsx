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
  const detailQuery = useQuery({
    queryKey: ['admin', 'appraisers', viewer?.id, 'detail', appraiserId],
    queryFn: ({ signal }) => getAdminAppraiserDetail(appraiserId, { signal }),
    enabled: canView && validId,
  })
  const back = (
    <Button asChild variant="outline" size="sm">
      <Link to={{ pathname: '/appraisers', search }}>{t('adminAppraisers.detail.back')}</Link>
    </Button>
  )

  if (!canView || detailQuery.error?.status === 403) return <ForbiddenState />
  if (!validId || detailQuery.error?.status === 404) {
    return (
      <EmptyState
        title={t('adminAppraisers.detail.notFound')}
        description={t('adminAppraisers.detail.notFoundDescription')}
        action={back}
      />
    )
  }
  if (detailQuery.isPending) return <RouteLoading />
  if (detailQuery.isError) {
    return (
      <ErrorState
        title={t('adminAppraisers.detail.loadError')}
        description={getApiErrorMessage(detailQuery.error, t)}
        onRetry={() => void detailQuery.refetch()}
        isRetrying={detailQuery.isFetching}
      />
    )
  }

  const { profile, rejectionReason, suspensionReason, suspensionUntil } = detailQuery.data
  const appraiser = profile
  const unavailable = t('adminAppraisers.detail.unavailable')
  const fields = [
    [
      'statusLabel',
      appraiser.status
        ? t(`adminAppraisers.status.${appraiser.status}`, { defaultValue: appraiser.status })
        : unavailable,
    ],
    [
      'detail.verificationLabel',
      appraiser.verificationLevel
        ? t(`adminAppraisers.detail.verification.${appraiser.verificationLevel}`, {
            defaultValue: appraiser.verificationLevel,
          })
        : unavailable,
    ],
    ['completedAppraisals', profile?.totalCompletedAppraisals ?? unavailable],
    [
      'detail.rating',
      profile?.averageRating == null
        ? unavailable
        : new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(
            profile.averageRating,
          ),
    ],
    ['detail.reviews', profile?.reviewCount ?? unavailable],
    [
      'createdAt',
      profile?.createdAt ? formatDateTime(profile.createdAt, i18n.language) : unavailable,
    ],
  ]

  if (rejectionReason) fields.push(['detail.rejectionReason', rejectionReason])
  if (profile.status === 'SUSPENDED') {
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
        title={profile?.fullName || profile?.email || t('adminAppraisers.detail.title')}
        description={profile?.email || unavailable}
        actions={back}
      />
      <div className="flex flex-wrap items-center gap-3">
        <AppraiserActions
          key={viewer.id + ':' + appraiser.id}
          appraiser={appraiser}
          adminId={viewer.id}
          refreshing={detailQuery.isFetching}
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
        <p className="whitespace-pre-wrap break-words">{profile?.bio || unavailable}</p>
      </section>

      <section className="admin-card space-y-3" aria-labelledby="appraiser-categories-heading">
        <h2 id="appraiser-categories-heading" className="admin-card-title">
          {t('adminAppraisers.detail.categories')}
        </h2>
        {Array.isArray(profile?.categories) && profile.categories.length > 0 ? (
          <ul className="space-y-2">
            {profile.categories.map((category, index) => (
              <li
                key={category.categoryId ?? `${category.categoryName ?? 'category'}-${index}`}
                className="flex flex-wrap gap-x-3"
              >
                <span>{category.categoryName || unavailable}</span>
                <span className="text-sm text-muted-foreground">
                  {t(
                    category.verified === true
                      ? 'adminAppraisers.detail.verifiedCategory'
                      : category.verified === false
                        ? 'adminAppraisers.detail.unverifiedCategory'
                        : 'adminAppraisers.detail.unavailable',
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>{profile ? t('adminAppraisers.detail.noCategories') : unavailable}</p>
        )}
      </section>
    </section>
  )
}

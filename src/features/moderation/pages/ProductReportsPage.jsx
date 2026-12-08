import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext } from 'react-router'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { Button } from '@/components/ui/button'
import { ActivityListResults } from '@/features/moderation/components/ActivityListControls'
import { useActivityListParams } from '@/features/moderation/hooks/useActivityListParams'
import {
  useProductReports,
  useResolveProductReport,
} from '@/features/moderation/hooks/useAdminModeration'
import { formatDateTime } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

const statuses = ['PENDING', 'DISMISSED', 'REMOVED', 'ALL']

export default function ProductReportsPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const allowed = profile?.permissions?.includes('PRODUCT_MODERATE') === true
  const [decision, setDecision] = useState(null)
  const [resolution, setResolution] = useState('')
  const closeDecision = useCallback(() => setDecision(null), [])
  const { page, filter, setPage, setFilter } = useActivityListParams('status', statuses, 'PENDING')
  const query = useProductReports({
    adminId: profile?.id,
    page,
    status: filter === 'ALL' ? undefined : filter,
    enabled: allowed,
  })
  const mutation = useResolveProductReport(profile?.id)

  if (!allowed) return <ForbiddenState />

  function startDecision(id, status) {
    mutation.reset()
    setResolution('')
    setDecision({ id, status })
  }

  function confirm() {
    if (!decision || !resolution.trim() || mutation.isPending) return
    mutation.mutate({ ...decision, resolution: resolution.trim() }, { onSuccess: closeDecision })
  }

  return (
    <section className="admin-page" aria-labelledby="product-reports-heading">
      <PageHeader
        headingId="product-reports-heading"
        title={t('moderation.reports.title')}
        description={t('moderation.reports.subtitle')}
      />
      <div className="admin-toolbar">
        <label className="admin-activity-field">
          {t('moderation.reports.filter')}
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {t('moderation.reports.status.' + value)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ActivityListResults
        query={query}
        empty={t('moderation.reports.empty')}
        page={page}
        setPage={setPage}
      >
        {(items) => (
          <ul className="admin-activity-list">
            {items.map((item) => (
              <li key={item.id} className="admin-activity-item">
                <div className="admin-activity-head">
                  <h2>
                    <Link to={'/products/' + encodeURIComponent(item.productId)}>
                      {item.productTitle}
                    </Link>
                  </h2>
                  <span>{t('moderation.reports.status.' + item.status)}</span>
                </div>
                <p className="text-muted-foreground">
                  {t('moderation.reports.reason.' + item.reason)} ·{' '}
                  <time dateTime={item.createdAt}>
                    {formatDateTime(item.createdAt, i18n.language)}
                  </time>
                </p>
                {item.detail && <p className="whitespace-pre-wrap">{item.detail}</p>}
                {item.resolution && (
                  <p className="whitespace-pre-wrap">
                    {t('moderation.reports.resolution')} · {item.resolution}
                  </p>
                )}
                {item.status === 'PENDING' && (
                  <div className="admin-activity-actions">
                    <Button variant="outline" onClick={() => startDecision(item.id, 'DISMISSED')}>
                      {t('moderation.reports.dismiss')}
                    </Button>
                    <Button variant="destructive" onClick={() => startDecision(item.id, 'REMOVED')}>
                      {t('moderation.reports.remove')}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </ActivityListResults>
      {decision && (
        <ConfirmDialog
          open
          title={t(
            decision.status === 'REMOVED'
              ? 'moderation.reports.remove'
              : 'moderation.reports.dismiss',
          )}
          description={t('moderation.reports.decisionDescription')}
          confirmLabel={t('moderation.confirm')}
          confirmVariant={decision.status === 'REMOVED' ? 'destructive' : 'default'}
          confirmDisabled={!resolution.trim()}
          onConfirm={confirm}
          onClose={closeDecision}
          isSubmitting={mutation.isPending}
          errorMessage={mutation.isError ? getApiErrorMessage(mutation.error, t) : undefined}
        >
          <label className="admin-activity-field">
            {t('moderation.reports.resolution')}
            <textarea
              rows={3}
              maxLength={500}
              value={resolution}
              onChange={(event) => setResolution(event.target.value)}
            />
          </label>
        </ConfirmDialog>
      )}
    </section>
  )
}

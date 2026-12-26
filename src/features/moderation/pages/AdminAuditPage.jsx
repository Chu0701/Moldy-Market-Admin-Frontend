import { useTranslation } from 'react-i18next'
import { useOutletContext } from 'react-router'

import { CopyableId } from '@/components/common/CopyableId'
import { PageHeader } from '@/components/common/PageHeader'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { ActivityListResults } from '@/features/moderation/components/ActivityListControls'
import { useActivityListParams } from '@/features/moderation/hooks/useActivityListParams'
import { useAdminAudit } from '@/features/moderation/hooks/useAdminModeration'
import { formatDateTime } from '@/lib/formatters'

const actions = [
  'ALL',
  'PRODUCT_REMOVE',
  'PRODUCT_RESTORE',
  'USER_LOCK',
  'USER_UNLOCK',
  'APPRAISER_APPROVE',
  'APPRAISER_REJECT',
  'APPRAISER_SUSPEND',
  'APPRAISER_RESUME',
  'ORDER_COD_COLLECT',
  'ORDER_ADMIN_CANCEL',
  'PAYMENT_TX_REFUND',
  'WITHDRAWAL_ACCOUNT_VIEW',
  'PRODUCT_REPORT_REMOVE',
  'PRODUCT_REPORT_DISMISS',
]

export default function AdminAuditPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const allowed = profile?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true
  const { page, filter, setPage, setFilter } = useActivityListParams('action', actions, 'ALL')
  const query = useAdminAudit({
    adminId: profile?.id,
    page,
    action: filter === 'ALL' ? undefined : filter,
    enabled: allowed,
  })
  if (!allowed) return <ForbiddenState />

  return (
    <section className="admin-page" aria-labelledby="audit-heading">
      <PageHeader
        headingId="audit-heading"
        title={t('moderation.audit.title')}
        description={t('moderation.audit.subtitle')}
      />
      <div className="admin-toolbar">
        <label className="admin-activity-field">
          {t('moderation.audit.filter')}
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            {actions.map((value) => (
              <option key={value} value={value}>
                {t('moderation.audit.actions.' + value)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ActivityListResults
        query={query}
        empty={t('moderation.audit.empty')}
        page={page}
        setPage={setPage}
      >
        {(items) => (
          <ul className="admin-activity-list">
            {items.map((item) => (
              <li key={item.id} className="admin-activity-item">
                <div className="admin-activity-head">
                  <h2>
                    {t('moderation.audit.actions.' + item.action, { defaultValue: item.action })}
                  </h2>
                  <time dateTime={item.createdAt}>
                    {formatDateTime(item.createdAt, i18n.language)}
                  </time>
                </div>
                <p>
                  {t('moderation.audit.actor')} · {item.actorName || item.actorId}
                </p>
                <div className="admin-activity-actions">
                  {t('moderation.audit.target')} <CopyableId value={item.targetId} />
                </div>
                <p>
                  {t('moderation.audit.change', {
                    before: t('moderation.audit.status.' + item.beforeStatus, {
                      defaultValue: item.beforeStatus,
                    }),
                    after: t('moderation.audit.status.' + item.afterStatus, {
                      defaultValue: item.afterStatus,
                    }),
                  })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </ActivityListResults>
    </section>
  )
}

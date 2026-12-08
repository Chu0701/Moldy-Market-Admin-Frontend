import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { Button } from '@/components/ui/button'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'

export function ActivityListResults({ query, empty, page, setPage, children }) {
  const { t } = useTranslation()
  if (query.isPending) return <p role="status">{t('feedback.loading')}</p>
  if (query.error?.status === 403) return <ForbiddenState />
  if (query.isError) {
    return (
      <ErrorState
        title={t('moderation.errorTitle')}
        description={getApiErrorMessage(query.error, t)}
        onRetry={() => void query.refetch()}
        isRetrying={query.isFetching}
      />
    )
  }
  return (
    <>
      {query.data.content.length ? children(query.data.content) : <p role="status">{empty}</p>}
      {(page > 1 || query.data.hasNext) && (
        <div className="admin-toolbar">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('moderation.previous')}
          </Button>
          <span>{t('moderation.page', { page })}</span>
          <Button
            variant="outline"
            disabled={!query.data.hasNext}
            onClick={() => setPage(page + 1)}
          >
            {t('moderation.next')}
          </Button>
        </div>
      )}
    </>
  )
}

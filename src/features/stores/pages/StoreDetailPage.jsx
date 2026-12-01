import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { CopyableId } from '@/components/common/CopyableId'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
import { Button } from '@/components/ui/button'
import { meQueryKey } from '@/features/auth/adminSession'
import { useSession } from '@/features/auth/hooks/useSession'
import { formatDateTime } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminStore, updateAdminStoreStatus } from '@/services/stores/adminStoreService'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export default function StoreDetailPage() {
  const { t, i18n } = useTranslation()
  const { storeId = '' } = useParams()
  const { search } = useLocation()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const profileId = profile?.id
  const queryClient = useQueryClient()
  const [confirmation, setConfirmation] = useState(null)

  const canManage = profile?.permissions?.includes('USER_STORE_MANAGE') === true
  const validId = UUID.test(storeId)
  const storesKey = ['admin', 'stores', profileId]
  const detailKey = [...storesKey, 'detail', storeId]
  const nextStatus = confirmation?.storeId === storeId ? confirmation.status : null

  const detail = useQuery({
    queryKey: detailKey,
    queryFn: ({ signal }) => getAdminStore(storeId, { signal }),
    enabled: canManage && validId,
  })

  const update = useMutation({
    mutationFn: (status) => updateAdminStoreStatus(storeId, status),
    onSuccess: async (updatedStore) => {
      if (!profileId || queryClient.getQueryData(meQueryKey)?.id !== profileId) return

      queryClient.setQueryData(detailKey, updatedStore)
      setConfirmation(null)
      await queryClient.invalidateQueries({ queryKey: [...storesKey, 'list'] })
    },
  })

  function closeConfirmation() {
    if (update.isPending) return
    update.reset()
    setConfirmation(null)
  }

  const back = (
    <Button asChild variant="outline" size="sm">
      <Link to={{ pathname: '/stores', search }}>{t('adminStores.back')}</Link>
    </Button>
  )

  if (!canManage || detail.error?.status === 403) return <ForbiddenState />

  if (!validId || detail.error?.status === 404) {
    return (
      <EmptyState
        title={t('adminStores.notFound')}
        description={t('adminStores.notFoundDescription')}
        action={back}
      />
    )
  }

  if (detail.isPending) return <RouteLoading />

  if (detail.isError) {
    return (
      <ErrorState
        title={t('adminStores.loadError')}
        description={getApiErrorMessage(detail.error, t)}
        onRetry={() => void detail.refetch()}
        isRetrying={detail.isFetching}
      />
    )
  }

  const store = detail.data
  const blocked = store.status === 'BLOCKED'
  const action = t(blocked ? 'adminStores.unblock' : 'adminStores.block')
  const confirmLabel = t(nextStatus === 'BLOCKED' ? 'adminStores.block' : 'adminStores.unblock')

  return (
    <section className="admin-page" aria-labelledby="store-detail-heading">
      <div>{back}</div>

      <PageHeader
        headingId="store-detail-heading"
        title={store.name}
        actions={<StatusBadge type="store" value={store.status} />}
      />

      <div className="admin-card">
        <dl className="admin-dl">
          <div>
            <dt>{t('adminStores.ownerId')}</dt>
            <dd>
              <CopyableId value={store.ownerId} />
            </dd>
          </div>
          <div>
            <dt>{t('adminStores.createdAt')}</dt>
            <dd>{formatDateTime(store.createdAt, i18n.language)}</dd>
          </div>
          <div>
            <dt>{t('adminStores.pickupAddress')}</dt>
            <dd>{store.pickupAddress || '—'}</dd>
          </div>
          <div>
            <dt>{t('adminStores.description')}</dt>
            <dd>{store.description || '—'}</dd>
          </div>
        </dl>

        <Button
          type="button"
          variant={blocked ? 'outline' : 'destructive'}
          className="mt-4"
          disabled={update.isPending || detail.isFetching}
          onClick={() => {
            update.reset()
            setConfirmation({ storeId, status: blocked ? 'ACTIVE' : 'BLOCKED' })
          }}
        >
          {action}
        </Button>
      </div>

      <ConfirmDialog
        open={nextStatus !== null}
        title={confirmLabel}
        description={t(
          nextStatus === 'BLOCKED' ? 'adminStores.blockConfirm' : 'adminStores.unblockConfirm',
          { name: store.name },
        )}
        confirmLabel={confirmLabel}
        confirmVariant={nextStatus === 'BLOCKED' ? 'destructive' : 'default'}
        isSubmitting={update.isPending}
        errorMessage={update.isError ? getApiErrorMessage(update.error, t) : null}
        onClose={closeConfirmation}
        onConfirm={() => {
          if (nextStatus && !update.isPending) update.mutate(nextStatus)
        }}
      />
    </section>
  )
}

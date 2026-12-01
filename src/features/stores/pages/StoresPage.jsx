import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { CopyableId } from '@/components/common/CopyableId'
import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { useSession } from '@/features/auth/hooks/useSession'
import { formatDateTime } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminStores } from '@/services/stores/adminStoreService'

function readPositiveInt(value, fallback, max) {
  if (!value || !/^\d+$/.test(value)) return fallback
  const number = Number(value)
  return number >= 1 && number <= max ? number : fallback
}

export default function StoresPage() {
  const { t, i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const canManage = profile?.permissions?.includes('USER_STORE_MANAGE') === true
  const size = readPositiveInt(searchParams.get('size'), 20, 100)
  const page = readPositiveInt(searchParams.get('page'), 1, Math.floor(2_147_483_647 / size))

  const stores = useQuery({
    queryKey: ['admin', 'stores', profile?.id, 'list', { page, size }],
    queryFn: ({ signal }) => getAdminStores({ page, size, signal }),
    enabled: canManage,
  })

  function changePage(nextPage) {
    const next = new URLSearchParams(searchParams)
    next.set('page', String(nextPage))
    setSearchParams(next)
  }

  if (!canManage || stores.error?.status === 403) return <ForbiddenState />

  return (
    <section className="admin-page" aria-labelledby="stores-heading">
      <PageHeader headingId="stores-heading" title={t('adminStores.title')} />

      {stores.isPending && <TableSkeleton columns={4} />}
      {stores.isError && (
        <ErrorState
          title={t('adminStores.loadError')}
          description={getApiErrorMessage(stores.error, t)}
          onRetry={() => void stores.refetch()}
          isRetrying={stores.isFetching}
        />
      )}

      {stores.isSuccess && (
        <>
          {stores.data.content.length === 0 ? (
            <EmptyState
              title={t('adminStores.emptyTitle')}
              description={t('adminStores.emptyDescription')}
            />
          ) : (
            <div className="kn-table-card">
              <div className="kn-table-scroll">
                <table className="kn-table" aria-labelledby="stores-heading">
                  <thead>
                    <tr>
                      <th scope="col">{t('adminStores.name')}</th>
                      <th scope="col">{t('adminStores.ownerId')}</th>
                      <th scope="col">{t('adminStores.statusLabel')}</th>
                      <th scope="col">{t('adminStores.createdAt')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stores.data.content.map((store) => (
                      <tr key={store.id}>
                        <td>
                          <Link
                            to={{
                              pathname: `/stores/${store.id}`,
                              search: searchParams.toString(),
                            }}
                            className="font-medium hover:underline"
                          >
                            {store.name}
                          </Link>
                        </td>
                        <td>
                          <CopyableId value={store.ownerId} />
                        </td>
                        <td>
                          <StatusBadge type="store" value={store.status} />
                        </td>
                        <td>{formatDateTime(store.createdAt, i18n.language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <nav
            className="flex flex-wrap items-center gap-3"
            aria-label={t('adminStores.pagination')}
          >
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1 || stores.isFetching}
              onClick={() => changePage(page - 1)}
            >
              {t('adminStores.previous')}
            </Button>
            <span aria-live="polite">{t('adminStores.page', { page })}</span>
            <Button
              type="button"
              variant="outline"
              disabled={!stores.data.hasNext || stores.isFetching}
              onClick={() => changePage(page + 1)}
            >
              {t('adminStores.next')}
            </Button>
          </nav>
        </>
      )}
    </section>
  )
}

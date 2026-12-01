import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { PageHeader } from '@/components/common/PageHeader'
import { StatusBadge } from '@/components/common/StatusBadge'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { useSession } from '@/features/auth/hooks/useSession'
import { formatDateTime, formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminProducts } from '@/services/products/adminProductService'

const STATUSES = ['ACTIVE', 'HIDDEN', 'SOLD', 'REMOVED']
const COLUMNS = ['name', 'statusLabel', 'price', 'createdAt']
const PAGE_SIZE = 20

export default function ProductsPage() {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const canModerate = profile?.permissions?.includes('PRODUCT_MODERATE') === true

  const requestedPage = Number(params.get('page'))
  const maxPage = Math.floor(2_147_483_647 / PAGE_SIZE)
  const page =
    Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= maxPage
      ? requestedPage
      : 1
  const requestedStatus = params.get('status')
  const status = STATUSES.includes(requestedStatus) ? requestedStatus : ''

  const products = useQuery({
    queryKey: ['admin', 'products', profile?.id, 'list', { page, status }],
    queryFn: ({ signal }) => getAdminProducts({ page, size: PAGE_SIZE, status, signal }),
    enabled: canModerate,
  })

  function changePage(nextPage) {
    const next = new URLSearchParams(params)
    next.set('page', String(nextPage))
    setParams(next)
  }

  function changeStatus(nextStatus) {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (nextStatus) next.set('status', nextStatus)
    else next.delete('status')
    setParams(next)
  }

  if (!canModerate || products.error?.status === 403) return <ForbiddenState />

  return (
    <section className="admin-page" aria-labelledby="products-heading">
      <PageHeader headingId="products-heading" title={t('adminProducts.title')} />

      <div className="admin-field max-w-56">
        <label htmlFor="moderation-status">{t('adminProducts.statusLabel')}</label>
        <select
          id="moderation-status"
          className="kn-input"
          value={status}
          onChange={(event) => changeStatus(event.target.value)}
        >
          <option value="">{t('adminProducts.allStatuses')}</option>
          {STATUSES.map((value) => (
            <option key={value} value={value}>
              {t('adminProducts.status.' + value)}
            </option>
          ))}
        </select>
      </div>

      {products.isPending && <TableSkeleton columns={4} />}

      {products.isError && (
        <ErrorState
          title={t('adminProducts.loadError')}
          description={getApiErrorMessage(products.error, t)}
          onRetry={() => void products.refetch()}
          isRetrying={products.isFetching}
        />
      )}

      {products.isSuccess && (
        <>
          {products.data.content.length === 0 ? (
            <EmptyState
              title={t('adminProducts.emptyTitle')}
              description={t('adminProducts.emptyDescription')}
            />
          ) : (
            <div className="kn-table-card">
              <div className="kn-table-scroll">
                <table className="kn-table" aria-labelledby="products-heading">
                  <thead>
                    <tr>
                      {COLUMNS.map((column) => (
                        <th key={column} scope="col">
                          {t('adminProducts.' + column)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {products.data.content.map((product) => (
                      <tr key={product.id}>
                        <td>
                          <Link
                            to={{ pathname: '/products/' + product.id, search: params.toString() }}
                            className="font-medium hover:underline"
                          >
                            {product.title}
                          </Link>
                        </td>
                        <td>
                          <StatusBadge type="product" value={product.status} />
                        </td>
                        <td>{formatVnd(product.price, i18n.language)}</td>
                        <td>{formatDateTime(product.createdAt, i18n.language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <nav
            className="flex flex-wrap items-center gap-3"
            aria-label={t('adminProducts.pagination')}
          >
            <Button variant="outline" disabled={page <= 1} onClick={() => changePage(page - 1)}>
              {t('adminProducts.previous')}
            </Button>
            <span aria-live="polite">{t('adminProducts.page', { page })}</span>
            <Button
              variant="outline"
              disabled={!products.data.hasNext}
              onClick={() => changePage(page + 1)}
            >
              {t('adminProducts.next')}
            </Button>
          </nav>
        </>
      )}
    </section>
  )
}

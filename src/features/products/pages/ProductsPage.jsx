import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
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
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminProducts } from '@/services/products/adminProductService'

const STATUSES = ['ACTIVE', 'HIDDEN', 'SOLD', 'REMOVED']
const COLUMNS = ['name', 'statusLabel', 'price', 'createdAt']
const PAGE_SIZE = 20
const MAX_PAGE = Math.floor(2_147_483_647 / PAGE_SIZE)
const SEARCH_DEBOUNCE_MS = 400

function parseFilters(searchParams) {
  const requestedPage = Number(searchParams.get('page'))
  const requestedStatus = searchParams.get('status')
  return {
    page:
      Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= MAX_PAGE
        ? requestedPage
        : 1,
    status: STATUSES.includes(requestedStatus) ? requestedStatus : '',
    keyword: (searchParams.get('keyword') ?? '').trim(),
  }
}

function buildSearchParams(next) {
  const nextParams = new URLSearchParams()
  if (next.page > 1) nextParams.set('page', String(next.page))
  if (next.status) nextParams.set('status', next.status)
  if (next.keyword) nextParams.set('keyword', next.keyword)
  return nextParams
}

export default function ProductsPage() {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const canModerate = profile?.permissions?.includes('PRODUCT_MODERATE') === true

  const filters = parseFilters(params)
  const { page, status, keyword } = filters
  const [keywordInput, setKeywordInput] = useState(keyword)
  const [prevKeyword, setPrevKeyword] = useState(keyword)
  if (prevKeyword !== keyword) {
    setPrevKeyword(keyword)
    if (keywordInput.trim() !== keyword) {
      setKeywordInput(keyword)
    }
  }

  const products = useQuery({
    queryKey: ['admin', 'products', profile?.id, 'list', { page, status, keyword }],
    queryFn: ({ signal }) => getAdminProducts({ page, size: PAGE_SIZE, status, keyword, signal }),
    enabled: canModerate,
  })

  function updateFilters(patch) {
    setParams((prev) => {
      const current = parseFilters(prev)
      return buildSearchParams({ ...current, page: 1, ...patch })
    })
  }

  function clearFilters() {
    setKeywordInput('')
    setParams(new URLSearchParams())
  }

  useEffect(() => {
    const trimmed = keywordInput.trim()
    if (trimmed === keyword) return undefined
    const timer = setTimeout(() => {
      setParams((prev) => {
        const current = parseFilters(prev)
        if (current.keyword === trimmed) return prev
        return buildSearchParams({ ...current, page: 1, keyword: trimmed })
      })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [keywordInput, keyword, setParams])

  if (!canModerate || products.error?.status === 403) return <ForbiddenState />

  const hasActiveFilters = Boolean(status || keyword)

  return (
    <section className="admin-page" aria-labelledby="products-heading">
      <PageHeader
        headingId="products-heading"
        title={t('adminProducts.title')}
        description={t('adminProducts.subtitle')}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void products.refetch()}
            disabled={products.isFetching}
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-3.5', products.isFetching && 'animate-spin')}
            />
            {t('actions.refresh')}
          </Button>
        }
      />

      <div className="admin-toolbar">
        <div className="admin-filter-group">
          <select
            id="moderation-status"
            aria-label={t('adminProducts.statusLabel')}
            className="kn-input admin-select"
            value={status}
            onChange={(event) => updateFilters({ status: event.target.value })}
          >
            <option value="">{t('adminProducts.allStatuses')}</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {t('adminProducts.status.' + value)}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
              <X aria-hidden="true" className="size-3.5" />
              {t('actions.clearFilters')}
            </Button>
          )}
        </div>

        <div className="admin-search-wrap">
          <Search aria-hidden="true" className="admin-search-icon" />
          <input
            type="search"
            value={keywordInput}
            onChange={(event) => setKeywordInput(event.target.value)}
            aria-label={t('adminProducts.searchPlaceholder')}
            placeholder={t('adminProducts.searchPlaceholder')}
            className="kn-input admin-search-input"
          />
        </div>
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
                        <th
                          key={column}
                          scope="col"
                          className={column === 'price' ? 'kn-table-num' : undefined}
                        >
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
                            className="font-medium underline-offset-4 hover:underline"
                          >
                            {product.title}
                          </Link>
                        </td>
                        <td>
                          <StatusBadge type="product" value={product.status} />
                        </td>
                        <td className="kn-table-num font-medium">
                          {formatVnd(product.price, i18n.language)}
                        </td>
                        <td className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDateTime(product.createdAt, i18n.language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <nav className="admin-pagination" aria-label={t('adminProducts.pagination')}>
            <span aria-live="polite" className="tabular-nums">
              {t('adminProducts.page', { page })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || products.isFetching}
                onClick={() => updateFilters({ page: page - 1 })}
              >
                <ChevronLeft aria-hidden="true" className="size-3.5" />
                {t('adminProducts.previous')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!products.data.hasNext || products.isFetching}
                onClick={() => updateFilters({ page: page + 1 })}
              >
                {t('adminProducts.next')}
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </nav>
        </>
      )}
    </section>
  )
}

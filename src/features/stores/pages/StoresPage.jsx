import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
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
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminStores, STORE_STATUSES } from '@/services/stores/adminStoreService'

const DEFAULT_PAGE_SIZE = 20
const SEARCH_DEBOUNCE_MS = 400

function readPositiveInt(value, fallback, max) {
  if (!value || !/^\d+$/.test(value)) return fallback
  const number = Number(value)
  return number >= 1 && number <= max ? number : fallback
}

function parseFilters(searchParams) {
  const size = readPositiveInt(searchParams.get('size'), DEFAULT_PAGE_SIZE, 100)
  const page = readPositiveInt(searchParams.get('page'), 1, Math.floor(2_147_483_647 / size))
  const requestedStatus = searchParams.get('status')
  return {
    size,
    page,
    status: STORE_STATUSES.includes(requestedStatus) ? requestedStatus : '',
    keyword: (searchParams.get('keyword') ?? '').trim(),
  }
}

function buildSearchParams(next) {
  const nextParams = new URLSearchParams()
  if (next.page > 1) nextParams.set('page', String(next.page))
  if (next.size !== DEFAULT_PAGE_SIZE) nextParams.set('size', String(next.size))
  if (next.status) nextParams.set('status', next.status)
  if (next.keyword) nextParams.set('keyword', next.keyword)
  return nextParams
}

export default function StoresPage() {
  const { t, i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const canManage = profile?.permissions?.includes('USER_STORE_MANAGE') === true

  const filters = parseFilters(searchParams)
  const { size, page, status, keyword } = filters
  const [keywordInput, setKeywordInput] = useState(keyword)
  const [prevKeyword, setPrevKeyword] = useState(keyword)
  if (prevKeyword !== keyword) {
    setPrevKeyword(keyword)
    if (keywordInput.trim() !== keyword) {
      setKeywordInput(keyword)
    }
  }

  const stores = useQuery({
    queryKey: ['admin', 'stores', profile?.id, 'list', { page, size, keyword, status }],
    queryFn: ({ signal }) => getAdminStores({ page, size, keyword, status, signal }),
    enabled: canManage,
  })

  function updateFilters(patch) {
    setSearchParams((prev) => {
      const current = parseFilters(prev)
      return buildSearchParams({ ...current, page: 1, ...patch })
    })
  }

  function clearFilters() {
    setKeywordInput('')
    setSearchParams((prev) => {
      const current = parseFilters(prev)
      const nextParams = new URLSearchParams()
      if (current.size !== DEFAULT_PAGE_SIZE) nextParams.set('size', String(current.size))
      return nextParams
    })
  }

  useEffect(() => {
    const trimmed = keywordInput.trim()
    if (trimmed === keyword) return undefined
    const timer = setTimeout(() => {
      setSearchParams((prev) => {
        const current = parseFilters(prev)
        if (current.keyword === trimmed) return prev
        return buildSearchParams({ ...current, page: 1, keyword: trimmed })
      })
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [keywordInput, keyword, setSearchParams])

  if (!canManage || stores.error?.status === 403) return <ForbiddenState />

  const hasActiveFilters = Boolean(keyword || status)

  return (
    <section className="admin-page" aria-labelledby="stores-heading">
      <PageHeader
        headingId="stores-heading"
        title={t('adminStores.title')}
        description={t('adminStores.subtitle')}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void stores.refetch()}
            disabled={stores.isFetching}
          >
            <RefreshCw
              aria-hidden="true"
              className={cn('size-3.5', stores.isFetching && 'animate-spin')}
            />
            {t('actions.refresh')}
          </Button>
        }
      />

      <div className="admin-toolbar">
        <div className="admin-filter-group">
          <select
            aria-label={t('adminStores.filters.status')}
            value={status}
            onChange={(event) => updateFilters({ status: event.target.value })}
            className="kn-input admin-select"
          >
            <option value="">{t('adminStores.filters.allStatuses')}</option>
            {STORE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`adminStores.status.${value}`)}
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
            aria-label={t('adminStores.searchPlaceholder')}
            placeholder={t('adminStores.searchPlaceholder')}
            className="kn-input admin-search-input"
          />
        </div>
      </div>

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
                        <td className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                          {formatDateTime(store.createdAt, i18n.language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <nav className="admin-pagination" aria-label={t('adminStores.pagination')}>
            <span aria-live="polite" className="tabular-nums">
              {t('adminStores.page', { page })}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || stores.isFetching}
                onClick={() => updateFilters({ page: page - 1 })}
              >
                <ChevronLeft aria-hidden="true" className="size-3.5" />
                {t('adminStores.previous')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!stores.data.hasNext || stores.isFetching}
                onClick={() => updateFilters({ page: page + 1 })}
              >
                {t('adminStores.next')}
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </Button>
            </div>
          </nav>
        </>
      )}
    </section>
  )
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useOutletContext, useSearchParams } from 'react-router'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { TableSkeleton } from '@/components/feedback/TableSkeleton'
import { Button } from '@/components/ui/button'
import { ReferencePriceFormDialog } from '@/features/referencePrices/components/ReferencePriceFormDialog'
import {
  buildCategoryNameMap,
  flattenCategories,
  formatReferencePrice,
} from '@/features/referencePrices/utils/referencePriceUtils'
import { formatDateTime } from '@/lib/formatters'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getCategoryTree } from '@/services/categories/adminCategoryService'
import {
  deleteReferencePrice,
  getAdminReferencePrices,
} from '@/services/referencePrices/adminReferencePriceService'

const PAGE_SIZE = 20
const MAX_PAGE = Math.floor(2_147_483_647 / PAGE_SIZE)
const SEARCH_DEBOUNCE_MS = 400
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

function parseFilters(searchParams) {
  const requestedPage = Number(searchParams.get('page'))
  const requestedCategoryId = searchParams.get('categoryId') ?? ''
  return {
    page:
      Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= MAX_PAGE
        ? requestedPage
        : 1,
    keyword: (searchParams.get('keyword') ?? '').trim(),
    categoryId: UUID.test(requestedCategoryId) ? requestedCategoryId : '',
  }
}

function buildSearchParams(next) {
  const params = new URLSearchParams()
  if (next.page > 1) params.set('page', String(next.page))
  if (next.keyword) params.set('keyword', next.keyword)
  if (next.categoryId) params.set('categoryId', next.categoryId)
  return params
}

export default function ReferencePricesPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState(null)

  const canView = profile?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true
  const filters = parseFilters(searchParams)
  const { page, keyword, categoryId } = filters

  const [keywordInput, setKeywordInput] = useState(keyword)
  const [prevKeyword, setPrevKeyword] = useState(keyword)
  if (prevKeyword !== keyword) {
    setPrevKeyword(keyword)
    if (keywordInput.trim() !== keyword) {
      setKeywordInput(keyword)
    }
  }

  const referencePrices = useQuery({
    queryKey: ['admin', 'reference-prices', profile?.id, 'list', { page, keyword, categoryId }],
    queryFn: ({ signal }) =>
      getAdminReferencePrices({ page, size: PAGE_SIZE, keyword, categoryId, signal }),
    enabled: canView,
  })

  const categories = useQuery({
    queryKey: ['admin', 'categories', profile?.id, 'tree'],
    queryFn: ({ signal }) => getCategoryTree({ signal }),
    enabled: canView,
    staleTime: 5 * 60_000,
  })

  const categoryOptions = useMemo(() => flattenCategories(categories.data), [categories.data])
  const categoryMap = useMemo(() => buildCategoryNameMap(categories.data), [categories.data])

  function updateFilters(patch) {
    setSearchParams((prev) => {
      const current = parseFilters(prev)
      return buildSearchParams({ ...current, page: 1, ...patch })
    })
  }

  function clearFilters() {
    setKeywordInput('')
    setSearchParams(new URLSearchParams())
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

  const remove = useMutation({
    mutationFn: deleteReferencePrice,
    onSuccess: () => {
      const deletingLastOnPage = (referencePrices.data?.content?.length ?? 0) <= 1 && page > 1
      setDialog(null)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'reference-prices', profile?.id] })
      if (deletingLastOnPage) updateFilters({ page: page - 1 })
    },
  })

  function handleSaved() {
    setDialog(null)
    void queryClient.invalidateQueries({ queryKey: ['admin', 'reference-prices', profile?.id] })
  }

  function openDelete(item) {
    remove.reset()
    setDialog({ kind: 'delete', item })
  }

  if (!canView || referencePrices.error?.status === 403) return <ForbiddenState />

  const rows = referencePrices.data?.content ?? []
  const currentPage = (referencePrices.data?.number ?? page - 1) + 1
  const hasNext = currentPage < (referencePrices.data?.totalPages ?? 0)
  const hasActiveFilters = Boolean(keyword || categoryId)

  return (
    <section className="admin-page" aria-labelledby="reference-prices-heading">
      <PageHeader
        headingId="reference-prices-heading"
        title={t('adminReferencePrices.title')}
        description={t('adminReferencePrices.subtitle')}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={referencePrices.isFetching}
              onClick={() => void referencePrices.refetch()}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn('size-3.5', referencePrices.isFetching && 'animate-spin')}
              />
              {t('actions.refresh')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={remove.isPending || categories.isPending}
              onClick={() => setDialog({ kind: 'edit', item: null })}
            >
              <Plus aria-hidden="true" className="size-3.5" />
              {t('adminReferencePrices.form.create')}
            </Button>
          </>
        }
      />

      <div className="admin-toolbar">
        <div className="admin-filter-group">
          <select
            aria-label={t('adminReferencePrices.filters.category')}
            value={categoryId}
            onChange={(event) => updateFilters({ categoryId: event.target.value })}
            className="kn-input admin-select"
          >
            <option value="">{t('adminReferencePrices.filters.allCategories')}</option>
            {categoryOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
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
            aria-label={t('adminReferencePrices.searchPlaceholder')}
            placeholder={t('adminReferencePrices.searchPlaceholder')}
            className="kn-input admin-search-input"
          />
        </div>
      </div>

      {referencePrices.isPending && <TableSkeleton columns={7} />}
      {referencePrices.isError && (
        <ErrorState
          title={t('adminReferencePrices.loadError')}
          description={getApiErrorMessage(referencePrices.error, t)}
          onRetry={() => void referencePrices.refetch()}
          isRetrying={referencePrices.isFetching}
        />
      )}

      {referencePrices.isSuccess && rows.length === 0 && (
        <EmptyState
          title={t('adminReferencePrices.emptyTitle')}
          description={t('adminReferencePrices.emptyDescription')}
        />
      )}

      {referencePrices.isSuccess && rows.length > 0 && (
        <div className="kn-table-card">
          <div className="kn-table-scroll">
            <table className="kn-table" aria-labelledby="reference-prices-heading">
              <thead>
                <tr>
                  <th scope="col">{t('adminReferencePrices.category')}</th>
                  <th scope="col">{t('adminReferencePrices.brand')}</th>
                  <th scope="col">{t('adminReferencePrices.modelName')}</th>
                  <th scope="col" className="kn-table-num">
                    {t('adminReferencePrices.referencePrice')}
                  </th>
                  <th scope="col">{t('adminReferencePrices.currency')}</th>
                  <th scope="col">{t('adminReferencePrices.updatedAt')}</th>
                  <th scope="col" className="text-right">
                    {t('adminReferencePrices.actions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id}>
                    <td>{categoryMap.get(item.categoryId) ?? item.categoryId}</td>
                    <td>{item.brand}</td>
                    <td>
                      <Link
                        to={{
                          pathname: `/reference-prices/${item.id}`,
                          search: searchParams.toString(),
                        }}
                        className="font-medium underline-offset-4 hover:underline"
                      >
                        {item.modelName}
                      </Link>
                    </td>
                    <td className="kn-table-num">
                      {formatReferencePrice(item.referencePrice, item.currency, i18n.language)}
                    </td>
                    <td>{item.currency || 'VND'}</td>
                    <td>{formatDateTime(item.updatedAt, i18n.language)}</td>
                    <td>
                      <div className="admin-row-actions">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={remove.isPending}
                          aria-label={t('adminReferencePrices.editItem', { model: item.modelName })}
                          onClick={() => setDialog({ kind: 'edit', item })}
                        >
                          {t('adminReferencePrices.edit')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={remove.isPending}
                          aria-label={t('adminReferencePrices.deleteItem', {
                            model: item.modelName,
                          })}
                          onClick={() => openDelete(item)}
                        >
                          {t('adminReferencePrices.delete')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {referencePrices.isSuccess && (currentPage > 1 || hasNext) && (
        <nav className="admin-pagination" aria-label={t('adminReferencePrices.pagination')}>
          <span aria-live="polite" className="tabular-nums">
            {t('adminReferencePrices.page', { page: currentPage })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || referencePrices.isFetching}
              onClick={() => updateFilters({ page: currentPage - 1 })}
            >
              <ChevronLeft aria-hidden="true" className="size-3.5" />
              {t('adminReferencePrices.previous')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!hasNext || currentPage >= MAX_PAGE || referencePrices.isFetching}
              onClick={() => updateFilters({ page: currentPage + 1 })}
            >
              {t('adminReferencePrices.next')}
              <ChevronRight aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        </nav>
      )}

      {dialog?.kind === 'edit' && (
        <ReferencePriceFormDialog
          referencePrice={dialog.item}
          categoryOptions={categoryOptions}
          categoryMap={categoryMap}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          open
          title={t('adminReferencePrices.remove.title')}
          description={t('adminReferencePrices.remove.description', {
            brand: dialog.item.brand,
            model: dialog.item.modelName,
          })}
          confirmLabel={t('adminReferencePrices.remove.confirm')}
          confirmVariant="destructive"
          isSubmitting={remove.isPending}
          errorMessage={remove.isError ? getApiErrorMessage(remove.error, t) : null}
          onClose={() => setDialog(null)}
          onConfirm={() => {
            if (!remove.isPending) remove.mutate(dialog.item.id)
          }}
        />
      )}
    </section>
  )
}

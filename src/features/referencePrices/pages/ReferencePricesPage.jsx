import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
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
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getCategoryTree } from '@/services/categories/adminCategoryService'
import {
  deleteReferencePrice,
  getAdminReferencePrices,
} from '@/services/referencePrices/adminReferencePriceService'

const PAGE_SIZE = 20
const MAX_PAGE = Math.floor(2_147_483_647 / PAGE_SIZE)

export default function ReferencePricesPage() {
  const { t, i18n } = useTranslation()
  const profile = useOutletContext()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState(null)

  const canView = profile?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true
  const requestedPage = Number(searchParams.get('page'))
  const page =
    Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= MAX_PAGE
      ? requestedPage
      : 1

  const referencePrices = useQuery({
    queryKey: ['admin', 'reference-prices', profile?.id, 'list', { page }],
    queryFn: ({ signal }) => getAdminReferencePrices({ page, size: PAGE_SIZE, signal }),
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

  const remove = useMutation({
    mutationFn: deleteReferencePrice,
    onSuccess: () => {
      const deletingLastOnPage = (referencePrices.data?.content?.length ?? 0) <= 1 && page > 1
      setDialog(null)
      void queryClient.invalidateQueries({ queryKey: ['admin', 'reference-prices', profile?.id] })
      if (deletingLastOnPage) navigate(page - 1)
    },
  })

  function navigate(nextPage) {
    const params = new URLSearchParams()
    if (nextPage > 1) params.set('page', String(nextPage))
    setSearchParams(params)
  }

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

  return (
    <section className="admin-page" aria-labelledby="reference-prices-heading">
      <PageHeader
        headingId="reference-prices-heading"
        title={t('adminReferencePrices.title')}
        description={t('adminReferencePrices.subtitle')}
        actions={
          <Button
            type="button"
            disabled={remove.isPending || categories.isPending}
            onClick={() => setDialog({ kind: 'edit', item: null })}
          >
            {t('adminReferencePrices.form.create')}
          </Button>
        }
      />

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
        <nav
          className="flex flex-wrap items-center gap-3"
          aria-label={t('adminReferencePrices.pagination')}
        >
          <Button
            type="button"
            variant="outline"
            disabled={currentPage <= 1 || referencePrices.isFetching}
            onClick={() => navigate(currentPage - 1)}
          >
            {t('adminReferencePrices.previous')}
          </Button>
          <span aria-live="polite">{t('adminReferencePrices.page', { page: currentPage })}</span>
          <Button
            type="button"
            variant="outline"
            disabled={!hasNext || currentPage >= MAX_PAGE || referencePrices.isFetching}
            onClick={() => navigate(currentPage + 1)}
          >
            {t('adminReferencePrices.next')}
          </Button>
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

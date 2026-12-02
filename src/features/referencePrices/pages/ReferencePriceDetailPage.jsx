import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { CopyableId } from '@/components/common/CopyableId'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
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
  getAdminReferencePriceDetail,
} from '@/services/referencePrices/adminReferencePriceService'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export default function ReferencePriceDetailPage() {
  const { t, i18n } = useTranslation()
  const { referencePriceId = '' } = useParams()
  const { search } = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const viewer = useOutletContext()
  const [dialog, setDialog] = useState(null)

  const canView = viewer?.permissions?.includes('ADMIN_PORTAL_ACCESS') === true
  const validId = UUID.test(referencePriceId)

  const remove = useMutation({
    mutationFn: deleteReferencePrice,
    onSuccess: () => {
      setDialog(null)
      queryClient.removeQueries({
        queryKey: ['admin', 'reference-prices', viewer?.id, 'detail', referencePriceId],
        exact: true,
      })
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'reference-prices', viewer?.id, 'list'],
      })
      navigate({ pathname: '/reference-prices', search }, { replace: true })
    },
  })

  const detail = useQuery({
    queryKey: ['admin', 'reference-prices', viewer?.id, 'detail', referencePriceId],
    queryFn: ({ signal }) => getAdminReferencePriceDetail(referencePriceId, { signal }),
    enabled: canView && validId && !remove.isSuccess,
  })

  const categories = useQuery({
    queryKey: ['admin', 'categories', viewer?.id, 'tree'],
    queryFn: ({ signal }) => getCategoryTree({ signal }),
    enabled: canView && validId && !remove.isSuccess,
    staleTime: 5 * 60_000,
  })

  const categoryOptions = useMemo(() => flattenCategories(categories.data), [categories.data])
  const categoryMap = useMemo(() => buildCategoryNameMap(categories.data), [categories.data])

  const back = (
    <Button asChild variant="outline" size="sm">
      <Link to={{ pathname: '/reference-prices', search }}>
        {t('adminReferencePrices.detail.back')}
      </Link>
    </Button>
  )

  if (!canView || detail.error?.status === 403) return <ForbiddenState />
  if (!validId || detail.error?.status === 404) {
    return (
      <EmptyState
        title={t('adminReferencePrices.detail.notFound')}
        description={t('adminReferencePrices.detail.notFoundDescription')}
        action={back}
      />
    )
  }
  if (detail.isPending || remove.isSuccess) return <RouteLoading />
  if (detail.isError) {
    return (
      <ErrorState
        title={t('adminReferencePrices.detail.loadError')}
        description={getApiErrorMessage(detail.error, t)}
        onRetry={() => void detail.refetch()}
        isRetrying={detail.isFetching}
      />
    )
  }
  if (!detail.data) {
    return (
      <EmptyState
        title={t('adminReferencePrices.detail.notFound')}
        description={t('adminReferencePrices.detail.notFoundDescription')}
        action={back}
      />
    )
  }

  const item = detail.data
  const categoryLabel = categoryMap.get(item.categoryId) ?? item.categoryId
  const unavailable = t('adminReferencePrices.detail.unavailable')

  function handleSaved() {
    setDialog(null)
    void queryClient.invalidateQueries({ queryKey: ['admin', 'reference-prices', viewer?.id] })
  }

  return (
    <section className="admin-page" aria-labelledby="reference-price-detail-heading">
      <PageHeader
        headingId="reference-price-detail-heading"
        title={item.modelName || t('adminReferencePrices.detail.title')}
        description={item.brand}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={remove.isPending}
              onClick={() => setDialog('edit')}
            >
              {t('adminReferencePrices.form.edit')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={remove.isPending}
              onClick={() => {
                remove.reset()
                setDialog('delete')
              }}
            >
              {t('adminReferencePrices.delete')}
            </Button>
            {back}
          </>
        }
      />

      <dl className="admin-card admin-dl">
        <div>
          <dt>{t('adminReferencePrices.detail.id')}</dt>
          <dd>
            <CopyableId value={item.id} truncate={false} />
          </dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.category')}</dt>
          <dd className="font-medium">{categoryLabel}</dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.brand')}</dt>
          <dd className="font-medium">{item.brand}</dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.modelName')}</dt>
          <dd className="font-medium">{item.modelName}</dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.referencePrice')}</dt>
          <dd className="font-medium">
            {formatReferencePrice(item.referencePrice, item.currency, i18n.language)}
          </dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.currency')}</dt>
          <dd className="font-medium">{item.currency || 'VND'}</dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.updatedAt')}</dt>
          <dd>{formatDateTime(item.updatedAt, i18n.language)}</dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.detail.createdAt')}</dt>
          <dd>{formatDateTime(item.createdAt, i18n.language)}</dd>
        </div>
        <div>
          <dt>{t('adminReferencePrices.detail.updatedBy')}</dt>
          <dd>{item.updatedBy ? <CopyableId value={item.updatedBy} /> : unavailable}</dd>
        </div>
      </dl>

      {dialog === 'edit' && (
        <ReferencePriceFormDialog
          referencePrice={item}
          categoryOptions={categoryOptions}
          categoryMap={categoryMap}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      {dialog === 'delete' && (
        <ConfirmDialog
          open
          title={t('adminReferencePrices.remove.title')}
          description={t('adminReferencePrices.remove.description', {
            brand: item.brand,
            model: item.modelName,
          })}
          confirmLabel={t('adminReferencePrices.remove.confirm')}
          confirmVariant="destructive"
          isSubmitting={remove.isPending}
          errorMessage={remove.isError ? getApiErrorMessage(remove.error, t) : null}
          onClose={() => setDialog(null)}
          onConfirm={() => {
            if (!remove.isPending) remove.mutate(item.id)
          }}
        />
      )}
    </section>
  )
}

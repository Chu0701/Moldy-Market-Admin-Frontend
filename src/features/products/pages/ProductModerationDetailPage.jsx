import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'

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
import { RemoveProductDialog } from '@/features/products/components/RemoveProductDialog'
import { formatDateTime, formatVnd } from '@/lib/formatters'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { getAdminProduct, removeAdminProduct } from '@/services/products/adminProductService'

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export default function ProductModerationDetailPage() {
  const { t, i18n } = useTranslation()
  const { productId = '' } = useParams()
  const { search } = useLocation()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const profileId = profile?.id
  const queryClient = useQueryClient()
  const [removalId, setRemovalId] = useState(null)
  const productsKey = ['admin', 'products', profileId]
  const detailKey = [...productsKey, 'detail', productId]
  const canModerate = profile?.permissions?.includes('PRODUCT_MODERATE') === true
  const validId = UUID.test(productId)

  const detail = useQuery({
    queryKey: detailKey,
    queryFn: ({ signal }) => getAdminProduct(productId, { signal }),
    enabled: canModerate && validId,
  })

  const remove = useMutation({
    mutationFn: ({ id, reason }) => removeAdminProduct(id, reason),
    onSuccess: (updated, { id }) => {
      if (!profileId || queryClient.getQueryData(meQueryKey)?.id !== profileId) return
      queryClient.setQueryData([...productsKey, 'detail', id], updated)
      setRemovalId((current) => (current === id ? null : current))
      void queryClient.invalidateQueries({ queryKey: [...productsKey, 'list'] })
    },
    onError: (error, { id }) => {
      if (['PRODUCT_ALREADY_REMOVED', 'PRODUCT_STATUS_LOCKED'].includes(error?.code)) {
        void queryClient.invalidateQueries({ queryKey: [...productsKey, 'detail', id] })
        void queryClient.invalidateQueries({ queryKey: [...productsKey, 'list'] })
      }
    },
  })

  const back = (
    <Button asChild variant="outline" size="sm">
      <Link to={{ pathname: '/products', search }}>{t('adminProducts.back')}</Link>
    </Button>
  )

  if (!canModerate || detail.error?.status === 403) return <ForbiddenState />

  if (!validId || detail.error?.status === 404) {
    return (
      <EmptyState
        title={t('adminProducts.notFound')}
        description={t('adminProducts.notFoundDescription')}
        action={back}
      />
    )
  }

  if (detail.isPending) return <RouteLoading />

  if (detail.isError) {
    return (
      <ErrorState
        title={t('adminProducts.loadError')}
        description={getApiErrorMessage(detail.error, t)}
        onRetry={() => void detail.refetch()}
        isRetrying={detail.isFetching}
      />
    )
  }

  const product = detail.data
  const canRemove = product.status === 'ACTIVE'
  const media = product.media?.map((item) => item.viewUrl).filter(Boolean) ?? []
  const photos = [...new Set(media.length ? media : (product.images ?? []))].filter(
    (url) => typeof url === 'string' && /^https?:\/\//i.test(url),
  )

  const fields = [
    ['price', formatVnd(product.price, i18n.language)],
    ['createdAt', formatDateTime(product.createdAt, i18n.language)],
    ['sellerId', <CopyableId value={product.sellerId} />],
    ['storeId', <CopyableId value={product.storeId} />],
    ['description', product.description || '—'],
    ...(product.removalReason ? [['removalReason', product.removalReason]] : []),
  ]

  return (
    <section className="admin-page" aria-labelledby="product-detail-heading">
      <div>{back}</div>
      <PageHeader
        headingId="product-detail-heading"
        title={product.title}
        actions={
          <>
            <StatusBadge type="product" value={product.status} />
            {canRemove && (
              <Button
                type="button"
                variant="destructive"
                disabled={detail.isFetching || remove.isPending}
                onClick={() => {
                  remove.reset()
                  setRemovalId(product.id)
                }}
              >
                {t('adminProducts.remove.action')}
              </Button>
            )}
          </>
        }
      />

      <div className="admin-card">
        <dl className="admin-dl">
          {fields.map(([key, value]) => (
            <div key={key}>
              <dt>{t('adminProducts.' + key)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((src, index) => (
            <li key={src}>
              <img
                src={src}
                alt={t('adminProducts.photo', { name: product.title, number: index + 1 })}
                loading="lazy"
                className="aspect-square w-full rounded-md border border-border object-contain"
              />
            </li>
          ))}
        </ul>
      )}

      {removalId === product.id && (
        <RemoveProductDialog
          title={product.title}
          pending={remove.isPending}
          confirmDisabled={!canRemove || detail.isFetching}
          error={remove.error}
          onClose={() => setRemovalId(null)}
          onConfirm={(reason) => {
            if (!remove.isPending && canRemove && !detail.isFetching) {
              remove.mutate({ id: product.id, reason })
            }
          }}
        />
      )}
    </section>
  )
}

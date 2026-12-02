import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { RouteLoading } from '@/components/feedback/RouteLoading'
import { Button } from '@/components/ui/button'
import { useSession } from '@/features/auth/hooks/useSession'
import { CategoryFormDialog } from '@/features/categories/components/CategoryFormDialog'
import { CategoryTree } from '@/features/categories/components/CategoryTree'
import { cn } from '@/lib/utils'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { deleteCategory, getCategoryTree } from '@/services/categories/adminCategoryService'

export default function CategoryManagementPage() {
  const { t } = useTranslation()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const queryClient = useQueryClient()
  const [dialog, setDialog] = useState(null)
  const treeKey = ['admin', 'categories', profile?.id, 'tree']
  const canManage = profile?.permissions?.includes('CATEGORY_MANAGE') === true

  const tree = useQuery({
    queryKey: treeKey,
    queryFn: ({ signal }) => getCategoryTree({ signal }),
    enabled: canManage,
  })

  const remove = useMutation({
    mutationFn: deleteCategory,
    onSuccess: refreshTree,
  })

  function refreshTree() {
    setDialog(null)
    void queryClient.invalidateQueries({ queryKey: treeKey, exact: true })
  }

  function openEditor(category) {
    setDialog({ kind: 'edit', category })
  }

  function confirmDelete(category) {
    remove.reset()
    setDialog({ kind: 'delete', category })
  }

  if (!canManage || tree.error?.status === 403) return <ForbiddenState />

  return (
    <section className="admin-page" aria-labelledby="categories-heading">
      <PageHeader
        headingId="categories-heading"
        title={t('adminCategories.title')}
        description={t('adminCategories.subtitle')}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={tree.isFetching}
              onClick={() => void tree.refetch()}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn('size-3.5', tree.isFetching && 'animate-spin')}
              />
              {t('actions.refresh')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!tree.isSuccess || remove.isPending}
              onClick={() => openEditor(null)}
            >
              <Plus aria-hidden="true" className="size-3.5" />
              {t('adminCategories.form.create')}
            </Button>
          </>
        }
      />

      {tree.isPending && <RouteLoading />}

      {tree.isError && (
        <ErrorState
          title={t('adminCategories.loadError')}
          description={getApiErrorMessage(tree.error, t)}
          onRetry={() => void tree.refetch()}
          isRetrying={tree.isFetching}
        />
      )}

      {tree.isSuccess && tree.data.length === 0 && (
        <EmptyState
          title={t('adminCategories.emptyTitle')}
          description={t('adminCategories.emptyDescription')}
        />
      )}

      {tree.isSuccess && tree.data.length > 0 && (
        <CategoryTree
          categories={tree.data}
          onEdit={openEditor}
          onDelete={confirmDelete}
          disabled={remove.isPending}
        />
      )}

      {dialog?.kind === 'edit' && (
        <CategoryFormDialog
          category={dialog.category}
          roots={tree.data ?? []}
          onClose={() => setDialog(null)}
          onSaved={refreshTree}
        />
      )}

      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          open
          title={t('adminCategories.remove.title')}
          description={t('adminCategories.remove.description', { name: dialog.category.name })}
          confirmLabel={t('adminCategories.remove.title')}
          confirmVariant="destructive"
          isSubmitting={remove.isPending}
          errorMessage={remove.isError ? getApiErrorMessage(remove.error, t) : null}
          onClose={() => setDialog(null)}
          onConfirm={() => {
            if (!remove.isPending) remove.mutate(dialog.category.id)
          }}
        />
      )}
    </section>
  )
}

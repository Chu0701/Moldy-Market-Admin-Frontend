import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FolderTree, Plus, RefreshCw, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ForbiddenState } from '@/components/feedback/ForbiddenState'
import { Button } from '@/components/ui/button'
import { useSession } from '@/features/auth/hooks/useSession'
import { categoryChildren } from '@/features/categories/categorySearch'
import { CategoryConfirm } from '@/features/categories/components/CategoryConfirm'
import { CategoryEditor } from '@/features/categories/components/CategoryEditor'
import { CategoryTree } from '@/features/categories/components/CategoryTree'
import { useCategoryNavigationGuard } from '@/features/categories/hooks/useCategoryNavigationGuard'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { deleteCategory, getCategoryTree } from '@/services/categories/adminCategoryService'

export default function CategoryManagementPage() {
  const { t } = useTranslation()
  const { profileQuery } = useSession()
  const profile = profileQuery.data
  const canManage = profile?.permissions?.includes('CATEGORY_MANAGE') === true
  const canDelete = canManage && profile?.roles?.includes('ADMIN') === true
  const queryClient = useQueryClient()
  const treeKey = ['admin', 'categories', profile?.id, 'tree']
  const [editor, setEditor] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [mobileEditor, setMobileEditor] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [expanded, setExpanded] = useState({})
  const [searchExpanded, setSearchExpanded] = useState({})
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [notice, setNotice] = useState(null)
  const searchRef = useRef(null)
  const guard = useCategoryNavigationGuard(dirty, saving)
  const tree = useQuery({
    queryKey: treeKey,
    queryFn: ({ signal }) => getCategoryTree({ signal }),
    enabled: canManage,
  })
  const roots = tree.data ?? []

  const remove = useMutation({
    mutationFn: deleteCategory,
    onSuccess: (_, id) => {
      setDeleteTarget(null)
      if (editor?.category?.id === id) {
        setEditor(null)
        setDirty(false)
        setMobileEditor(false)
      }
      setNotice({ key: 'adminCategories.deleted' })
      void queryClient.invalidateQueries({ queryKey: treeKey, exact: true })
    },
  })

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])

  const searching = Boolean(keyword.trim())
  function changeKeyword(value) {
    setKeyword(value)
    setSearchExpanded({})
  }
  function toggleBranch(id, open) {
    const setBranches = searching ? setSearchExpanded : setExpanded
    setBranches((branches) => ({ ...branches, [id]: open }))
  }
  function showEditor(category, parentId = null) {
    if (category && editor?.category?.id === category.id) {
      setMobileEditor(true)
      return
    }
    guard.request(() => {
      setDirty(false)
      if (parentId) {
        setExpanded((branches) => ({ ...branches, [parentId]: true }))
      }
      setEditor({ category, parentId })
      setMobileEditor(true)
    })
  }
  function backToTree() {
    guard.request(() => {
      if (dirty) {
        setDirty(false)
        setEditor(null)
      }
      setMobileEditor(false)
      window.requestAnimationFrame(() => searchRef.current?.focus())
    })
  }
  function askDelete(category) {
    if (!canDelete || saving) return
    const open = () => {
      remove.reset()
      setDeleteTarget(category)
    }
    if (category.id === editor?.category?.id && dirty) {
      guard.request(() => {
        setEditor(null)
        setDirty(false)
        setMobileEditor(false)
        open()
      })
    } else open()
  }
  async function saved(category, parentId, created) {
    if (created) {
      changeKeyword('')
      if (parentId) setExpanded((branches) => ({ ...branches, [parentId]: true }))
    }
    await queryClient.invalidateQueries({ queryKey: treeKey, exact: true })
    const currentRoots = queryClient.getQueryData(treeKey) ?? []
    const currentCategory = currentRoots
      .flatMap((root) => [root, ...categoryChildren(root)])
      .find((item) => item.id === category.id)
    setEditor({ category: currentCategory ?? category, parentId })
    setNotice({ key: 'adminCategories.saved', addedId: created ? category.id : undefined })
  }

  if (!canManage || tree.error?.status === 403) return <ForbiddenState />

  const hasChildren = Boolean(deleteTarget?.hasChildren || categoryChildren(deleteTarget).length)
  const count = deleteTarget?.productCount
  const hasProducts = Number.isSafeInteger(count) && count > 0
  const blocked = hasChildren || hasProducts
  const refused = ['CAT_002', 'CAT_003', 'CATEGORY_HAS_CHILDREN', 'CATEGORY_HAS_LISTINGS'].includes(
    remove.error?.code,
  )
  const deleteDescription = hasChildren
    ? t('adminCategories.remove.children')
    : hasProducts
      ? t('adminCategories.remove.products', { count })
      : t(
          count === 0
            ? 'adminCategories.remove.description'
            : 'adminCategories.remove.checkDescription',
          { name: deleteTarget?.name },
        )
  const createButton = (
    <Button type="button" size="sm" disabled={saving} onClick={() => showEditor(null)}>
      <Plus aria-hidden="true" />
      {t('adminCategories.form.create')}
    </Button>
  )

  return (
    <section className="admin-page" aria-labelledby="categories-heading">
      <PageHeader
        headingId="categories-heading"
        title={t('adminCategories.title')}
        description={t('adminCategories.subtitle')}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={tree.isFetching}
            onClick={() => void tree.refetch()}
          >
            <RefreshCw aria-hidden="true" />
            {t('actions.refresh')}
          </Button>
        }
      />
      {tree.isPending && (
        <div className="category-workspace" role="status" aria-label={t('feedback.loading')}>
          <div className="category-sidebar category-skeleton" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((line) => (
              <span key={line} />
            ))}
          </div>
          <div
            className="category-editor category-skeleton category-skeleton-detail"
            aria-hidden="true"
          >
            <span />
            <span />
            <span />
          </div>
        </div>
      )}
      {tree.isError && !tree.data && (
        <ErrorState
          title={t('adminCategories.loadError')}
          description={getApiErrorMessage(tree.error, t)}
          onRetry={() => void tree.refetch()}
          isRetrying={tree.isFetching}
        />
      )}
      {tree.data && (
        <div className="category-workspace" data-editor-open={mobileEditor && Boolean(editor)}>
          <aside className="category-sidebar" aria-label={t('adminCategories.tree')}>
            <div className="category-tree-toolbar">
              <label className="category-search">
                <Search aria-hidden="true" />
                <span className="sr-only">{t('adminCategories.search')}</span>
                <input
                  ref={searchRef}
                  type="search"
                  value={keyword}
                  placeholder={t('adminCategories.search')}
                  onChange={(event) => changeKeyword(event.target.value)}
                />
              </label>
              {roots.length > 0 && createButton}
            </div>
            {roots.length === 0 ? (
              <EmptyState
                title={t('adminCategories.emptyTitle')}
                description={t('adminCategories.emptyDescription')}
                action={createButton}
              />
            ) : (
              <CategoryTree
                categories={roots}
                selectedId={editor?.category?.id}
                addedId={notice?.addedId}
                keyword={keyword}
                openBranches={searching ? searchExpanded : expanded}
                onToggle={toggleBranch}
                onSelect={(category, parent) => showEditor(category, parent?.id)}
                onDelete={askDelete}
                canDelete={canDelete}
                disabled={saving || remove.isPending}
              />
            )}
          </aside>
          {editor ? (
            <CategoryEditor
              key={editor.category?.id ?? 'new-' + editor.parentId}
              category={editor.category}
              parentId={editor.parentId}
              roots={roots}
              canDelete={canDelete}
              onBack={backToTree}
              onSaved={saved}
              setDirty={setDirty}
              setSaving={setSaving}
              onSelectChild={(child, parent) => showEditor(child, parent.id)}
              onCreateChild={(parentId) => showEditor(null, parentId)}
              onDelete={askDelete}
            />
          ) : (
            <div className="category-editor category-editor-placeholder">
              <FolderTree aria-hidden="true" />
              <p>{t('adminCategories.choose')}</p>
            </div>
          )}
        </div>
      )}
      {notice && (
        <p className="category-toast" role="status">
          {t(notice.key)}
        </p>
      )}
      {deleteTarget && (
        <CategoryConfirm
          title={t('adminCategories.remove.title')}
          description={deleteDescription}
          confirmLabel={blocked || refused ? undefined : t('adminCategories.remove.title')}
          destructive
          busy={remove.isPending}
          error={remove.isError ? getApiErrorMessage(remove.error, t) : undefined}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            if (!blocked && !refused && !remove.isPending) remove.mutate(deleteTarget.id)
          }}
        />
      )}
      {guard.open && (
        <CategoryConfirm
          title={t('adminCategories.discard.title')}
          description={t('adminCategories.discard.description')}
          confirmLabel={t('adminCategories.discard.confirm')}
          destructive
          disabled={saving}
          onClose={guard.cancel}
          onConfirm={guard.confirm}
        />
      )}
    </section>
  )
}

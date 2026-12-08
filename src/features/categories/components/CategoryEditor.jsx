import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Folder, Plus } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { categoryChildren } from '@/features/categories/categorySearch'
import { CategoryCount } from '@/features/categories/components/CategoryCount'
import { categoryFormSchema } from '@/features/categories/schemas/categoryFormSchema'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { createCategory, updateCategory } from '@/services/categories/adminCategoryService'

export function CategoryEditor({
  category,
  parentId,
  roots,
  canDelete,
  onBack,
  onSelectChild,
  onCreateChild,
  onDelete,
  onSaved,
  setDirty,
  setSaving,
}) {
  const { t } = useTranslation()
  const headingRef = useRef(null)
  const {
    register,
    reset,
    setError,
    clearErrors,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
      parentId: parentId ?? '',
    },
  })

  const save = useMutation({
    mutationFn: ({ values, nextParent }) =>
      category
        ? updateCategory(category.id, values)
        : createCategory({ ...values, parentId: nextParent }),
  })
  const pending = isSubmitting || save.isPending
  const parent = roots.find((root) => root.id === parentId)
  const children = categoryChildren(category)
  const rootEditor = category && !parentId

  useEffect(() => {
    setDirty(isDirty)
  }, [isDirty, setDirty])

  useEffect(() => {
    if (window.matchMedia?.('(width < 768px)').matches) headingRef.current?.focus()
  }, [])

  const submit = handleSubmit(async ({ name, description, parentId: parentValue }) => {
    const nextParent = parentValue || null
    const siblings = nextParent
      ? categoryChildren(roots.find((root) => root.id === nextParent))
      : roots
    if (siblings.some((item) => item.id !== category?.id && item.name === name)) {
      setError('name', { message: 'adminCategories.form.duplicate' }, { shouldFocus: true })
      return
    }

    clearErrors('root.server')
    setSaving(true)
    try {
      const saved = await save.mutateAsync({
        values: { name, description: description || null },
        nextParent,
      })
      reset({ name, description, parentId: parentValue })
      setDirty(false)
      await onSaved(saved, nextParent, !category)
    } catch (error) {
      if (['CAT_007', 'CATEGORY_NAME_ALREADY_EXISTS'].includes(error?.code)) {
        setError('name', { message: 'adminCategories.form.duplicate' })
      } else {
        setError('root.server', { message: getApiErrorMessage(error, t) })
      }
    } finally {
      setSaving(false)
    }
  })

  return (
    <section className="category-editor" aria-labelledby="category-editor-heading">
      <Button
        className="category-editor-back md:hidden"
        variant="ghost"
        onClick={onBack}
        disabled={pending}
      >
        <ArrowLeft aria-hidden="true" />
        {t('adminCategories.back')}
      </Button>
      <header className="category-editor-header">
        <span className="category-folder">
          <Folder aria-hidden="true" />
        </span>
        <div>
          <h2 ref={headingRef} tabIndex={-1} id="category-editor-heading">
            {category?.name || t('adminCategories.form.create')}
          </h2>
          {category && <p>{parent?.name ?? t('adminCategories.rootLabel')}</p>}
        </div>
        {['ACTIVE', 'INACTIVE'].includes(category?.status) && (
          <span className="category-status">{t('adminCategories.status.' + category.status)}</span>
        )}
      </header>
      <form noValidate onSubmit={submit} className="category-editor-form">
        <fieldset className="category-fields" disabled={pending}>
          <FormField
            id="category-name"
            label={t('adminCategories.form.name')}
            error={errors.name?.message && t(errors.name.message)}
          >
            <input
              id="category-name"
              className="kn-input"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'category-name-error' : undefined}
              {...register('name')}
            />
          </FormField>
          <FormField
            id="category-description"
            label={t('adminCategories.form.description')}
            error={errors.description?.message && t(errors.description.message)}
          >
            <textarea
              id="category-description"
              className="kn-input"
              rows={3}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={errors.description ? 'category-description-error' : undefined}
              {...register('description')}
            />
          </FormField>
          {!category && (
            <FormField
              id="category-parent"
              label={t('adminCategories.form.parent')}
              error={errors.parentId?.message && t(errors.parentId.message)}
            >
              <select
                id="category-parent"
                className="kn-input"
                aria-invalid={Boolean(errors.parentId)}
                aria-describedby={errors.parentId ? 'category-parent-error' : undefined}
                {...register('parentId')}
              >
                <option value="">{t('adminCategories.form.root')}</option>
                {roots.map((root) => (
                  <option key={root.id} value={root.id}>
                    {root.name}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </fieldset>
        {errors.root?.server?.message && (
          <p className="admin-alert admin-alert-error" role="alert">
            {errors.root.server.message}
          </p>
        )}
        <div className="category-save-row">
          <Button type="submit" disabled={pending || !isDirty}>
            {t(pending ? 'actions.submitting' : 'adminCategories.saveChanges')}
          </Button>
        </div>
      </form>
      {rootEditor && (
        <section className="category-editor-section">
          <div className="category-editor-section-head">
            <h3>{t('adminCategories.children')}</h3>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onCreateChild(category.id)}
              disabled={pending}
            >
              <Plus aria-hidden="true" />
              {t('adminCategories.addChild')}
            </Button>
          </div>
          {children.length ? (
            <ul className="category-editor-children">
              {children.map((child) => (
                <li key={child.id}>
                  <button
                    type="button"
                    onClick={() => onSelectChild(child, category)}
                    disabled={pending}
                  >
                    {child.name}
                  </button>
                  <CategoryCount count={child.productCount} />
                </li>
              ))}
            </ul>
          ) : (
            <p>{t('adminCategories.noChildren')}</p>
          )}
        </section>
      )}
      {category && (
        <section className="category-editor-section category-danger">
          <h3>{t('adminCategories.danger')}</h3>
          <Button
            variant="outline"
            type="button"
            aria-disabled={!canDelete || pending}
            title={!canDelete ? t('adminCategories.adminOnly') : undefined}
            onClick={() => {
              if (canDelete && !pending) onDelete(category)
            }}
          >
            {t('adminCategories.remove.title')}
          </Button>
        </section>
      )}
    </section>
  )
}

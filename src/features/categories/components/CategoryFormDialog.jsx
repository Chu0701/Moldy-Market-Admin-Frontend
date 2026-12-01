import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { categoryFormSchema } from '@/features/categories/schemas/categoryFormSchema'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import { createCategory, updateCategory } from '@/services/categories/adminCategoryService'

export function CategoryFormDialog({ category, roots, onClose, onSaved }) {
  const { t } = useTranslation()
  const dialogRef = useRef(null)
  const editing = Boolean(category)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
      parentId: '',
    },
  })

  const save = useMutation({
    mutationFn: ({ name, description, parentId }) => {
      const values = { name, description: description || null }

      if (category) return updateCategory(category.id, values)
      return createCategory({ ...values, parentId: parentId || null })
    },
  })

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const submit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync(values)
    } catch {
      return
    }

    onSaved()
  })

  const pending = isSubmitting || save.isPending

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="category-form-heading"
      className="admin-dialog-panel m-auto backdrop:bg-foreground/40"
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onClose()
      }}
    >
      <h2 id="category-form-heading" className="admin-card-title">
        {t(editing ? 'adminCategories.form.edit' : 'adminCategories.form.create')}
      </h2>

      <form noValidate onSubmit={submit} className="mt-4 space-y-4">
        <fieldset disabled={pending} className="space-y-4">
          <FormField
            id="category-name"
            label={t('adminCategories.form.name')}
            error={errors.name?.message ? t(errors.name.message) : undefined}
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
            error={errors.description?.message ? t(errors.description.message) : undefined}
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

          {!editing && (
            <FormField
              id="category-parent"
              label={t('adminCategories.form.parent')}
              error={errors.parentId?.message ? t(errors.parentId.message) : undefined}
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

        {save.isError && (
          <div role="alert" className="admin-alert admin-alert-error">
            {getApiErrorMessage(save.error, t)}
          </div>
        )}

        <div className="admin-dialog-footer">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            {t('actions.cancel')}
          </Button>
          <Button type="submit" disabled={pending}>
            {t(pending ? 'actions.submitting' : 'actions.save')}
          </Button>
        </div>
      </form>
    </dialog>
  )
}

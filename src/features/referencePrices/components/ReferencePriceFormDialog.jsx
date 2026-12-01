import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { referencePriceFormSchema } from '@/features/referencePrices/schemas/referencePriceFormSchema'
import { getApiErrorMessage } from '@/services/api/apiErrorMessage'
import {
  createReferencePrice,
  updateReferencePrice,
} from '@/services/referencePrices/adminReferencePriceService'

/**
 * Dialog for creating a reference price or adjusting an existing item's reference price.
 * @param {{
 *   referencePrice?: {
 *     id: string,
 *     categoryId: string,
 *     brand: string,
 *     modelName: string,
 *     referencePrice: number | string,
 *     currency?: string,
 *   } | null,
 *   categoryOptions: Array<{ id: string, label: string }>,
 *   categoryMap: Map<string, string>,
 *   onClose: () => void,
 *   onSaved: () => void,
 * }} props
 */
export function ReferencePriceFormDialog({
  referencePrice,
  categoryOptions,
  categoryMap,
  onClose,
  onSaved,
}) {
  const { t } = useTranslation()
  const dialogRef = useRef(null)
  const editing = Boolean(referencePrice)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(referencePriceFormSchema),
    defaultValues: {
      categoryId: referencePrice?.categoryId ?? '',
      brand: referencePrice?.brand ?? '',
      modelName: referencePrice?.modelName ?? '',
      referencePrice:
        referencePrice?.referencePrice != null ? String(referencePrice.referencePrice) : '',
    },
  })

  const save = useMutation({
    mutationFn: (values) => {
      if (referencePrice) {
        return updateReferencePrice(referencePrice.id, {
          categoryId: referencePrice.categoryId,
          brand: referencePrice.brand,
          modelName: referencePrice.modelName,
          referencePrice: values.referencePrice,
        })
      }

      return createReferencePrice(values)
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
  const categoryDisplay = referencePrice
    ? (categoryMap.get(referencePrice.categoryId) ?? referencePrice.categoryId)
    : ''

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="reference-price-form-heading"
      className="admin-dialog-panel m-auto backdrop:bg-foreground/40"
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onClose()
      }}
    >
      <h2 id="reference-price-form-heading" className="admin-card-title">
        {t(editing ? 'adminReferencePrices.form.edit' : 'adminReferencePrices.form.create')}
      </h2>

      {editing && (
        <p className="mt-1 text-xs text-muted-foreground">
          {t('adminReferencePrices.form.editPriceOnlyHint')}
        </p>
      )}

      <form noValidate onSubmit={submit} className="mt-4 space-y-4">
        {editing ? (
          <dl className="admin-dl rounded-md bg-surface-subtle p-3">
            <div>
              <dt>{t('adminReferencePrices.category')}</dt>
              <dd className="font-medium">{categoryDisplay}</dd>
            </div>
            <div>
              <dt>{t('adminReferencePrices.brand')}</dt>
              <dd className="font-medium">{referencePrice.brand}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt>{t('adminReferencePrices.modelName')}</dt>
              <dd className="font-medium">{referencePrice.modelName}</dd>
            </div>
          </dl>
        ) : (
          <fieldset disabled={pending} className="space-y-4">
            <FormField
              id="reference-price-category"
              label={t('adminReferencePrices.form.category')}
              error={errors.categoryId?.message ? t(errors.categoryId.message) : undefined}
            >
              <select
                id="reference-price-category"
                className="kn-input"
                aria-invalid={Boolean(errors.categoryId)}
                aria-describedby={errors.categoryId ? 'reference-price-category-error' : undefined}
                {...register('categoryId')}
              >
                <option value="">{t('adminReferencePrices.form.selectCategory')}</option>
                {categoryOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="reference-price-brand"
              label={t('adminReferencePrices.form.brand')}
              error={errors.brand?.message ? t(errors.brand.message) : undefined}
            >
              <input
                id="reference-price-brand"
                className="kn-input"
                maxLength={100}
                aria-invalid={Boolean(errors.brand)}
                aria-describedby={errors.brand ? 'reference-price-brand-error' : undefined}
                {...register('brand')}
              />
            </FormField>

            <FormField
              id="reference-price-model"
              label={t('adminReferencePrices.form.modelName')}
              error={errors.modelName?.message ? t(errors.modelName.message) : undefined}
            >
              <input
                id="reference-price-model"
                className="kn-input"
                maxLength={200}
                aria-invalid={Boolean(errors.modelName)}
                aria-describedby={errors.modelName ? 'reference-price-model-error' : undefined}
                {...register('modelName')}
              />
            </FormField>
          </fieldset>
        )}

        <fieldset disabled={pending} className="space-y-4">
          <FormField
            id="reference-price-amount"
            label={t('adminReferencePrices.form.referencePrice')}
            hint={t('adminReferencePrices.form.priceHint', {
              currency: referencePrice?.currency || 'VND',
            })}
            error={errors.referencePrice?.message ? t(errors.referencePrice.message) : undefined}
          >
            <input
              id="reference-price-amount"
              type="text"
              inputMode="decimal"
              className="kn-input"
              aria-invalid={Boolean(errors.referencePrice)}
              aria-describedby={errors.referencePrice ? 'reference-price-amount-error' : undefined}
              {...register('referencePrice')}
            />
          </FormField>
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
